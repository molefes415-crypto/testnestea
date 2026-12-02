package com.eaower12.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

enum class PaletteChoice(val label: String, val accent: Color, val highlight: Color) {
    CRIMSON("Crimson / Gold", Color(0xFFE5484D), Color(0xFFF4C95D)),
    CYAN("Cyan / Navy", Color(0xFF22D3EE), Color(0xFF8BA3C7)),
    EMERALD("Emerald / Black", Color(0xFF34D399), Color(0xFFD8E5DE));

    companion object {
        fun from(name: String): PaletteChoice = entries.firstOrNull { it.name == name } ?: CRIMSON
    }
}

val Ink = Color(0xFF090A0F)
val Panel = Color(0xFF12151D)
val PanelRaised = Color(0xFF191D27)
val TextPrimary = Color(0xFFF6F3EE)
val TextMuted = Color(0xFF9AA2B1)
val Success = Color(0xFF55D98B)
val Danger = Color(0xFFFF6B6B)

@Composable
fun Eaower12Theme(palette: PaletteChoice, content: @Composable () -> Unit) {
    val colors = darkColorScheme(
        primary = palette.accent,
        onPrimary = Ink,
        secondary = palette.highlight,
        onSecondary = Ink,
        background = Ink,
        onBackground = TextPrimary,
        surface = Panel,
        onSurface = TextPrimary,
        surfaceVariant = PanelRaised,
        onSurfaceVariant = TextMuted,
        outline = palette.accent.copy(alpha = 0.35f),
        error = Danger,
        onError = Ink,
    )
    val typography = Typography(
        displaySmall = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Black, fontSize = 38.sp, lineHeight = 42.sp, letterSpacing = (-1).sp),
        headlineMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.ExtraBold, fontSize = 26.sp, lineHeight = 32.sp),
        titleLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Bold, fontSize = 20.sp),
        titleMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.SemiBold, fontSize = 16.sp),
        bodyLarge = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 16.sp, lineHeight = 24.sp),
        bodyMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 14.sp, lineHeight = 20.sp),
        labelLarge = TextStyle(fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, fontSize = 12.sp, letterSpacing = 1.4.sp),
        labelSmall = TextStyle(fontFamily = FontFamily.Monospace, fontWeight = FontWeight.SemiBold, fontSize = 10.sp, letterSpacing = 1.1.sp),
    )
    MaterialTheme(colorScheme = colors, typography = typography, content = content)
}
