package com.eaower12.app.data

import com.google.gson.JsonElement
import com.google.gson.annotations.SerializedName
import java.io.IOException

class AccountMismatch : IOException("MT5 account changed or disconnected; log in again")

data class Mt5Identity(val email: String, val mentorId: String)
data class Mt5Session(val token: String, val login: Long, val server: String)

data class Mt5Account(
    val login: Long = 0,
    val server: String = "",
    val name: String? = null,
    val balance: Double? = null,
    val equity: Double? = null,
    val margin: Double? = null,
    val currency: String? = null,
    val connected: Boolean? = null,
    @SerializedName("trade_mode") val tradeMode: Int? = null,
)

data class Quote(
    val symbol: String = "",
    val bid: Double = 0.0,
    val ask: Double = 0.0,
    val digits: Int = -1,
    val time: String? = null,
)

data class TickHistory(
    val symbol: String = "",
    @SerializedName("last_msc") val lastMsc: Long = 0,
    val ticks: List<List<Double>>? = null,
)

data class Position(
    val ticket: Long = 0,
    val symbol: String = "",
    val type: Int? = null,
    val profit: Double? = null,
    val comment: String? = null,
)

data class OrderResult(
    val success: Boolean? = null,
    val retcode: Int? = null,
    val order: Long? = null,
    val ticket: Long? = null,
    val error: JsonElement? = null,
    val comment: String? = null,
)

object RequestTimeouts {
    const val CONNECT_SECONDS = 20L
    const val LINK_SECONDS = 200L
    const val READ_SECONDS = 30L
    const val ORDER_SECONDS = 30L
    const val WRITE_SECONDS = 30L
}

enum class ExecutionMode { LOCKED, DEMO_VERIFICATION }

object BrokerExecution {
    const val LOCKED_MESSAGE = "Order execution is locked. Enable demo test mode only after a demo account is verified."
    const val LIVE_MESSAGE = "Live trading is disabled. Only a gateway-confirmed MT5 demo account can use test execution."

    fun require(mode: ExecutionMode, account: Mt5Account) {
        check(mode != ExecutionMode.LOCKED) { LOCKED_MESSAGE }
        check(account.connected != false && account.tradeMode == 0) { LIVE_MESSAGE }
    }
}

fun Mt5Account.matches(session: Mt5Session): Boolean =
    login == session.login && server == session.server && connected != false

fun confirmed(result: OrderResult): Boolean = result.success != false && result.error == null &&
    (result.retcode?.let { it in setOf(10008, 10009, 10010) }
        ?: ((result.order ?: result.ticket ?: 0L) > 0L))
