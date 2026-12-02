package com.eaower12.app

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.eaower12.app.data.AccountMismatch
import com.eaower12.app.data.BrokerExecution
import com.eaower12.app.data.ExecutionMode
import com.eaower12.app.data.GatewayFailure
import com.eaower12.app.data.Mt5Account
import com.eaower12.app.data.Mt5Gateway
import com.eaower12.app.data.Mt5Identity
import com.eaower12.app.data.Mt5Session
import com.eaower12.app.data.SessionStore
import com.eaower12.app.news.CalendarApi
import com.eaower12.app.news.CalendarEvent
import com.eaower12.app.scanner.LocalAutoScanner
import com.eaower12.app.scanner.SymbolConfig
import com.eaower12.app.ui.theme.PaletteChoice
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

class EaViewModel(application: Application) : AndroidViewModel(application) {
    private val gateway = Mt5Gateway { executionMode }
    private val store = SessionStore(application)
    private val calendarApi = CalendarApi()

    var session by mutableStateOf(store.loadSession())
        private set
    var account by mutableStateOf<Mt5Account?>(null)
        private set
    var identity by mutableStateOf(store.loadIdentity())
        private set
    var busy by mutableStateOf(false)
        private set
    var notice by mutableStateOf<String?>(null)
        private set
    var autoScannerEnabled by mutableStateOf(false)
        private set
    var executionMode by mutableStateOf(ExecutionMode.LOCKED)
        private set
    var palette by mutableStateOf(PaletteChoice.from(store.palette()))
        private set

    var news by mutableStateOf<List<CalendarEvent>>(emptyList())
        private set
    var newsLoading by mutableStateOf(false)
        private set
    var newsError by mutableStateOf<String?>(null)
        private set

    val scanner = LocalAutoScanner(gateway, { session }, { executionMode })
    val scanStatus = scanner.status

    init {
        session?.let(::restoreSession)
    }

    private fun restoreSession(saved: Mt5Session) = viewModelScope.launch {
        busy = true
        try {
            account = gateway.verify(saved)
            notice = "Saved MT5 session verified."
        } catch (error: AccountMismatch) {
            clearRejectedSession()
            notice = error.message
        } catch (error: GatewayFailure) {
            if (error.status == 401 || error.status == 403) {
                clearRejectedSession()
                notice = "Saved MT5 session was rejected. Connect again."
            } else {
                account = null
                notice = "MT5 is temporarily unavailable. Your saved token was retained."
            }
        } catch (error: Exception) {
            if (error is CancellationException) throw error
            account = null
            notice = "Could not verify the saved MT5 session. Your token was retained."
        } finally {
            busy = false
        }
    }

    fun connect(loginText: String, password: String, server: String, email: String, mentorId: String) = viewModelScope.launch {
        if (busy) return@launch
        busy = true
        notice = null
        try {
            val login = loginText.toLongOrNull()?.takeIf { it > 0 } ?: error("Enter a valid MT5 account number")
            require(password.isNotEmpty()) { "Enter the trading password" }
            require(server.isNotBlank()) { "Enter the exact MT5 server name" }
            val submittedIdentity = Mt5Identity(email.trim(), mentorId.trim())
            require(submittedIdentity.email.contains("@")) { "Enter your existing app email" }
            require(submittedIdentity.mentorId.isNotBlank()) { "Enter your existing mentor ID" }
            val linked = gateway.link(login, password, server.trim(), submittedIdentity)
            val verified = gateway.verify(linked)
            store.saveVerified(linked, verified)
            store.saveIdentity(submittedIdentity)
            identity = submittedIdentity
            session = linked
            account = verified
            executionMode = ExecutionMode.LOCKED
            notice = "MT5 account ${verified.login} verified and connected. Execution remains locked."
        } catch (error: Exception) {
            if (error is CancellationException) throw error
            account = null
            notice = error.message ?: "MT5 connection failed"
        } finally {
            busy = false
        }
    }

    fun refreshAccount() = viewModelScope.launch {
        val current = session ?: return@launch
        if (busy) return@launch
        busy = true
        try {
            account = gateway.verify(current)
            notice = "Account details refreshed."
        } catch (error: AccountMismatch) {
            scanner.stop()
            clearRejectedSession()
            notice = error.message
        } catch (error: GatewayFailure) {
            if (error.status == 401 || error.status == 403) {
                scanner.stop()
                clearRejectedSession()
            }
            notice = error.message
        } catch (error: Exception) {
            if (error is CancellationException) throw error
            notice = error.message ?: "Account refresh failed"
        } finally {
            busy = false
        }
    }

    fun disconnect() {
        scanner.stop()
        executionMode = ExecutionMode.LOCKED
        clearRejectedSession()
        notice = "MT5 disconnected. The personal token was removed."
    }

    private fun clearRejectedSession() {
        store.clearSession()
        session = null
        account = null
        executionMode = ExecutionMode.LOCKED
    }

    fun setAutoScannerEnabled(enabled: Boolean) {
        autoScannerEnabled = enabled
        if (!enabled) scanner.stop()
    }

    fun setDemoExecution(enabled: Boolean) {
        if (!enabled) {
            executionMode = ExecutionMode.LOCKED
            notice = "Order execution locked."
            return
        }
        val current = session ?: run {
            notice = "Connect and verify a demo account first."
            return
        }
        viewModelScope.launch {
            busy = true
            try {
                val verified = gateway.verify(current)
                account = verified
                BrokerExecution.require(ExecutionMode.DEMO_VERIFICATION, verified)
                executionMode = ExecutionMode.DEMO_VERIFICATION
                notice = "Demo test execution enabled for account ${verified.login}. It resets when the app process restarts."
            } catch (error: Exception) {
                if (error is CancellationException) throw error
                executionMode = ExecutionMode.LOCKED
                if (error is AccountMismatch) clearRejectedSession()
                notice = error.message ?: BrokerExecution.LIVE_MESSAGE
            } finally {
                busy = false
            }
        }
    }

    fun startScanner(config: SymbolConfig) {
        val current = session ?: run {
            notice = "Connect an MT5 account first."
            return
        }
        try {
            scanner.start(viewModelScope, current, config, autoScannerEnabled)
            notice = if (executionMode == ExecutionMode.LOCKED) "Read-only scanner started. Orders remain locked." else "Demo verification scanner started."
        } catch (error: Exception) {
            notice = error.message ?: "Scanner could not start"
        }
    }

    fun stopScanner() = scanner.stop()
    fun onAppBackground() = scanner.stop()

    fun loadNews(force: Boolean = false) {
        if (newsLoading || (news.isNotEmpty() && !force)) return
        viewModelScope.launch {
            newsLoading = true
            newsError = null
            try {
                news = calendarApi.calendar()
            } catch (error: Exception) {
                if (error is CancellationException) throw error
                newsError = error.message ?: "Calendar unavailable"
            } finally {
                newsLoading = false
            }
        }
    }

    fun selectPalette(choice: PaletteChoice) {
        palette = choice
        store.savePalette(choice.name)
    }

    fun clearNotice() { notice = null }

    override fun onCleared() {
        scanner.stop()
        super.onCleared()
    }
}
