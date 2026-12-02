# Spoty — Plataforma de Busca por Vagas de Estacionamento

O **Spoty** é um projeto acadêmico que ajuda motoristas a encontrar onde estacionar perto de onde vão: estacionamentos particulares, Zona Azul e vagas gratuitas.

A pessoa escolhe o destino e a distância que aceita andar, vê as opções no mapa e numa lista ordenada pela distância, e abre a rota até lá.

O projeto está em estado de MVP (*Minimum Viable Product*, ou Produto Mínimo Viável).

## Funcionalidades

- **Busca por destino:** escolha para onde vai (busca de endereço, toque no mapa ou "Usar minha localização") e a distância máxima (100 m, 200 m, 500 m, 1 km ou personalizada, de 50 m a 3 km). Um círculo mostra a área no mapa.
- **Três tipos de vaga**, com cor e filtro próprios: **Particular** (amarelo), **Zona Azul** (azul) e **Gratuita** (verde).
- **Lista de resultados** ordenada pela distância até o destino, com endereço, preço, horário e fonte do dado, e o botão **Como chegar**.
- **Busca rápida:** os dados do OpenStreetMap ficam guardados no banco por região. A primeira busca numa região leva alguns segundos; as próximas saem na hora, para qualquer pessoa.
- **Conta:** cadastro, login, recuperação de senha por e-mail e **Meu perfil** (abre ao tocar na foto), com as abas **Dados pessoais** e **Login e segurança** (troca de senha e e-mail sempre pedindo a senha atual). A busca funciona sem conta.
- **Depoimentos** (cada pessoa pode publicar vários, com filtro contra ofensas e links) e **Fale conosco**.
- **Meus depoimentos**, em Meu perfil: editar ou excluir o que você publicou.

### De onde vêm os dados
| Fonte | O que traz |
|---|---|
| OpenStreetMap (Overpass API) | Estacionamentos e vagas na rua marcados como pagos, gratuitos ou rotativos |
| Tabela `locais_publicos` | Locais conferidos pela equipe (particular, Zona Azul ou gratuita) |

Não existe base aberta nacional com a localização da Zona Azul, e a cobertura do OpenStreetMap varia por bairro. Para melhorar uma região, cadastre pontos em `locais_publicos` pelo painel do Supabase (**Table Editor > locais_publicos > Insert row**) com categoria (`particular`, `zona_azul` ou `gratuita`), nome, latitude, longitude, preço (`preco_texto`) e regras (horários).

O Spoty **não** mostra se as vagas estão ocupadas no momento.

### Ainda não implementado
- Ocupação das vagas em tempo real.
- Reserva e pagamento pelo app.
- Aplicativo mobile.

## Design

O visual segue o guia em [`docs/design-system.md`](docs/design-system.md). As cores, fontes, espaços e cantos são **tokens** (variáveis) com os mesmos nomes no CSS e no tema do app em Kotlin ([`docs/kotlin/SpotyTheme.kt`](docs/kotlin/SpotyTheme.kt)). Para mudar o visual, mude o token. O rodapé é montado em um lugar só (`scripts/comum.js`) e vale para todas as páginas.

## Tecnologias utilizadas

| Tecnologia | Finalidade |
|---|---|
| HTML5, CSS3 e JavaScript puro | Interface e lógica do front-end (sem framework e sem etapa de build) |
| Leaflet + OpenStreetMap | Mapa interativo |
| Nominatim | Transformar endereço em coordenadas |
| Supabase Auth | Cadastro, login e recuperação de senha |
| Supabase (PostgreSQL) com RLS | Banco de dados e regras de acesso |

## Estrutura do projeto

```text
.
├── index.html                 Página inicial (busca + mapa + depoimentos)
├── html/                      Demais páginas (login, cadastro, meu perfil...)
├── css/style.css              Estilos de todo o site
├── scripts/
│   ├── comum.js               Funções usadas em todas as páginas (toast, transição, iniciais)
│   ├── supabaseClient.js      Conexão com o Supabase
│   ├── sessao.js              Cabeçalho: mostra "Entrar" ou o menu do usuário
│   ├── script.js              Página inicial: busca, GPS e mapa
│   ├── mapa-vagas.js          Busca por destino, raio, categorias e lista de resultados
│   ├── conta.js               Meu perfil: topo e abas
│   ├── depoimentos.js         Carrossel e formulário de depoimentos
│   ├── cadastro.js / login.js / nova-senha.js
│   ├── editar-informacoes.js  Meu perfil > Dados pessoais
│   ├── seguranca.js           Meu perfil > Login e segurança
│   ├── meus-depoimentos.js    Meu perfil > Meus depoimentos (editar e excluir)
│   └── fale-conosco.js        Formulário de contato
├── docs/design-system.md      Guia de design: cores, fontes, espaços e componentes (site e app)
├── docs/kotlin/SpotyTheme.kt  O mesmo guia em forma de tema do Jetpack Compose
├── supabase/schema.sql        Tabelas, gatilhos e regras de acesso (RLS) do banco
├── supabase/functions/vagas-osm/  Função que guarda os dados do OpenStreetMap (cache)
├── Documentação/              Backlog e relatório do projeto (PDF)
├── Modelagem Visual/          Diagramas de casos de uso e de classes, wireframes
└── imagens/
```

## Como executar localmente

### 1. Clonar o repositório

```bash
git clone https://github.com/GuilhermeLopesDeOliveira/Spoty.git
cd Spoty
```

### 2. Criar o banco no Supabase

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. No painel do projeto, abra **SQL Editor > New query**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**. Isso cria as tabelas, os gatilhos e as regras de acesso.
3. Em **Project Settings > API**, copie a **Project URL** e a chave **anon public** e coloque as duas em [`scripts/supabaseClient.js`](scripts/supabaseClient.js).
4. Em **Authentication > URL Configuration**, coloque o endereço onde o site vai rodar (por exemplo `http://127.0.0.1:5500` no Live Server) em **Site URL** e em **Redirect URLs**. Sem isso, o link de recuperação de senha não funciona.

> A chave **anon** pode ficar no código porque quem protege os dados são as regras de RLS do `schema.sql`. **Nunca** coloque a chave `service_role` no front-end.
>
> Se o seu projeto Supabase já tinha as tabelas criadas à mão, o script não apaga nada: ele só cria o que falta e reaplica as regras de acesso. Confira se as colunas existentes batem com as do arquivo.

### 3. Abrir o site

Abra a pasta no Visual Studio Code e use a extensão **Live Server** (botão "Go Live"). Não abra o `index.html` direto pelo `file://`, porque o login e o mapa podem não funcionar.

## Publicar de graça (GitHub Pages)

1. No repositório do GitHub, abra **Settings > Pages**.
2. Em **Source**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
3. Depois de alguns minutos, o site fica disponível em `https://<usuario>.github.io/Spoty/`.
4. Adicione esse endereço em **Authentication > URL Configuration** no Supabase (passo 2.4).

## Segurança

- Cada tabela tem RLS ligado. Em resumo:
  - **profiles:** cada pessoa só lê e edita o próprio perfil. O perfil é criado por um gatilho no cadastro.
  - **locais_publicos:** todos leem; só a equipe cadastra, pelo painel do Supabase.
  - **cache_osm:** só a função `vagas-osm` lê e grava.
  - **feedbacks:** todos leem. Cada pessoa publica quantos quiser (até 5 por dia) e só edita ou exclui os próprios. O nome exibido vem do perfil.
  - **termos_bloqueados:** lista usada pelo filtro de depoimentos. O site não lê esta tabela; a equipe inclui ou tira termos pelo painel do Supabase (Table Editor).
- **Filtro de depoimentos:** um gatilho no banco (`moderar_depoimento`) confere cada depoimento novo ou editado. Ele recusa termos da lista `termos_bloqueados` (também escritos com números, letras repetidas ou separadas, como "m3rd4" ou "c a r a l h o"), recusa links e limita a 5 depoimentos por dia por pessoa. Como roda no banco, não dá para pular o filtro chamando a API direto.
  - **contatos:** qualquer pessoa envia, mas ninguém lê pelo site (só pelo painel do Supabase).
- Os textos dos usuários são inseridos na página com `textContent`, nunca com `innerHTML`, para evitar injeção de código.

## Limitações conhecidas

- O Spoty não sabe se as vagas estão ocupadas no momento; mostra onde estacionar, com preço e horário quando disponíveis.
- O filtro de depoimentos trabalha com uma lista de palavras: pega os casos comuns, mas não entende contexto. Ofensas escritas de outro jeito podem passar; quando isso acontecer, inclua o termo em `termos_bloqueados`.
- Os termos de uso e a política de privacidade são textos de projeto acadêmico e precisam de revisão jurídica antes de qualquer uso real.
- A busca de endereços usa o servidor público do Nominatim, que tem limite de uso. Para muitos acessos seria preciso um serviço próprio ou pago.

Problemas conhecidos, prioridades e decisões estão no [BackLog - Spoty.pdf](Documentação/BackLog%20-%20Spoty.pdf).

## Próximos passos

1. Reserva de vaga com tempo de expiração.
2. Pagamento pelo app (PIX).
3. Avaliação por estacionamento, além dos depoimentos gerais.
4. Contagem automática de vagas (por exemplo, integração com a cancela do estacionamento).
5. Aplicativo mobile.

## Licença

Projeto sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).

---

Desenvolvido como projeto acadêmico pela equipe do Spoty.
