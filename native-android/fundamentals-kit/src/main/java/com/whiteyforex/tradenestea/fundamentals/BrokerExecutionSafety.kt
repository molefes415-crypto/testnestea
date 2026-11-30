package com.whiteyforex.tradenestea.fundamentals

class BrokerExecutionDisabled : IllegalStateException(
    "Broker order execution remains disabled until the gateway’s positions and order/close response formats are verified. Live trading remains disabled."
)
class LiveTradingDisabled : IllegalStateException(
    "Live trading remains disabled. Demo verification requires a gateway-confirmed MT5 demo account."
)

enum class BrokerExecutionMode { LOCKED, DEMO_VERIFICATION }

/** Default is read-only. DEMO_VERIFICATION is deliberate and accepts only MT5 trade_mode 0 (demo). */
internal object BrokerExecutionSafety {
    const val GATEWAY_CONTRACT_VERIFIED = false
    const val LIVE_TRADING_ENABLED = false
    private const val MT5_DEMO_TRADE_MODE = 0

    fun requireExecution(mode: BrokerExecutionMode, verifiedTradeMode: Int?) {
        if (mode == BrokerExecutionMode.LOCKED) throw BrokerExecutionDisabled()
        if (LIVE_TRADING_ENABLED || verifiedTradeMode != MT5_DEMO_TRADE_MODE) throw LiveTradingDisabled()
    }
}

/** Process-memory only: process death and app restart require a fresh verified link. */
class InMemoryMt5SessionStore {
    @Volatile private var session: Mt5Session? = null
    fun get(): Mt5Session? = session
    fun replaceAfterVerification(verified: Mt5Session) { session = verified }
    fun clear() { session = null }
}
