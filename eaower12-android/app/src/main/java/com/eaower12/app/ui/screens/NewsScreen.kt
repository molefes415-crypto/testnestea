package com.eaower12.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.eaower12.app.EaViewModel
import com.eaower12.app.news.CalendarParser
import com.eaower12.app.news.currencyFlag
import com.eaower12.app.ui.components.EaBrand
import com.eaower12.app.ui.components.EaCard
import com.eaower12.app.ui.components.EaSecondaryButton
import com.eaower12.app.ui.components.SectionLabel
import com.eaower12.app.ui.theme.TextMuted
import java.time.Instant
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit

@Composable
fun NewsScreen(model: EaViewModel) {
    var highOnly by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { model.loadNews() }
    val formatter = remember { DateTimeFormatter.ofPattern("EEE dd MMM • HH:mm").withZone(CalendarParser.SAST) }
    val events = model.news.filter {
        it.instant.isAfter(Instant.now().minus(1, ChronoUnit.DAYS)) && (!highOnly || it.impact.contains("high"))
    }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = androidx.compose.foundation.layout.PaddingValues(bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { EaBrand("Economic calendar • SAST") }
        item {
            Column(Modifier.padding(horizontal = 20.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Column {
                        SectionLabel("Market-moving events")
                        Text("News desk", style = MaterialTheme.typography.headlineMedium)
                    }
                    FilterChip(selected = highOnly, onClick = { highOnly = !highOnly }, label = { Text("High impact") })
                }
                Spacer(Modifier.height(12.dp))
                EaSecondaryButton(if (model.newsLoading) "Refreshing…" else "Refresh calendar", { model.loadNews(force = true) }, Modifier.fillMaxWidth(), enabled = !model.newsLoading)
                model.newsError?.let {
                    Spacer(Modifier.height(10.dp))
                    Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
                    if (model.news.isNotEmpty()) Text("Showing the last successfully loaded calendar.", color = TextMuted, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
        if (events.isEmpty() && !model.newsLoading) {
            item { Text("No matching events in the current calendar.", color = TextMuted, modifier = Modifier.padding(20.dp)) }
        }
        items(events, key = { it.id }) { event ->
            EaCard(Modifier.padding(horizontal = 20.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("${currencyFlag(event.currency)} ${event.currency}", color = MaterialTheme.colorScheme.secondary, style = MaterialTheme.typography.labelLarge)
                    Text(event.impact.uppercase(), color = if (event.impact.contains("high")) MaterialTheme.colorScheme.primary else TextMuted, style = MaterialTheme.typography.labelSmall)
                }
                Spacer(Modifier.height(12.dp))
                Text(event.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(6.dp))
                Text(formatter.format(event.instant) + " SAST", color = TextMuted, style = MaterialTheme.typography.bodyMedium)
                if (event.actual != null || event.forecast != null || event.previous != null) {
                    Spacer(Modifier.height(14.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Actual ${event.actual ?: "—"}", style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                        Text("Forecast ${event.forecast ?: "—"}", style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                        Text("Previous ${event.previous ?: "—"}", style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}
