package com.herdade.app.ui.theme

import com.herdade.app.R
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale

/** Tokens do design system Herdade, tema Noite. */
object H {
    val Surface = Color(0xFF0E1512)
    val Raised = Color(0xFF17211D)
    val Sunken = Color(0xFF090E0C)
    val Ink = Color(0xFFF2EDE3)
    val Muted = Color(0xFFA3A89F)
    val Line = Color(0xFF26322D)
    val LineStrong = Color(0xFF5B665F)
    val HairlineGold = Color(0x73CDAE68)
    val Gold = Color(0xFFCDAE68)
    val GoldSoft = Color(0xFF2A2619)
    val OnGold = Color(0xFF0E1512)
    val Emerald = Color(0xFF24594A)
    val OnEmerald = Color(0xFFF2EDE3)
    val Positive = Color(0xFF7CC7A0)
    val Negative = Color(0xFFE8958A)

    /** Cores dos peões, na ordem em que os jogadores entram. */
    val PlayerColors = listOf(
        Color(0xFFCDAE68), Color(0xFF6FA8DC), Color(0xFFE3A35A),
        Color(0xFFC58BD6), Color(0xFF7CC7A0), Color(0xFFE8958A),
    )

    /*
     * Tipografia: Cormorant Garamond (títulos e saldos) e Inter (interface), ambas com licença OFL
     * (textos em /licenses). Os arquivos em res/font são instâncias fixas dos pesos usados,
     * recortadas para os caracteres do português.
     */
    val Display: FontFamily = FontFamily(
        Font(R.font.cormorant_garamond_medium, FontWeight.Medium),
        Font(R.font.cormorant_garamond_semibold, FontWeight.SemiBold),
    )
    val Sans: FontFamily = FontFamily(
        Font(R.font.inter_regular, FontWeight.Normal),
        Font(R.font.inter_medium, FontWeight.Medium),
        Font(R.font.inter_semibold, FontWeight.SemiBold),
    )

    val DisplayXl = TextStyle(fontFamily = Display, fontWeight = FontWeight.Medium, fontSize = 56.sp, lineHeight = 60.sp, color = Ink)
    val BalanceStyle = TextStyle(fontFamily = Display, fontWeight = FontWeight.Medium, fontSize = 44.sp, lineHeight = 48.sp, color = Ink)
    val Heading = TextStyle(fontFamily = Display, fontWeight = FontWeight.Medium, fontSize = 32.sp, lineHeight = 38.sp, color = Ink)
    val Title = TextStyle(fontFamily = Sans, fontWeight = FontWeight.SemiBold, fontSize = 17.sp, lineHeight = 24.sp, color = Ink)
    val Body = TextStyle(fontFamily = Sans, fontSize = 15.sp, lineHeight = 22.sp, color = Ink)
    val Amount = TextStyle(fontFamily = Sans, fontWeight = FontWeight.Medium, fontSize = 15.sp, lineHeight = 22.sp, color = Ink, fontFeatureSettings = "tnum")
    val Caption = TextStyle(fontFamily = Sans, fontSize = 13.sp, lineHeight = 18.sp, color = Muted)
    val Overline = TextStyle(fontFamily = Sans, fontWeight = FontWeight.SemiBold, fontSize = 11.sp, lineHeight = 16.sp, letterSpacing = 0.16.em, color = Muted)
}

@Composable
fun HerdadeTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = H.Gold, onPrimary = H.OnGold,
            background = H.Surface, onBackground = H.Ink,
            surface = H.Raised, onSurface = H.Ink,
            surfaceVariant = H.Sunken, onSurfaceVariant = H.Muted,
            outline = H.Line, error = H.Negative,
        ),
        content = content,
    )
}

private val moneyFormat = DecimalFormat("#,##0", DecimalFormatSymbols(Locale("pt", "BR")))

/** $ 1.842.000 */
fun money(v: Long): String = "$ " + moneyFormat.format(v)

/** + $ 26.000 / − $ 120.000 */
fun signedMoney(v: Long): String = (if (v >= 0) "+ " else "− ") + money(kotlin.math.abs(v))
