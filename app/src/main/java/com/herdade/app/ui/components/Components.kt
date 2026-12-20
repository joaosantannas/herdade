package com.herdade.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.herdade.app.ui.theme.H

val RadiusSm = RoundedCornerShape(2.dp)
val RadiusMd = RoundedCornerShape(6.dp)
val RadiusLg = RoundedCornerShape(14.dp)

@Composable
fun Overline(text: String, modifier: Modifier = Modifier, color: Color = H.Muted) =
    Text(text.uppercase(), style = H.Overline.copy(color = color), modifier = modifier)

@Composable
fun GoldHairline(modifier: Modifier = Modifier) =
    Box(modifier.fillMaxWidth().height(1.dp).background(H.HairlineGold))

@Composable
fun Seal(text: String, color: Color = H.Gold, background: Color = H.GoldSoft, outlined: Boolean = false) {
    Text(
        text.uppercase(),
        style = H.Overline.copy(color = color, fontSize = 10.sp, letterSpacing = 0.12.em),
        modifier = Modifier
            .clip(RadiusSm)
            .then(if (outlined) Modifier.border(1.dp, color, RadiusSm) else Modifier.background(background))
            .padding(horizontal = 8.dp, vertical = 3.dp),
    )
}

@Composable
fun ColorDot(color: Color, size: Dp = 8.dp) = Box(Modifier.size(size).clip(CircleShape).background(color))

@Composable
fun ColorBar(color: Color) = Box(Modifier.width(4.dp).height(32.dp).clip(RadiusSm).background(color))

/** Cartão com fio de 1px, nunca sombra. */
@Composable
fun Panel(modifier: Modifier = Modifier, borderColor: Color = H.Line, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier.fillMaxWidth().clip(RadiusMd).background(H.Raised).border(1.dp, borderColor, RadiusMd),
        content = content,
    )
}

@Composable
fun PanelRow(
    modifier: Modifier = Modifier,
    divider: Boolean = true,
    onClick: (() -> Unit)? = null,
    content: @Composable RowScope.() -> Unit,
) {
    Row(
        modifier
            .fillMaxWidth()
            .then(if (onClick != null) Modifier.clickable(role = Role.Button, onClick = onClick) else Modifier)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        content = content,
    )
    if (divider) HorizontalDivider(color = H.Line, thickness = 1.dp)
}

@Composable
fun TwoLine(title: String, subtitle: String?, modifier: Modifier = Modifier, titleColor: Color = H.Ink) {
    Column(modifier) {
        Text(title, style = H.Body.copy(color = titleColor))
        if (subtitle != null) Text(subtitle, style = H.Caption)
    }
}

@Composable
fun PrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.fillMaxWidth().height(52.dp),
        shape = RadiusMd,
        colors = ButtonDefaults.buttonColors(containerColor = H.Gold, contentColor = H.OnGold, disabledContainerColor = H.Line, disabledContentColor = H.Muted),
    ) { Text(text, style = H.Body.copy(fontWeight = FontWeight.SemiBold, color = Color.Unspecified)) }
}

@Composable
fun SecondaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, gold: Boolean = false) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.height(48.dp),
        shape = RadiusMd,
        border = BorderStroke(1.dp, if (gold && enabled) H.Gold else H.Line),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = if (gold) H.Gold else H.Ink, disabledContentColor = H.Muted),
        contentPadding = PaddingValues(horizontal = 16.dp),
    ) { Text(text, style = H.Body.copy(fontWeight = FontWeight.Medium, color = Color.Unspecified), textAlign = TextAlign.Center) }
}

@Composable
fun LinkButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    TextButton(onClick = onClick, modifier = modifier) { Text(text, style = H.Caption.copy(color = H.Gold)) }
}

/** Botão de escolha (chip quase reto). */
@Composable
fun ChoiceChip(text: String, selected: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier, sub: String? = null) {
    Column(
        modifier
            .clip(RadiusMd)
            .background(if (selected) H.GoldSoft else H.Raised)
            .border(1.dp, if (selected) H.Gold else H.Line, RadiusMd)
            .clickable(role = Role.RadioButton, onClick = onClick)
            .semantics { contentDescription = if (selected) "$text, selecionado" else text }
            .padding(horizontal = 12.dp, vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(text, style = H.Caption.copy(color = if (selected) H.Gold else H.Ink, fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium), textAlign = TextAlign.Center)
        if (sub != null) Text(sub, style = H.Caption.copy(fontSize = 12.sp), textAlign = TextAlign.Center)
    }
}

@Composable
fun ToggleRow(title: String, subtitle: String?, checked: Boolean, onChange: (Boolean) -> Unit, divider: Boolean = true) {
    PanelRow(divider = divider) {
        TwoLine(title, subtitle, Modifier.weight(1f))
        Switch(
            checked = checked, onCheckedChange = onChange,
            colors = SwitchDefaults.colors(checkedTrackColor = H.Gold, checkedThumbColor = H.OnGold, uncheckedTrackColor = H.Sunken, uncheckedThumbColor = H.Muted, uncheckedBorderColor = H.LineStrong),
        )
    }
}

@Composable
fun TopBar(title: String, onBack: (() -> Unit)?, trailing: @Composable RowScope.() -> Unit = {}) {
    Row(
        Modifier.fillMaxWidth().padding(top = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (onBack != null) {
            IconButton(
                onClick = onBack,
                modifier = Modifier.size(44.dp).border(1.dp, H.Line, RadiusMd),
            ) { Icon(Glyphs.Back, contentDescription = "Voltar", tint = H.Ink) }
        }
        Overline(title, Modifier.weight(1f))
        trailing()
    }
}

/** Ação do painel: ícone dourado e rótulo. */
@Composable
fun QuickAction(label: String, icon: ImageVector, onClick: () -> Unit, modifier: Modifier = Modifier, badge: Int = 0) {
    Column(
        modifier
            .clip(RadiusMd)
            .background(H.Raised)
            .border(1.dp, H.Line, RadiusMd)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box {
            Icon(icon, contentDescription = null, tint = H.Gold, modifier = Modifier.size(22.dp))
            if (badge > 0) Box(Modifier.align(Alignment.TopEnd).size(7.dp).clip(CircleShape).background(H.Gold))
        }
        Text(if (badge > 0) "$label ($badge)" else label, style = H.Caption.copy(color = H.Ink, fontSize = 12.sp, fontWeight = FontWeight.Medium))
    }
}

@Composable
fun MoneyField(label: String, value: Long, onChange: (Long) -> Unit, modifier: Modifier = Modifier) {
    OutlinedTextField(
        value = if (value == 0L) "" else value.toString(),
        onValueChange = { t -> onChange(t.filter(Char::isDigit).take(10).toLongOrNull() ?: 0L) },
        label = { Text(label) },
        prefix = { Text("$ ") },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        modifier = modifier.fillMaxWidth(),
        shape = RadiusSm,
        colors = fieldColors(),
    )
}

@Composable
fun TextInput(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier) {
    OutlinedTextField(
        value = value, onValueChange = onChange, label = { Text(label) }, singleLine = true,
        modifier = modifier.fillMaxWidth(), shape = RadiusSm, colors = fieldColors(),
    )
}

@Composable
fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = H.Gold, unfocusedBorderColor = H.Line, focusedLabelColor = H.Gold, unfocusedLabelColor = H.Muted,
    cursorColor = H.Gold, focusedTextColor = H.Ink, unfocusedTextColor = H.Ink,
    focusedContainerColor = H.Raised, unfocusedContainerColor = H.Raised,
)

@Composable
fun KeyValue(key: String, value: String, strong: Boolean = false) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(key, style = H.Caption)
        Text(value, style = H.Caption.copy(color = H.Ink, fontWeight = if (strong) FontWeight.SemiBold else FontWeight.Normal))
    }
}

@Composable
fun VSpace(h: Dp) = Spacer(Modifier.height(h))

@Composable
fun EmptyNote(text: String) = Text(text, style = H.Caption, modifier = Modifier.padding(vertical = 12.dp))
