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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.eaower12.app.EaViewModel
import com.eaower12.app.data.ExecutionMode
import com.eaower12.app.data.Mt5Gateway
import com.eaower12.app.ui.components.EaBrand
import com.eaower12.app.ui.components.EaCard
import com.eaower12.app.ui.components.Metric
import com.eaower12.app.ui.components.SectionLabel
import com.eaower12.app.ui.theme.PaletteChoice
import com.eaower12.app.ui.theme.TextMuted

@Composable
fun SettingsScreen(model: EaViewModel) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 24.dp)) {
        EaBrand("Appearance and safety")
        Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            EaCard {
                SectionLabel("Independent interface palette")
                Spacer(Modifier.height(8.dp))
                Text("Make Eaower12 yours", style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(14.dp))
                PaletteChoice.entries.forEach { choice ->
                    FilterChip(
                        selected = model.palette == choice,
                        onClick = { model.selectPalette(choice) },
                        label = { Text(choice.label) },
                        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                        colors = FilterChipDefaults.filterChipColors(selectedContainerColor = choice.accent, selectedLabelColor = MaterialTheme.colorScheme.onPrimary),
                    )
                }
            }
            EaCard {
                SectionLabel("Trading safeguards")
                Spacer(Modifier.height(14.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Metric("Execution", if (model.executionMode == ExecutionMode.LOCKED) "LOCKED" else "DEMO TEST")
                    Metric("Password storage", "NEVER")
                    Metric("Order retry", "NONE")
                }
                Spacer(Modifier.height(16.dp))
                Text("Demo mode is process-memory only and resets after a restart. Real, contest and unknown account types cannot execute. Exact symbols and supplied stops are never replaced.", color = TextMuted)
            }
            EaCard {
                SectionLabel("Connection")
                Spacer(Modifier.height(10.dp))
                Text(Mt5Gateway.BASE, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.secondary)
                Spacer(Modifier.height(10.dp))
                Text("Personal-token access only. No gateway admin key or provider secret is included in this app.", color = TextMuted)
            }
            EaCard {
                SectionLabel("About")
                Spacer(Modifier.height(8.dp))
                Text("Eaower12 for Android", style = MaterialTheme.typography.titleLarge)
                Text("Version 1.0.0 • Package com.eaower12.app", color = TextMuted)
                Spacer(Modifier.height(8.dp))
                Text("The local scanner stops when you leave its screen or the app goes to the background. Economic-calendar viewing never places a trade.", color = TextMuted)
            }
        }
    }
}
