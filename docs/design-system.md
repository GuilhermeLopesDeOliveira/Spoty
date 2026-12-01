# Spoty: guia de design

Este guia vale para o **site** (`css/style.css`) e para o **app em Kotlin** (Jetpack Compose).
Os nomes dos tokens são os mesmos nos dois lugares. Assim, uma mudança de cor ou de espaço
feita aqui é aplicada igual no site e no app.

O arquivo [`kotlin/SpotyTheme.kt`](kotlin/SpotyTheme.kt) já traz esses tokens em formato de tema do Compose.

---

## 1. Identidade (não mudar)

| Elemento | Regra |
|---|---|
| Logo | Ícone `imagens/logo.png` + a palavra "Spoty" na fonte Sora 700, com o gradiente da marca. Em fundo escuro, a palavra fica branca. |
| Gradiente da marca | `#1E6FEB → #2BC77A` a 120°. Usado na logo e na foto (iniciais) do usuário. |
| Gradiente dos botões | `#1E6FEB → #17824C` a 120°. Mesmo azul, verde mais escuro: o texto branco fica legível de ponta a ponta (o verde original deixa o texto com contraste 2,2:1). |
| Fontes | **Sora** (títulos) e **Inter** (texto). |
| Formato dos botões | Cantos totalmente arredondados (pílula). |

## 2. Cores

### Marca
| Token | Hex | Uso |
|---|---|---|
| `azul-600` | `#1E6FEB` | Início do gradiente, links, foco |
| `azul-700` | `#1556C2` | Links no texto (mais contraste) |
| `azul-50` | `#EAF2FE` | Fundo claro azul |
| `verde-500` | `#2BC77A` | Fim do gradiente, indicador "ao vivo" |
| `verde-700` | `#157A48` | Texto verde (contraste AA: 5,4:1 no branco) |
| `verde-50` | `#E6F8EE` | Fundo claro verde |

### Tinta e superfícies
| Token | Hex | Uso |
|---|---|---|
| `tinta-900` | `#0B1E33` | Títulos, botão selecionado, rodapé |
| `tinta-700` | `#2A4057` | Texto principal |
| `tinta-500` | `#5B7189` | Texto de apoio |
| `tinta-400` | `#7C93AA` | Só placeholders e ícones (não usar em texto informativo: 3,2:1) |
| `branco` | `#FFFFFF` | Cartões |
| `nevoa` | `#F3F7FC` | Fundo da página |
| `linha` | `#DCE6F0` | Bordas suaves |
| `linha-forte` | `#C3D2E1` | Bordas de campos e chips |

### Categorias de vaga (as mesmas no mapa, na lista e no app)
| Categoria | Cor | Fundo claro | Texto sobre a cor | Letra no pino |
|---|---|---|---|---|
| Particular | `#F2B705` | `#FFF4CC` | `tinta-900` | P |
| Zona Azul | `#1E6FEB` | `#EAF2FE` | branco | Z |
| Gratuita | `#17824C` | `#E6F8EE` | branco | G |

A cor **nunca** aparece sozinha: o pino e o filtro sempre mostram a letra (P, Z ou G) e o nome.
Assim quem não distingue cores também entende.

### Estados
| Token | Hex |
|---|---|
| `erro` | `#C23B3B` |
| `erro-claro` | `#FCE8E8` |
| `alerta-texto` | `#7A5A00` |
| `alerta-claro` | `#FFF7E0` |

## 3. Tipografia

| Token | Tamanho | Fonte / peso | Uso |
|---|---|---|---|
| `titulo-xl` | 34–52 px (responsivo) | Sora 700 | Título da tela inicial |
| `titulo-lg` | 36 px (28 no celular) | Sora 700 | Título de seção |
| `titulo-md` | 28 px (24 no celular) | Sora 700 | Título de cartão grande |
| `titulo-sm` | 20 px | Sora 700 | Título de item |
| `texto-lg` | 18 px | Inter 400 | Texto de abertura |
| `texto-md` | 16 px | Inter 400 | Texto padrão (nunca menor que isto em campos) |
| `texto-sm` | 14 px | Inter 500/600 | Botões, chips, rótulos |
| `texto-xs` | 12 px | Inter 400/600 | Fontes de dados, avisos |

Regras:
- Títulos com espaçamento entre letras de −2%. Texto com altura de linha de 1,55.
- Linhas de texto corrido com **no máximo cerca de 70 caracteres**.
- Os textos usam letra maiúscula só no início da frase, nunca em palavras inteiras.

## 4. Espaços (grade de 4 px)

`e1` 4 · `e2` 8 · `e3` 12 · `e4` 16 · `e5` 20 · `e6` 24 · `e8` 32 · `e10` 40 · `e12` 48 · `e16` 64 · `e24` 96

Margem lateral das telas: 20 px no celular, até 48 px no computador.

## 5. Cantos e sombras

| Token | Valor | Uso |
|---|---|---|
| `canto-sm` | 8 px | Chips pequenos, botão "Mostrar" |
| `canto-md` | 12 px | Campos, mapa, perguntas da ajuda |
| `canto-lg` | 20 px | Cartões e painéis |
| `canto-pilula` | 999 px | Botões, filtros, abas |

| Token | Uso |
|---|---|
| `sombra-1` | Elementos sobre o mapa (barra do destino, zoom) |
| `sombra-2` | Painel de busca, mapa, formulários |
| `sombra-botao` | Botão principal |

## 6. Componentes

Cada componente do site tem um nome que deve ser usado também no app:

| Componente | No site (classe) | No app (sugestão em Compose) |
|---|---|---|
| Botão principal | `.btn-principal` | `Button` com fundo `GradienteBotao` |
| Botão secundário | `.btn-secundario` | `OutlinedButton` |
| Botão de texto | `.btn-texto` | `TextButton` |
| Campo de texto | `.form-group input` | `OutlinedTextField` (canto 12) |
| Painel de busca | `.painel-busca` | `BottomSheetScaffold` sobre o mapa |
| Escolha de distância | `.raio-escolha` | `FilterChip` em linha + "Personalizar" com `Slider` |
| Barra do destino | `.destino-barra` | `Card` fixo no topo do mapa |
| Pino de vaga | `.pino-vaga` | `Marker` com ícone colorido + letra |
| Filtros de categoria | `.filtro` | `FilterChip` com contador |
| Cartão de resultado | `.resultado` | `ListItem` / `Card` com ícone colorido |
| Abas do perfil | `.conta-abas` | `TabRow` (Dados pessoais / Login e segurança) |
| Aviso rápido | `#toast` | `Snackbar` |

### Tela principal (site e app)
```
CELULAR / APP                       COMPUTADOR
┌───────────────────────┐           ┌──────────────┬──────────────────────────┐
│ Spoty      [foto]     │           │ Título       │                          │
├───────────────────────┤           │ Texto        │         MAPA             │
│ ┌ Destino ──────── ✕┐ │           │ ┌──────────┐ │  ┌ Destino ─────────── ✕┐│
│ └───────────────────┘ │           │ │ Busca    │ │  └──────────────────────┘│
│                       │           │ │ ◎ local. │ │     P   Z                │
│        MAPA           │           │ │ Andar até│ │        ●   G             │
│     P    ●   Z        │           │ └──────────┘ │                          │
│          G            │           ├──────────────┴──────────────────────────┤
├───────────────────────┤           │ Filtros: Todas · P · Z · G              │
│ Para onde você vai?   │ ← painel  │ [cartão] [cartão] [cartão]              │
│ [ busca ]  [Buscar]   │   que     └─────────────────────────────────────────┘
│ Andar até: 100 200 …  │   sobe
│ Resultados…           │
└───────────────────────┘
```
No app, o painel de busca vira um painel que sobe sobre o mapa (bottom sheet), e os resultados ficam dentro dele.

## 7. Movimento

- Só **um** movimento automático: o alvo do destino pulsando no mapa.
- Transições respondem a ações da pessoa: trocar de aba, abrir pergunta, aviso rápido.
- Respeitar a opção "reduzir movimento" do sistema (site: `prefers-reduced-motion`; Android: `ANIMATOR_DURATION_SCALE`).

## 8. Acessibilidade

- Contraste mínimo AA (4,5:1) em todo texto. Conferido: `tinta-700`/`nevoa` 9,9:1 · `tinta-500`/`nevoa` 4,7:1 · `azul-700`/branco 6,7:1 · `verde-700`/branco 5,4:1 · letra do pino P 9,3:1 · Z 4,6:1 · G 4,9:1.
- Texto verde usa `verde-700`, nunca `verde-500`.
- Alvo de toque mínimo de **44 × 44 px** (48 dp no Android).
- Foco visível em todos os controles (contorno azul de 3 px).
- Campos sempre com rótulo visível; o placeholder é só um exemplo.

## 9. Escrita

- Frases curtas, voz ativa, letra maiúscula só no início.
- Botões dizem o que acontece: "Buscar", "Salvar alterações", "Publicar depoimento".
- Mensagens de erro dizem o que houve e como resolver, sem pedir desculpas.
- Sem prometer o que o Spoty ainda não faz (vagas livres em tempo real, reserva, pagamento).
