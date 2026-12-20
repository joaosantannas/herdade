package com.herdade.app.ui.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp

/** Ícones de traço fino (1,5 px em 24), sem preenchimento, como pede o design system. */
object Glyphs {
    private fun stroke(name: String, vararg paths: String): ImageVector {
        val b = ImageVector.Builder(name, 24.dp, 24.dp, 24f, 24f)
        paths.forEach { d ->
            b.addPath(
                pathData = PathParser().parsePathString(d).toNodes(),
                stroke = SolidColor(Color.White),
                strokeLineWidth = 1.5f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            )
        }
        return b.build()
    }

    val Back = stroke("back", "M15 5l-7 7 7 7")
    val Chevron = stroke("chevron", "M9 6l6 6-6 6")
    val Close = stroke("close", "M6 6l12 12M18 6L6 18")
    val Down = stroke("down", "M12 5v14M6 13l6 6 6-6")
    val Up = stroke("up", "M12 19V5M6 11l6-6 6 6")
    val Swap = stroke("swap", "M4 8h13l-3-3M20 16H7l3 3")
    val Bank = stroke("bank", "M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18")
    val Home = stroke("home", "M4 11l8-7 8 7v9H4z")
    val Statement = stroke("statement", "M5 4h14v16H5zM8 9h8M8 13h8M8 17h5")
    val Estate = stroke("estate", "M3 21V10l6-4 6 4v11M15 21V13h6v8M7 14h4M7 17h4")
    val Build = stroke("build", "M4 21V10l8-6 8 6v11M9 21v-6h6v6")
    val Bell = stroke("bell", "M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8", "M10 20a2 2 0 0 0 4 0")
    val Check = stroke("check", "M5 12.5l4.5 4.5L19 7.5")
    val Doc = stroke("doc", "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5")
    val Nfc = stroke("nfc", "M8 4h8a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z", "M19.5 9a5 5 0 0 1 0 6M21.5 7a8 8 0 0 1 0 10")
    val Fingerprint = stroke(
        "fingerprint",
        "M12 11v4", "M8.5 8.5A5 5 0 0 1 17 12v2", "M7 12a5 5 0 0 1 .5-2.2", "M7 15v-3",
        "M12 19a7 7 0 0 0 1.5-4", "M9.5 18.5A7 7 0 0 0 10 15v-3a2 2 0 0 1 4 0v1", "M5 9a8 8 0 0 1 14 1",
    )
    val Gavel = stroke("gavel", "M14 4l6 6M12 6l6 6M13 5l-6 6 4 4 6-6M9 13l-6 6M3 21h10")
}
