package com.eaower12.app.scanner

import com.eaower12.app.data.Position
import org.ta4j.core.BaseBarSeriesBuilder
import org.ta4j.core.indicators.EMAIndicator
import org.ta4j.core.indicators.RSIIndicator
import org.ta4j.core.indicators.helpers.ClosePriceIndicator
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.round

data class PriceSample(val bid: Double, val ask: Double, val observedAt: Long)
enum class TradeStyle { DAY, SCALP, SWING }
data class SymbolConfig(val symbol: String, val lots: Double, val trades: Int, val style: TradeStyle)
data class LocalSignal(val symbol: String, val side: String, val entry: Double, val sl: Double?, val tp: Double?, val id: String)

fun validateConfig(config: SymbolConfig) {
    require(config.symbol.matches(Regex("[A-Za-z0-9._+#-]{1,24}"))) { "Enter the exact broker symbol, including its suffix" }
    require(config.lots.isFinite() && config.lots > 0.0 && config.lots <= 100.0) { "Lot size must be greater than 0 and at most 100" }
    require(config.trades in 1..50) { "Trade count must be 1–50; it is never silently changed" }
}

/** EMA9/26 + RSI14 on exact-symbol quote samples. This is not broker candle history. */
fun localSignal(symbol: String, points: List<PriceSample>, digits: Int, style: TradeStyle, now: Long): LocalSignal? {
    if (points.size < 40 || points.last().observedAt - points.first().observedAt < 180_000) return null
    if (digits !in 0..10 || points.any {
        !it.bid.isFinite() || !it.ask.isFinite() || it.bid <= 0 || it.ask < it.bid || now - it.observedAt !in 0..600_000
    }) return null
    if (now - points.last().observedAt > 30_000 || points.zipWithNext().any { (a, b) -> a.observedAt >= b.observedAt }) return null

    val series = BaseBarSeriesBuilder().withName(symbol).build()
    points.forEach { point ->
        val mid = series.numOf((point.bid + point.ask) / 2)
        series.addBar(Duration.ofSeconds(5), Instant.ofEpochMilli(point.observedAt).atZone(ZoneOffset.UTC), mid, mid, mid, mid, series.numOf(0))
    }
    val close = ClosePriceIndicator(series)
    val fast = EMAIndicator(close, 9)
    val slow = EMAIndicator(close, 26)
    val index = series.endIndex
    val rsi = RSIIndicator(close, 14).getValue(index).doubleValue()
    val price = close.getValue(index).doubleValue()
    val previous = points.takeLast(6).dropLast(1).map { (it.bid + it.ask) / 2 }
    val buy = fast.getValue(index).isGreaterThan(slow.getValue(index)) &&
        fast.getValue(index).isGreaterThan(fast.getValue(index - 1)) && rsi in 55.0..75.0 && price > previous.max()
    val sell = fast.getValue(index).isLessThan(slow.getValue(index)) &&
        fast.getValue(index).isLessThan(fast.getValue(index - 1)) && rsi in 25.0..45.0 && price < previous.min()
    if (!buy && !sell) return null

    val last = points.last()
    val entry = if (buy) last.ask else last.bid
    val distance = entry * if (style == TradeStyle.SCALP) 0.0015 else 0.0035
    if (last.ask - last.bid >= distance / 3) return null
    val factor = 10.0.pow(digits)
    fun rounded(value: Double) = round(value * factor) / factor
    val sl = if (style == TradeStyle.SWING) null else rounded(entry + if (buy) -distance else distance)
    val tp = if (style == TradeStyle.SWING) null else rounded(entry + (if (buy) 1 else -1) * distance * if (style == TradeStyle.SCALP) 1.5 else 0.6 / 0.35)
    if (sl != null && tp != null && (if (buy) sl >= last.bid || tp <= last.ask else sl <= last.ask || tp >= last.bid)) return null
    return LocalSignal(symbol, if (buy) "buy" else "sell", entry, sl, tp, "eaower12-$symbol-${now / 900_000}")
}

class DirectionGuard {
    private val streaks = mutableMapOf<String, Pair<String, Int>>()
    private val firstSeen = mutableMapOf<Long, Long>()

    fun observe(symbol: String, side: String?) {
        val prior = streaks[symbol]
        streaks[symbol] = (side ?: "neutral") to if (side == null) 0 else if (prior?.first == side) prior.second + 1 else 1
    }

    fun canEnter(symbol: String, side: String): Boolean =
        streaks[symbol]?.let { it.first == side && it.second >= 2 } ?: false

    fun canClose(position: Position, side: String, botName: String, now: Long): Boolean {
        val seen = firstSeen.getOrPut(position.ticket) { now }
        val owned = position.comment == "$botName-auto"
        val opposite = position.type?.let { (it == 0 && side == "sell") || (it == 1 && side == "buy") } ?: false
        val profit = position.profit ?: return false
        return owned && profit.isFinite() && profit <= 0 && opposite && now - seen >= 300_000 &&
            (streaks[position.symbol]?.let { it.first == side && it.second >= 3 } ?: false)
    }

    fun reset() { streaks.clear(); firstSeen.clear() }
}

data class MarketSession(val name: String, val country: String, val open: Boolean, val localTime: String)

fun marketSessions(now: Instant): List<MarketSession> = listOf(
    Triple("Sydney", "AU", "Australia/Sydney"),
    Triple("Tokyo", "JP", "Asia/Tokyo"),
    Triple("London", "GB", "Europe/London"),
    Triple("New York", "US", "America/New_York"),
).map { (name, country, zone) ->
    val local = now.atZone(ZoneId.of(zone))
    val start = if (name == "Tokyo") 9 else 8
    val open = local.dayOfWeek.value <= 5 && local.hour >= start && local.hour < start + 9
    MarketSession(name, country, open, "%02d:%02d".format(local.hour, local.minute))
}

fun countryFlag(country: String): String = country.uppercase().map {
    String(Character.toChars(0x1F1E6 + (it.code - 'A'.code)))
}.joinToString("")

fun hoursUntilChange(now: Instant, zone: ZoneId, startHour: Int): Int {
    val local = now.atZone(zone)
    val open = local.dayOfWeek.value <= 5 && local.hour >= startHour && local.hour < startHour + 9
    var next = local.toLocalDate().atTime(if (open) startHour + 9 else startHour, 0).atZone(zone)
    while (!next.isAfter(local) || next.dayOfWeek.value > 5) next = next.plusDays(1)
    return max(1, ceil(Duration.between(local, next).seconds / 3600.0).toInt())
}
