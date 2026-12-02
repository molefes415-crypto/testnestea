package com.eaower12.app

import com.eaower12.app.data.BrokerExecution
import com.eaower12.app.data.ExecutionMode
import com.eaower12.app.data.Mt5Account
import com.eaower12.app.data.Mt5Session
import com.eaower12.app.data.OrderResult
import com.eaower12.app.data.Position
import com.eaower12.app.data.RequestTimeouts
import com.eaower12.app.data.confirmed
import com.eaower12.app.data.matches
import com.eaower12.app.news.CalendarParser
import com.eaower12.app.news.currencyFlag
import com.eaower12.app.scanner.DirectionGuard
import com.eaower12.app.scanner.PriceSample
import com.eaower12.app.scanner.SymbolConfig
import com.eaower12.app.scanner.TradeStyle
import com.eaower12.app.scanner.localSignal
import com.eaower12.app.scanner.validateConfig
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant

class TradingSafetyTest {
    private val session = Mt5Session("personal-token", 123456, "Broker-Demo")

    @Test fun executionIsLockedByDefault() {
        assertThrows(IllegalStateException::class.java) {
            BrokerExecution.require(ExecutionMode.LOCKED, Mt5Account(login = 123456, server = "Broker-Demo", tradeMode = 0))
        }
    }

    @Test fun verifiedDemoCanUseExplicitTestMode() {
        BrokerExecution.require(ExecutionMode.DEMO_VERIFICATION, Mt5Account(login = 123456, server = "Broker-Demo", tradeMode = 0))
    }

    @Test fun realAccountCannotExecuteEvenInDemoMode() {
        val error = assertThrows(IllegalStateException::class.java) {
            BrokerExecution.require(ExecutionMode.DEMO_VERIFICATION, Mt5Account(login = 123456, server = "Broker-Live", tradeMode = 2))
        }
        assertEquals(BrokerExecution.LIVE_MESSAGE, error.message)
    }

    @Test fun contestAccountCannotExecute() {
        assertThrows(IllegalStateException::class.java) {
            BrokerExecution.require(ExecutionMode.DEMO_VERIFICATION, Mt5Account(login = 123456, server = "Broker-Contest", tradeMode = 1))
        }
    }

    @Test fun missingAccountTypeCannotExecute() {
        assertThrows(IllegalStateException::class.java) {
            BrokerExecution.require(ExecutionMode.DEMO_VERIFICATION, Mt5Account(login = 123456, server = "Broker-Demo", tradeMode = null))
        }
    }

    @Test fun disconnectedAccountCannotExecute() {
        assertThrows(IllegalStateException::class.java) {
            BrokerExecution.require(ExecutionMode.DEMO_VERIFICATION, Mt5Account(login = 123456, server = "Broker-Demo", connected = false, tradeMode = 0))
        }
    }

    @Test fun accountAndServerMustMatchSession() {
        assertTrue(Mt5Account(login = 123456, server = "Broker-Demo").matches(session))
        assertFalse(Mt5Account(login = 999, server = "Broker-Demo").matches(session))
        assertFalse(Mt5Account(login = 123456, server = "Other").matches(session))
    }

    @Test fun exactSymbolSuffixIsRetained() {
        validateConfig(SymbolConfig("XAUUSD.m", 0.01, 1, TradeStyle.DAY))
        assertThrows(IllegalArgumentException::class.java) {
            validateConfig(SymbolConfig("XAUUSD.m!", 0.01, 1, TradeStyle.DAY))
        }
    }

    @Test fun selectedTradeCountIsNeverSilentlyClamped() {
        validateConfig(SymbolConfig("XAUUSD.m", 0.01, 50, TradeStyle.DAY))
        assertThrows(IllegalArgumentException::class.java) {
            validateConfig(SymbolConfig("XAUUSD.m", 0.01, 51, TradeStyle.DAY))
        }
    }

    @Test fun entryNeedsTwoConsecutiveConfirmations() {
        val guard = DirectionGuard()
        guard.observe("XAUUSD.m", "buy")
        assertFalse(guard.canEnter("XAUUSD.m", "buy"))
        guard.observe("XAUUSD.m", "buy")
        assertTrue(guard.canEnter("XAUUSD.m", "buy"))
        guard.observe("XAUUSD.m", null)
        assertFalse(guard.canEnter("XAUUSD.m", "buy"))
    }

    @Test fun reversalNeedsThreeConfirmationsAndFiveMinutes() {
        val guard = DirectionGuard()
        val position = Position(1, "XAUUSD.m", 0, -1.0, "Eaower12-auto")
        repeat(2) { guard.observe("XAUUSD.m", "sell") }
        assertFalse(guard.canClose(position, "sell", "Eaower12", 0))
        guard.observe("XAUUSD.m", "sell")
        assertFalse(guard.canClose(position, "sell", "Eaower12", 299_999))
        assertTrue(guard.canClose(position, "sell", "Eaower12", 300_000))
    }

    @Test fun profitablePositionNeverClosesOnReversal() {
        val guard = DirectionGuard()
        val position = Position(1, "XAUUSD.m", 0, 8.2, "Eaower12-auto")
        repeat(3) { guard.observe("XAUUSD.m", "sell") }
        guard.canClose(position, "sell", "Eaower12", 0)
        assertFalse(guard.canClose(position, "sell", "Eaower12", 600_000))
    }

    @Test fun foreignPositionCannotBeClosedByRobot() {
        val guard = DirectionGuard()
        val position = Position(1, "XAUUSD.m", 0, -1.0, "manual")
        repeat(3) { guard.observe("XAUUSD.m", "sell") }
        assertFalse(guard.canClose(position, "sell", "Eaower12", 600_000))
    }

    @Test fun rejectedBrokerReplyIsNotSuccessfulExecution() {
        assertFalse(confirmed(OrderResult(success = null, retcode = 10016, order = 1, comment = "Invalid stops")))
        assertTrue(confirmed(OrderResult(success = null, retcode = 10009, order = 1, comment = "Done")))
    }

    @Test fun strategyCannotBypassThreeMinuteWarmup() {
        val points = (0..39).map { PriceSample(100.0 + it, 100.1 + it, 1_000_000L + it * 1000) }
        assertNull(localSignal("XAUUSD.m", points, 2, TradeStyle.DAY, 1_039_000L))
    }

    @Test fun linkingTimeoutIsTwoHundredSeconds() {
        assertEquals(200L, RequestTimeouts.LINK_SECONDS)
        assertEquals(30L, RequestTimeouts.ORDER_SECONDS)
    }

    @Test fun calendarUsesSastAndDeduplicatesGroups() {
        val text = """{"success":true,"groups":{"today":[{"id":1,"title":"CPI","currency":"USD","datetime_sast":"2026-11-19 18:30:00"}],"tomorrow":[{"id":1,"title":"CPI","currency":"USD","datetime_sast":"2026-11-19 18:30:00"}]}}"""
        val events = CalendarParser.parse(text)
        assertEquals(1, events.size)
        assertEquals(Instant.parse("2026-11-19T16:30:00Z"), events.single().instant)
        assertEquals("🇺🇸", currencyFlag("USD"))
    }

    @Test fun providerNoticeIsNotAnEvent() {
        assertEquals(0, CalendarParser.parse("""{"success":true,"events":[{"title":"API key required","ts":1795104000}]}""").size)
    }
}
