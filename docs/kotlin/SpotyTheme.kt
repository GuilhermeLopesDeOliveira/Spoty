// =============================================================
// SPOTY — Tema do app em Jetpack Compose (Material 3)
// -------------------------------------------------------------
// Os mesmos tokens do site (css/style.css e docs/design-system.md).
// Copie este arquivo para o pacote de tema do app, por exemplo
//   app/src/main/java/br/com/spoty/ui/theme/SpotyTheme.kt
// e ajuste o "package" abaixo.
//
// Fontes: coloque os arquivos de Sora e Inter em res/font/
// (sora_semibold.ttf, sora_bold.ttf, inter_regular.ttf,
// inter_medium.ttf, inter_semibold.ttf), baixados do Google Fonts.
// =============================================================

package br.com.spoty.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import br.com.spoty.R

// ---------- Cores ----------
object SpotyCores {
    // Marca
    val Azul600 = Color(0xFF1E6FEB)
    val Azul700 = Color(0xFF1556C2)
    val Azul50 = Color(0xFFEAF2FE)
    val Verde500 = Color(0xFF2BC77A)
    val Verde700 = Color(0xFF157A48) // verde para texto (contraste AA)
    val Verde50 = Color(0xFFE6F8EE)

    // Tinta e superfícies
    val Tinta900 = Color(0xFF0B1E33)
    val Tinta700 = Color(0xFF2A4057)
    val Tinta500 = Color(0xFF5B7189)
    val Tinta400 = Color(0xFF7C93AA)
    val Branco = Color(0xFFFFFFFF)
    val Nevoa = Color(0xFFF3F7FC)
    val Linha = Color(0xFFDCE6F0)
    val LinhaForte = Color(0xFFC3D2E1)

    // Estados
    val Erro = Color(0xFFC23B3B)
    val ErroClaro = Color(0xFFFCE8E8)
    val AlertaTexto = Color(0xFF7A5A00)
    val AlertaClaro = Color(0xFFFFF7E0)

    /** Gradiente da marca: logo e foto (iniciais) do usuário. */
    val GradienteMarca = Brush.linearGradient(listOf(Azul600, Verde500))

    /** Gradiente dos botões com texto branco (verde mais escuro para o texto ficar legível). */
    val GradienteBotao = Brush.linearGradient(listOf(Azul600, Color(0xFF17824C)))
}

// ---------- Categorias de vaga (mapa, filtros e lista) ----------
enum class CategoriaVaga(
    val nome: String,
    val letra: String,
    val cor: Color,
    val corClara: Color,
    val textoSobreCor: Color,
) {
    PARTICULAR("Particular", "P", Color(0xFFF2B705), Color(0xFFFFF4CC), SpotyCores.Tinta900),
    ZONA_AZUL("Zona Azul", "Z", Color(0xFF1E6FEB), Color(0xFFEAF2FE), SpotyCores.Branco),
    GRATUITA("Gratuita", "G", Color(0xFF17824C), Color(0xFFE6F8EE), SpotyCores.Branco),
}

// ---------- Espaços (grade de 4 dp) ----------
object SpotyEspacos {
    val e1 = 4.dp
    val e2 = 8.dp
    val e3 = 12.dp
    val e4 = 16.dp
    val e5 = 20.dp
    val e6 = 24.dp
    val e8 = 32.dp
    val e10 = 40.dp
    val e12 = 48.dp
    val e16 = 64.dp
    val margemTela = 20.dp
    val alvoMinimoToque = 48.dp
}

// ---------- Cantos ----------
val SpotyFormas = Shapes(
    extraSmall = RoundedCornerShape(8.dp),   // canto-sm
    small = RoundedCornerShape(12.dp),       // canto-md: campos, mapa
    medium = RoundedCornerShape(20.dp),      // canto-lg: cartões, painéis
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp),  // painel que sobe (bottom sheet)
)
val FormaPilula = RoundedCornerShape(percent = 50) // botões, filtros, abas

// ---------- Tipografia ----------
val Sora = FontFamily(
    Font(R.font.sora_semibold, FontWeight.SemiBold),
    Font(R.font.sora_bold, FontWeight.Bold),
)
val Inter = FontFamily(
    Font(R.font.inter_regular, FontWeight.Normal),
    Font(R.font.inter_medium, FontWeight.Medium),
    Font(R.font.inter_semibold, FontWeight.SemiBold),
)

private val titulo = TextStyle(fontFamily = Sora, fontWeight = FontWeight.Bold, letterSpacing = (-0.02).em)

val SpotyTipografia = Typography(
    displaySmall = titulo.copy(fontSize = 34.sp, lineHeight = 40.sp),   // titulo-xl (celular)
    headlineMedium = titulo.copy(fontSize = 28.sp, lineHeight = 34.sp), // titulo-lg
    headlineSmall = titulo.copy(fontSize = 24.sp, lineHeight = 30.sp),  // titulo-md
    titleLarge = titulo.copy(fontSize = 20.sp, lineHeight = 26.sp),     // titulo-sm
    titleMedium = TextStyle(fontFamily = Sora, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 22.sp),
    bodyLarge = TextStyle(fontFamily = Inter, fontWeight = FontWeight.Normal, fontSize = 16.sp, lineHeight = 25.sp),
    bodyMedium = TextStyle(fontFamily = Inter, fontWeight = FontWeight.Normal, fontSize = 14.sp, lineHeight = 21.sp),
    bodySmall = TextStyle(fontFamily = Inter, fontWeight = FontWeight.Normal, fontSize = 12.sp, lineHeight = 18.sp),
    labelLarge = TextStyle(fontFamily = Inter, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, lineHeight = 20.sp),
    labelMedium = TextStyle(fontFamily = Inter, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, lineHeight = 16.sp),
)

// ---------- Esquema de cores do Material 3 ----------
private val SpotyEsquemaClaro = lightColorScheme(
    primary = SpotyCores.Azul600,
    onPrimary = SpotyCores.Branco,
    primaryContainer = SpotyCores.Azul50,
    onPrimaryContainer = SpotyCores.Azul700,
    secondary = SpotyCores.Verde700,
    onSecondary = SpotyCores.Branco,
    secondaryContainer = SpotyCores.Verde50,
    onSecondaryContainer = SpotyCores.Verde700,
    tertiary = SpotyCores.Tinta900,           // chip/aba selecionados
    onTertiary = SpotyCores.Branco,
    background = SpotyCores.Nevoa,
    onBackground = SpotyCores.Tinta700,
    surface = SpotyCores.Branco,
    onSurface = SpotyCores.Tinta900,
    surfaceVariant = SpotyCores.Nevoa,
    onSurfaceVariant = SpotyCores.Tinta500,
    outline = SpotyCores.LinhaForte,
    outlineVariant = SpotyCores.Linha,
    error = SpotyCores.Erro,
    onError = SpotyCores.Branco,
    errorContainer = SpotyCores.ErroClaro,
    onErrorContainer = SpotyCores.Erro,
)

@Composable
fun SpotyTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SpotyEsquemaClaro,
        typography = SpotyTipografia,
        shapes = SpotyFormas,
        content = content,
    )
}
