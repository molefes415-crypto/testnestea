package com.eaower12.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.eaower12.app.data.Mt5Account
import com.eaower12.app.ui.theme.Ink
import com.eaower12.app.ui.theme.Success
import com.eaower12.app.ui.theme.TextMuted

@Composable
fun EaBackground(content: @Composable () -> Unit) {
    val accent = MaterialTheme.colorScheme.primary
    Box(Modifier.fillMaxSize().background(Ink)) {
        Canvas(Modifier.fillMaxSize()) {
            drawRect(Brush.radialGradient(listOf(accent.copy(alpha = 0.13f), Color.Transparent), center = Offset(size.width, 0f), radius = size.width * 0.9f))
            val step = 44.dp.toPx()
            var x = 0f
            while (x < size.width) {
                drawLine(accent.copy(alpha = 0.025f), Offset(x, 0f), Offset(x, size.height), 1f)
                x += step
            }
            var y = 0f
            while (y < size.height) {
                drawLine(accent.copy(alpha = 0.025f), Offset(0f, y), Offset(size.width, y), 1f)
                y += step
            }
        }
        content()
    }
}

@Composable
fun EaBrand(subtitle: String) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier.size(42.dp).background(MaterialTheme.colorScheme.primary, RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Text("E12", color = Ink, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Black)
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text("EAOWER12", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Black)
            Text(subtitle.uppercase(), color = MaterialTheme.colorScheme.secondary, style = MaterialTheme.typography.labelSmall)
        }
    }
}

@Composable
fun EaCard(modifier: Modifier = Modifier, emphasized: Boolean = false, content: @Composable ColumnScope.() -> Unit) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface.copy(alpha = 0.91f)),
        border = CardDefaults.outlinedCardBorder().copy(
            brush = Brush.linearGradient(listOf(
                MaterialTheme.colorScheme.primary.copy(alpha = if (emphasized) 0.85f else 0.35f),
                MaterialTheme.colorScheme.secondary.copy(alpha = 0.15f),
            )),
            width = if (emphasized) 1.5.dp else 1.dp,
        ),
    ) {
        Column(Modifier.padding(20.dp), content = content)
    }
}

@Composable
fun SectionLabel(text: String) {
    Text(text.uppercase(), color = MaterialTheme.colorScheme.secondary, style = MaterialTheme.typography.labelSmall)
}

@Composable
fun EaPrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    Button(
        onClick = onClick,
        modifier = modifier.height(50.dp),
        enabled = enabled,
        shape = RoundedCornerShape(15.dp),
        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary, contentColor = Ink),
    ) { Text(text, style = MaterialTheme.typography.labelLarge) }
}

@Composable
fun EaSecondaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    OutlinedButton(
        onClick = onClick,
        modifier = modifier.height(50.dp),
        enabled = enabled,
        shape = RoundedCornerShape(15.dp),
        border = CardDefaults.outlinedCardBorder().copy(brush = Brush.linearGradient(listOf(MaterialTheme.colorScheme.outline, MaterialTheme.colorScheme.outline))),
    ) { Text(text, style = MaterialTheme.typography.labelLarge) }
}

@Composable
fun EaField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    secret: Boolean = false,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = modifier.fillMaxWidth(),
        label = { Text(label) },
        singleLine = true,
        visualTransformation = if (secret) PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = keyboardOptions,
        shape = RoundedCornerShape(15.dp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = MaterialTheme.colorScheme.primary,
            unfocusedBorderColor = MaterialTheme.colorScheme.outline.copy(alpha = 0.45f),
            focusedContainerColor = Ink.copy(alpha = 0.55f),
            unfocusedContainerColor = Ink.copy(alpha = 0.45f),
        ),
    )
}

@Composable
fun StatusDot(active: Boolean, color: Color = if (active) Success else TextMuted) {
    Box(Modifier.size(9.dp).background(color, CircleShape))
}

@Composable
fun Metric(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier) {
        Text(label.uppercase(), color = TextMuted, style = MaterialTheme.typography.labelSmall)
        Spacer(Modifier.height(5.dp))
        Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun AccountFace(account: Mt5Account?, modifier: Modifier = Modifier) {
    val masked = account?.login?.toString()?.let { it.take(4) + "***" } ?: "Not connected"
    val currency = account?.currency?.takeIf { it.isNotBlank() }.orEmpty()
    fun money(value: Double?) = value?.let { String.format("%.2f", it) } ?: "—"
    EaCard(modifier, emphasized = account != null) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                SectionLabel(if (currency.isBlank()) "Verified MT5 account" else "Verified MT5 account • $currency")
                Spacer(Modifier.height(8.dp))
                Text(masked, style = MaterialTheme.typography.headlineMedium)
                Text(account?.server ?: "Connect to view real account details", color = TextMuted, style = MaterialTheme.typography.bodyMedium)
            }
            StatusDot(account != null)
        }
        Spacer(Modifier.height(22.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Metric("Balance", money(account?.balance), Modifier.weight(1f))
            Metric("Equity", money(account?.equity), Modifier.weight(1f))
            Metric("Margin", money(account?.margin), Modifier.weight(1f))
        }
        Spacer(Modifier.height(18.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(account?.name?.takeIf { it.isNotBlank() } ?: "Account holder not supplied", color = TextMuted, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
            Text(when (account?.tradeMode) { 0 -> "DEMO"; 1 -> "CONTEST"; 2 -> "LIVE"; else -> "TYPE UNKNOWN" }, color = if (account?.tradeMode == 0) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelSmall)
        }
    }
}
