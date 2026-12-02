<p align="center">
  <img src="imagens/logo.png" alt="Logo do Spoty" width="96">
</p>

<h1 align="center">Spoty</h1>

<p align="center">
  <b>Onde estacionar perto de onde você vai.</b><br>
  Estacionamentos particulares, Zona Azul e vagas gratuitas num só mapa.
</p>

<p align="center">
  <a href="https://guilhermelopesdeoliveira.github.io/Spoty/"><b>Abrir o site</b></a> ·
  <a href="#como-executar-localmente">Rodar localmente</a> ·
  <a href="Documentação/Relatório%20PE%20-%20Spoty.pdf">Relatório do projeto</a>
</p>

<p align="center">
  <img src="docs/capturas/inicio.png" alt="Tela inicial do Spoty: busca de destino, escolha da distância e mapa com as opções por perto" width="860">
</p>

---

## Sobre o projeto

Motoristas perdem tempo rodando atrás de vaga, e essa procura também aumenta o trânsito nas regiões centrais. O Spoty mostra, antes de sair de casa, onde estacionar perto do destino, quanto custa e quais são as regras de cada lugar.

O projeto foi feito no **Projeto de Extensão (Mobilidade)** do curso de **Análise e Desenvolvimento de Sistemas da USCS**, em 2026. O grupo começou o semestre com a identidade visual e um protótipo de telas. Ao longo do semestre, transformou esse protótipo em um site funcionando, com busca real, banco de dados e contas de usuário.

### Equipe

- Guilherme Bicalho de Aparecida
- Guilherme Lopes
- Gustavo Mendes Ribeiro dos Santos
- Henrique Teles
- Lucas Duarte Pires

## A jornada do motorista

1. **Escolhe o destino:** busca um endereço, toca no mapa ou usa a localização atual (GPS).
2. **Diz quanto aceita andar:** 100 m, 200 m, 500 m, 1 km ou uma distância personalizada, de 50 m a 3 km. Um círculo mostra essa área no mapa.
3. **Compara e vai:** as opções aparecem numa lista ordenada pela distância, com preço, horário e a fonte do dado. O botão **Como chegar** abre a rota no app de mapas.

<p align="center">
  <img src="docs/capturas/resultados.png" alt="Lista de resultados com filtros Particular, Zona Azul e Gratuita" width="860">
</p>

Cada tipo de vaga tem cor e filtro próprios:

| Tipo | Cor | O que é |
|---|---|---|
| **Particular** | Amarelo | Estacionamentos pagos, cobertos ou não |
| **Zona Azul** | Azul | Vagas na rua com tempo limitado, pagas pelo cartão digital da prefeitura |
| **Gratuita** | Verde | Lugares onde dá para parar sem pagar |

A busca funciona **sem conta**. Com conta, a pessoa pode publicar depoimentos e gerenciar o próprio perfil.

## Funcionalidades

- **Busca por destino:** endereço, toque no mapa ou GPS, com raio ajustável.
- **Mapa e lista** com as três categorias, filtros com contagem e ordenação por distância.
- **Como chegar:** abre a rota no app de mapas do celular ou do computador.
- **Conta de usuário:** cadastro, login, recuperação de senha por e-mail com tela própria para a senha nova.
- **Meu perfil:**
  - **Dados pessoais:** nome, usuário e telefone.
  - **Login e segurança:** troca de senha ou de e-mail, sempre pedindo a senha atual.
  - **Meus depoimentos:** editar ou excluir o que a pessoa publicou.
- **Depoimentos:** carrossel na página inicial que gira sozinho e para com o mouse em cima. Cada pessoa pode publicar vários, e um filtro no banco recusa ofensas, preconceito e links.
- **Fale conosco:** as mensagens ficam guardadas para a equipe responder.
- **Feito para celular:** todas as telas se adaptam a telas pequenas.

<p align="center">
  <img src="docs/capturas/celular.png" alt="Spoty no celular" height="420">
  &nbsp;&nbsp;
  <img src="docs/capturas/meus-depoimentos.png" alt="Meu perfil, aba Meus depoimentos" height="420">
</p>

## Como os dados de vagas se atualizam

O Spoty junta três fontes:

| Fonte | Como se atualiza |
|---|---|
| **OpenStreetMap** (Overpass API) | Mapa colaborativo mundial. Quando alguém cadastra ou corrige um estacionamento, a mudança aparece no Spoty. |
| **Cache por região** (tabela `cache_osm`) | A primeira busca numa área de cerca de 1 km consulta o OpenStreetMap e guarda o resultado. As próximas buscas na mesma área, de qualquer pessoa, saem na hora. Os dados se renovam a cada 7 dias. |
| **Locais conferidos pela equipe** (tabela `locais_publicos`) | A equipe cadastra Zona Azul e estacionamentos com preço, horário e data de conferência. Correções chegam pelo Fale conosco. |

Não existe base aberta nacional com a localização da Zona Azul, e a cobertura do OpenStreetMap varia por bairro. Para melhorar uma região, cadastre pontos em `locais_publicos` pelo painel do Supabase (**Table Editor > locais_publicos > Insert row**), com categoria (`particular`, `zona_azul` ou `gratuita`), nome, latitude, longitude, preço (`preco_texto`) e regras (horários).

> **Importante:** o Spoty ainda **não** sabe se uma vaga está livre neste minuto. Ele mostra onde estacionar, quanto custa e as regras de cada lugar.

## Arquitetura

```mermaid
flowchart LR
    GPS[GPS do aparelho] --> Site
    Nominatim[Nominatim<br/>endereço → coordenada] --> Site
    OSM[OpenStreetMap<br/>Overpass API] --> Site
    Site["Site Spoty<br/>HTML, CSS e JavaScript<br/>Mapa Leaflet · GitHub Pages"]
    Site <--> Auth[Supabase Auth<br/>cadastro e login]
    Site <--> DB[(PostgreSQL<br/>com RLS)]
    Site <--> Fn[Função vagas-osm<br/>cache por região]
    Fn <--> DB
```

- **Localização:** o destino vem do GPS do navegador, de um endereço (o Nominatim transforma em coordenada) ou de um toque no mapa. A distância de cada opção até o destino é calculada em metros com a fórmula de Haversine.
- **Busca rápida:** os locais conferidos pela equipe aparecem primeiro; os dados do OpenStreetMap chegam logo depois. Buscas seguidas são canceladas e agrupadas para não sobrecarregar os servidores.
- **Sem servidor próprio:** o site é estático e o Supabase cuida de autenticação, banco e da função de cache, tudo no plano gratuito.

## Tecnologias

| Tecnologia | Para quê |
|---|---|
| HTML5, CSS3 e JavaScript puro | Interface e lógica, sem framework e sem etapa de build |
| Leaflet + OpenStreetMap | Mapa interativo |
| Overpass API | Estacionamentos e vagas do OpenStreetMap |
| Nominatim | Transformar endereço em coordenada |
| Supabase Auth | Cadastro, login e recuperação de senha |
| Supabase (PostgreSQL) com RLS | Banco de dados e regras de acesso |
| Supabase Edge Functions (Deno) | Função `vagas-osm`, que guarda os dados do mapa por região |
| GitHub Pages | Publicação do site |

## Banco de dados

Todas as tabelas têm **RLS** (segurança por linha) ligado: a regra de acesso fica no próprio banco, então nem chamando a API direto dá para ler o que não é seu.

| Tabela | O que guarda | Quem acessa |
|---|---|---|
| `profiles` | Nome, usuário e telefone | Só o próprio usuário. Criado por um gatilho no cadastro |
| `locais_publicos` | Locais conferidos pela equipe | Todos leem; a equipe cadastra pelo painel |
| `cache_osm` | Dados do OpenStreetMap por região | Só a função `vagas-osm` |
| `feedbacks` | Depoimentos e notas | Todos leem; cada pessoa publica até 5 por dia e só edita ou exclui os seus |
| `termos_bloqueados` | Palavras que o filtro de depoimentos recusa | Só a equipe, pelo painel |
| `contatos` | Mensagens do Fale conosco | Qualquer pessoa envia; só a equipe lê, pelo painel |

O script completo está em [`supabase/schema.sql`](supabase/schema.sql).

## Segurança

- A senha nunca passa pelo código do site: quem cuida dela é o Supabase Auth.
- Trocar senha ou e-mail pede a senha atual. O link de recuperação leva a uma tela separada, que não mostra os dados do perfil.
- **Filtro de depoimentos:** um gatilho no banco (`moderar_depoimento`) confere cada depoimento novo ou editado. Ele recusa os termos da lista `termos_bloqueados`, também quando vêm escritos com números, letras repetidas ou separadas (como "m3rd4" ou "c a r a l h o"). Também recusa links e limita a 5 depoimentos por dia por pessoa. Como roda no banco, não dá para pular o filtro.
- Os textos dos usuários entram na página com `textContent`, nunca com `innerHTML`, para evitar injeção de código.
- A chave `anon` do Supabase fica no site porque quem protege os dados são as regras de RLS. A chave `service_role` **nunca** vai para o front-end.

## Design

O visual segue o guia em [`docs/design-system.md`](docs/design-system.md). Cores, fontes, espaços e cantos são **tokens** (variáveis) com os mesmos nomes no CSS e no tema do futuro app em Kotlin ([`docs/kotlin/SpotyTheme.kt`](docs/kotlin/SpotyTheme.kt)). Os textos seguem o contraste mínimo do padrão WCAG AA, e tudo funciona pelo teclado.

## Estrutura do projeto

```text
.
├── index.html                 Página inicial (busca, mapa, resultados e depoimentos)
├── html/                      Demais páginas (login, cadastro, meu perfil, nova senha...)
├── css/style.css              Estilos de todo o site
├── scripts/
│   ├── comum.js               Funções usadas em todas as páginas (aviso, transição, rodapé)
│   ├── supabaseClient.js      Conexão com o Supabase
│   ├── sessao.js              Cabeçalho: mostra "Entrar" ou a foto do usuário
│   ├── script.js              Página inicial: busca de endereço, GPS e mapa
│   ├── mapa-vagas.js          Destino, raio, categorias, lista de resultados e cache
│   ├── depoimentos.js         Carrossel e formulário de depoimentos
│   ├── conta.js               Meu perfil: topo e abas
│   ├── editar-informacoes.js  Meu perfil > Dados pessoais
│   ├── seguranca.js           Meu perfil > Login e segurança
│   ├── meus-depoimentos.js    Meu perfil > Meus depoimentos
│   ├── cadastro.js / login.js / nova-senha.js
│   └── fale-conosco.js        Formulário de contato
├── supabase/
│   ├── schema.sql             Tabelas, gatilhos e regras de acesso do banco
│   └── functions/vagas-osm/   Função que guarda os dados do OpenStreetMap
├── docs/
│   ├── design-system.md       Guia de design (site e app)
│   ├── kotlin/SpotyTheme.kt   O mesmo guia como tema do Jetpack Compose
│   └── capturas/              Imagens usadas neste README
├── Documentação/              Backlog e relatório do projeto (PDF)
├── Modelagem Visual/          Diagramas de casos de uso e de classes, wireframes
└── imagens/                   Logo
```

## Como executar localmente

### 1. Clonar o repositório

```bash
git clone https://github.com/GuilhermeLopesDeOliveira/Spoty.git
cd Spoty
```

### 2. Criar o banco no Supabase

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. Em **SQL Editor > New query**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**. Isso cria as tabelas, os gatilhos e as regras de acesso.
3. Em **Project Settings > API**, copie a **Project URL** e a chave **anon public** e coloque as duas em [`scripts/supabaseClient.js`](scripts/supabaseClient.js).
4. Em **Authentication > URL Configuration**, coloque o endereço onde o site vai rodar (por exemplo `http://127.0.0.1:5500` no Live Server) em **Site URL** e em **Redirect URLs**. Sem isso, o link de recuperação de senha não funciona.
5. Publique a função de cache: `supabase functions deploy vagas-osm --no-verify-jwt` (com a [Supabase CLI](https://supabase.com/docs/guides/cli)). Sem ela, a busca continua funcionando, só que sem o cache compartilhado.

> Se o seu projeto já tinha tabelas criadas à mão, o script não apaga nada: ele cria só o que falta e reaplica as regras de acesso.

### 3. Abrir o site

Abra a pasta no Visual Studio Code e use a extensão **Live Server** (botão "Go Live"). Não abra o `index.html` direto pelo `file://`, porque o login e o mapa podem não funcionar.

### Publicar de graça no GitHub Pages

1. No repositório, abra **Settings > Pages**.
2. Em **Source**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
3. Em alguns minutos o site fica em `https://<usuario>.github.io/Spoty/`.
4. Adicione esse endereço em **Authentication > URL Configuration** no Supabase.

## Limitações conhecidas

- O Spoty não sabe se as vagas estão ocupadas no momento.
- A cobertura do OpenStreetMap varia por bairro, e a Zona Azul depende dos locais conferidos pela equipe.
- O filtro de depoimentos usa uma lista de palavras: pega os casos comuns, mas não entende contexto. Quando uma ofensa passar, inclua o termo em `termos_bloqueados`.
- A busca de endereços usa o servidor público do Nominatim, que tem limite de uso.
- As mensagens do Fale conosco não geram aviso por e-mail: a equipe lê pelo painel do Supabase.
- Os termos de uso e a política de privacidade são textos de projeto acadêmico e precisam de revisão jurídica antes de qualquer uso real.

Problemas conhecidos, prioridades e decisões estão no [BackLog - Spoty.pdf](Documentação/BackLog%20-%20Spoty.pdf).

## Próximos passos

1. **Vaga livre agora:** motoristas avisam se o lugar está cheio; depois, dados de prefeituras e sensores.
2. **Mais locais conferidos**, principalmente de Zona Azul.
3. **Avaliação por estacionamento**, além dos depoimentos gerais.
4. **Aplicativo em Kotlin**, com a mesma identidade, a partir do guia de design.
5. Reserva e pagamento pelo app (PIX).

## Licença

Projeto sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).

---

<p align="center">Projeto acadêmico · Análise e Desenvolvimento de Sistemas · USCS · 2026</p>
