package com.eaower12.app.scanner

import com.eaower12.app.data.AmbiguousOrder
import com.eaower12.app.data.ExecutionMode
import com.eaower12.app.data.GatewayFailure
import com.eaower12.app.data.Mt5Gateway
import com.eaower12.app.data.Mt5Session
import com.eaower12.app.data.confirmed
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.IOException

data class ScanStatus(
    val running: Boolean = false,
    val connected: Boolean = false,
    val terminal: Boolean = false,
    val demoExecution: Boolean = false,
    val executed: Int = 0,
    val symbol: String = "",
    val message: String = "Stopped",
    val side: String? = null,
    val bid: Double? = null,
    val ask: Double? = null,
)

/** Sequential five-second broker reads while the app is foreground. No cloud scanner or fabricated stream. */
class LocalAutoScanner(
    private val gateway: Mt5Gateway,
    private val currentSession: () -> Mt5Session?,
    private val executionMode: () -> ExecutionMode,
) {
    private val mutable = MutableStateFlow(ScanStatus())
    val status = mutable.asStateFlow()
    private var job: Job? = null
    private val history = mutableMapOf<String, MutableList<PriceSample>>()
    private val lastTimes = mutableMapOf<String, Pair<String, Long>>()
    private val attempted = mutableSetOf<String>()
    private val guard = DirectionGuard()
    private var historySession: Mt5Session? = null
    private var confirmedExecutions = 0

    fun start(scope: CoroutineScope, session: Mt5Session, config: SymbolConfig, enabled: Boolean) {
        require(enabled) { "Enable Auto Scanner before pressing Start" }
        validateConfig(config)
        stop()
        if (historySession != session) {
            history.clear(); lastTimes.clear(); attempted.clear(); historySession = session
        }
        guard.reset()
        confirmedExecutions = 0
        job = scope.launch {
            try {
                gateway.verify(session)
                ensureCurrent(session)
                mutable.value = ScanStatus(running = true, connected = true, terminal = true, message = "Monitoring exact broker prices")
                while (isActive) {
                    ensureCurrent(session)
                    try { scanOne(session, config) }
                    catch (error: GatewayFailure) {
                        if (error.status == 401 || error.status == 403) throw error
                        mutable.value = mutable.value.copy(terminal = false, message = error.message ?: "Gateway read failed")
                    } catch (error: AmbiguousOrder) {
                        throw error
                    } catch (error: CancellationException) {
                        throw error
                    } catch (_: IOException) {
                        mutable.value = mutable.value.copy(terminal = false, message = "Broker read unavailable; waiting to reverify")
                    }
                    delay(5_000)
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                mutable.value = mutable.value.copy(running = false, connected = false, terminal = false, message = error.message ?: "Scanner stopped")
            } finally {
                mutable.value = mutable.value.copy(running = false)
            }
        }
    }

    private suspend fun ensureCurrent(session: Mt5Session) {
        currentCoroutineContext().ensureActive()
        check(currentSession() == session) { "MT5 account changed; scanner stopped" }
    }

    private suspend fun scanOne(session: Mt5Session, config: SymbolConfig) {
        gateway.verify(session)
        ensureCurrent(session)
        val quote = gateway.quote(session, config.symbol)
        ensureCurrent(session)
        val now = System.currentTimeMillis()
        val time = quote.time?.takeIf { it.isNotBlank() } ?: error("Broker quote timestamp missing; no trade sent")
        val prior = lastTimes[config.symbol]
        if (prior?.first != time) lastTimes[config.symbol] = time to now
        check(now - (lastTimes[config.symbol]?.second ?: now) <= 30_000) { "Broker quote stopped updating; scanner stopped" }

        val points = history.getOrPut(config.symbol) { mutableListOf() }
        if (points.isEmpty()) seedBrokerTicks(session, config.symbol, now, points)
        points.removeAll { now - it.observedAt !in 0..600_000 || it.observedAt >= now }
        points.add(PriceSample(quote.bid, quote.ask, now))
        while (points.size > 120) points.removeAt(0)

        val signal = localSignal(config.symbol, points, quote.digits, config.style, now)
        guard.observe(config.symbol, signal?.side)
        mutable.value = mutable.value.copy(
            terminal = true,
            connected = true,
            demoExecution = executionMode() == ExecutionMode.DEMO_VERIFICATION,
            symbol = config.symbol,
            bid = quote.bid,
            ask = quote.ask,
            side = signal?.side,
            message = if (signal == null) "Monitoring exact broker prices" else "${signal.side.uppercase()} setup detected",
        )
        if (signal == null) return

        if (executionMode() == ExecutionMode.LOCKED) {
            mutable.value = mutable.value.copy(message = "${signal.side.uppercase()} setup found — execution locked")
            return
        }

        val positions = gateway.positions(session).filter { it.symbol == config.symbol }
        ensureCurrent(session)
        if (positions.isNotEmpty()) {
            if (config.style == TradeStyle.SWING) for (position in positions) {
                if (!guard.canClose(position, signal.side, BOT_NAME, now)) continue
                ensureCurrent(session)
                val closed = gateway.close(session, position.ticket)
                check(confirmed(closed)) { "Broker did not confirm close; scanner stopped, no retry" }
            }
            return
        }
        if (!guard.canEnter(config.symbol, signal.side) || signal.id in attempted) return
        attempted.add(signal.id)
        repeat(config.trades) { index ->
            ensureCurrent(session)
            val fresh = gateway.quote(session, config.symbol)
            ensureCurrent(session)
            val checked = localSignal(
                config.symbol,
                points.dropLast(1) + PriceSample(fresh.bid, fresh.ask, System.currentTimeMillis()),
                fresh.digits,
                config.style,
                System.currentTimeMillis(),
            )
            check(checked?.side == signal.side && fresh.digits == quote.digits) { "Setup changed before execution; scanner stopped" }
            val sl = signal.sl
            val tp = signal.tp
            check(sl == null || tp == null || if (signal.side == "buy") sl < fresh.bid && tp > fresh.ask else sl > fresh.ask && tp < fresh.bid) {
                "Stop levels no longer valid; no order sent"
            }
            val reply = gateway.order(session, signal, config.lots, BOT_NAME)
            check(confirmed(reply)) { "Broker did not confirm order; scanner stopped, no retry" }
            confirmedExecutions++
            mutable.value = mutable.value.copy(
                executed = confirmedExecutions,
                message = "Demo broker confirmed ${index + 1}/${config.trades} ${signal.side.uppercase()} ${config.symbol}",
            )
        }
    }

    private suspend fun seedBrokerTicks(session: Mt5Session, symbol: String, now: Long, points: MutableList<PriceSample>) {
        try {
            val ticks = gateway.ticks(session, symbol)
            ensureCurrent(session)
            if (ticks.symbol != symbol || ticks.lastMsc <= 0) return
            ticks.ticks.orEmpty()
                .filter { it.size == 3 && it.all(Double::isFinite) && it[1] > 0 && it[2] >= it[1] && it[0] <= ticks.lastMsc }
                .groupBy { (it[0] / 5000).toLong() }
                .values.map { it.last() }
                .sortedBy { it[0] }
                .map { PriceSample(it[1], it[2], now - (ticks.lastMsc - it[0].toLong()) - 1) }
                .filter { now - it.observedAt in 0..600_000 }
                .forEach(points::add)
        } catch (error: CancellationException) {
            throw error
        } catch (error: GatewayFailure) {
            if (error.status == 401 || error.status == 403) throw error
        } catch (_: IOException) {
            // Missing tick history: warm up from real polling instead of inventing samples.
        }
    }

    fun stop() {
        job?.cancel()
        job = null
        mutable.value = mutable.value.copy(running = false, message = "Stopped", side = null, bid = null, ask = null)
    }

    companion object { const val BOT_NAME = "Eaower12" }
}
