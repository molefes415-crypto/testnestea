package com.eaower12.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.eaower12.app.EaViewModel
import com.eaower12.app.data.ExecutionMode
import com.eaower12.app.scanner.ScanStatus
import com.eaower12.app.scanner.SymbolConfig
import com.eaower12.app.scanner.TradeStyle
import com.eaower12.app.ui.components.EaBrand
import com.eaower12.app.ui.components.EaCard
import com.eaower12.app.ui.components.EaField
import com.eaower12.app.ui.components.EaPrimaryButton
import com.eaower12.app.ui.components.EaSecondaryButton
import com.eaower12.app.ui.components.Metric
import com.eaower12.app.ui.components.SectionLabel
import com.eaower12.app.ui.components.StatusDot
import com.eaower12.app.ui.theme.TextMuted

@Composable
fun ScannerScreen(model: EaViewModel, status: ScanStatus) {
    var symbol by rememberSaveable { mutableStateOf("") }
    var lots by rememberSaveable { mutableStateOf("0.01") }
    var trades by rememberSaveable { mutableStateOf("1") }
    var style by rememberSaveable { mutableStateOf(TradeStyle.DAY) }

    DisposableEffect(Unit) { onDispose { model.stopScanner() } }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 24.dp)) {
        EaBrand("Exact-symbol auto scanner")
        Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            EaCard(emphasized = status.running) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        SectionLabel("Live scanner status")
                        Spacer(Modifier.height(8.dp))
                        Text(if (status.running) "MONITORING" else "STANDBY", style = MaterialTheme.typography.headlineMedium)
                    }
                    StatusDot(status.running && status.terminal)
                }
                Spacer(Modifier.height(10.dp))
                Text(status.message, color = TextMuted)
                status.side?.let {
                    Spacer(Modifier.height(8.dp))
                    Text(it.uppercase(), color = MaterialTheme.colorScheme.secondary, style = MaterialTheme.typography.labelLarge)
                }
                Spacer(Modifier.height(18.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Metric("Symbol", status.symbol.ifBlank { "—" }, Modifier.weight(1f))
                    Metric("Bid", status.bid?.toString() ?: "—", Modifier.weight(1f))
                    Metric("Ask", status.ask?.toString() ?: "—", Modifier.weight(1f))
                }
                if (status.executed > 0) {
                    Spacer(Modifier.height(10.dp))
                    Text("${status.executed} demo orders confirmed by the broker", color = MaterialTheme.colorScheme.secondary, style = MaterialTheme.typography.labelSmall)
                }
            }

            EaCard {
                SectionLabel("Strategy configuration")
                Spacer(Modifier.height(14.dp))
                EaField(symbol, { symbol = it.trim() }, "Exact broker symbol (for example XAUUSD.m)")
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    EaField(lots, { lots = it }, "Lots", Modifier.weight(1f), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
                    EaField(trades, { trades = it }, "Trades 1–50", Modifier.weight(1f), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                }
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TradeStyle.entries.forEach { item ->
                        FilterChip(
                            selected = style == item,
                            onClick = { style = item },
                            label = { Text(item.name) },
                            colors = FilterChipDefaults.filterChipColors(selectedContainerColor = MaterialTheme.colorScheme.primary, selectedLabelColor = MaterialTheme.colorScheme.onPrimary),
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                Text("EMA 9/26 + RSI 14 • real quote warm-up • two entry confirmations", color = TextMuted, style = MaterialTheme.typography.bodyMedium)
            }

            EaCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Enable Auto Scanner", style = MaterialTheme.typography.titleMedium)
                        Text("Required before Start; runs only while this screen is open.", color = TextMuted, style = MaterialTheme.typography.bodyMedium)
                    }
                    Switch(model.autoScannerEnabled, model::setAutoScannerEnabled, colors = SwitchDefaults.colors(checkedTrackColor = MaterialTheme.colorScheme.primary))
                }
                Spacer(Modifier.height(16.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Demo test execution", style = MaterialTheme.typography.titleMedium)
                        Text("Verified demo only. Real, contest and unknown account types stay blocked.", color = TextMuted, style = MaterialTheme.typography.bodyMedium)
                    }
                    Switch(
                        checked = model.executionMode == ExecutionMode.DEMO_VERIFICATION,
                        onCheckedChange = model::setDemoExecution,
                        enabled = model.account != null && !model.busy,
                        colors = SwitchDefaults.colors(checkedTrackColor = MaterialTheme.colorScheme.secondary),
                    )
                }
            }

            if (status.running) {
                EaSecondaryButton("Stop scanner", model::stopScanner, Modifier.fillMaxWidth())
            } else {
                EaPrimaryButton(
                    "Start exact-symbol scan",
                    {
                        val config = SymbolConfig(symbol, lots.toDoubleOrNull() ?: 0.0, trades.toIntOrNull() ?: 0, style)
                        model.startScanner(config)
                    },
                    Modifier.fillMaxWidth(),
                    enabled = model.account != null && model.autoScannerEnabled && !model.busy,
                )
            }
            Text(
                if (model.executionMode == ExecutionMode.LOCKED) "Read-only mode: setups are shown, but no order can be sent." else "Demo test mode: every order is single-attempt and sent only after fresh account and price checks.",
                color = TextMuted,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}
