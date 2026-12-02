package com.eaower12.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.eaower12.app.data.ExecutionMode
import com.eaower12.app.data.Mt5Account
import com.eaower12.app.scanner.ScanStatus
import com.eaower12.app.scanner.countryFlag
import com.eaower12.app.scanner.marketSessions
import com.eaower12.app.ui.components.AccountFace
import com.eaower12.app.ui.components.EaBrand
import com.eaower12.app.ui.components.EaCard
import com.eaower12.app.ui.components.EaPrimaryButton
import com.eaower12.app.ui.components.EaSecondaryButton
import com.eaower12.app.ui.components.SectionLabel
import com.eaower12.app.ui.components.StatusDot
import com.eaower12.app.ui.theme.TextMuted
import java.time.Instant

@Composable
fun HomeScreen(
    account: Mt5Account?,
    scanStatus: ScanStatus,
    executionMode: ExecutionMode,
    onOpenScanner: () -> Unit,
    onOpenNews: () -> Unit,
    onOpenMt5: () -> Unit,
) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 24.dp)) {
        EaBrand("Independent trading console")
        Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            EaCard(emphasized = true) {
                SectionLabel("Private market workspace")
                Spacer(Modifier.height(12.dp))
                Text("Precision\nover noise.", style = MaterialTheme.typography.displaySmall)
                Spacer(Modifier.height(12.dp))
                Text("A separate Android experience for verified MT5 access, exact-symbol analysis and economic events.", color = TextMuted)
                Spacer(Modifier.height(18.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    EaPrimaryButton("Open scanner", onOpenScanner, Modifier.weight(1f))
                    EaSecondaryButton(if (account == null) "Connect" else "Account", onOpenMt5, Modifier.weight(0.75f))
                }
            }

            AccountFace(account, Modifier.clickable(onClick = onOpenMt5))

            EaCard {
                Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        SectionLabel("Auto scanner")
                        Spacer(Modifier.height(8.dp))
                        Text(if (scanStatus.running) "Monitoring broker prices" else "Scanner is stopped", style = MaterialTheme.typography.titleLarge)
                        Text(scanStatus.message, color = TextMuted, style = MaterialTheme.typography.bodyMedium)
                    }
                    StatusDot(scanStatus.running && scanStatus.terminal)
                }
                Spacer(Modifier.height(12.dp))
                Text(
                    if (executionMode == ExecutionMode.DEMO_VERIFICATION) "DEMO TEST EXECUTION" else "READ-ONLY • EXECUTION LOCKED",
                    color = if (executionMode == ExecutionMode.DEMO_VERIFICATION) MaterialTheme.colorScheme.secondary else TextMuted,
                    style = MaterialTheme.typography.labelSmall,
                )
            }

            EaCard {
                SectionLabel("Global sessions • local time")
                Spacer(Modifier.height(14.dp))
                marketSessions(Instant.now()).chunked(2).forEach { row ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 7.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        row.forEach { session ->
                            Row(Modifier.weight(1f), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text("${countryFlag(session.country)} ${session.name}", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                                Text(if (session.open) "${session.localTime} OPEN" else session.localTime, color = if (session.open) MaterialTheme.colorScheme.secondary else TextMuted, style = MaterialTheme.typography.labelSmall)
                            }
                        }
                        if (row.size == 1) Spacer(Modifier.weight(1f))
                    }
                }
            }

            EaSecondaryButton("View economic calendar", onOpenNews, Modifier.fillMaxWidth())
        }
    }
}

