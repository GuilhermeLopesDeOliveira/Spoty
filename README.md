# Spoty — Plataforma de Busca por Vagas de Estacionamento

O **Spoty** é um projeto acadêmico que ajuda motoristas a encontrar estacionamentos com vagas livres e ajuda donos de estacionamento a aparecer para quem está procurando.

O motorista vê no mapa os estacionamentos próximos, quantas vagas cada um tem livres, o preço por hora e o horário, e abre a rota até lá. O dono cadastra o estacionamento e atualiza as vagas livres pelo painel, com botões de + e −.

O projeto está em estado de MVP (*Minimum Viable Product*, ou Produto Mínimo Viável).

## Funcionalidades

### Para o motorista
- **Busca por destino:** escolha para onde vai (busca de endereço, toque no mapa ou "Usar minha localização") e a distância máxima (100 m, 200 m, 500 m, 1 km ou um valor personalizado de 50 m a 3 km). Um círculo mostra a área da busca no mapa.
- **Três tipos de vaga**, com cor própria e filtros: **Particular** (amarelo), **Zona Azul** (azul) e **Gratuita** (verde).
- **Lista de resultados** ordenada pela distância até o destino, com endereço, preço, horário, vagas livres (quando houver) e a fonte do dado.
- **Mapa de vagas:** sem destino escolhido, o mapa mostra os estacionamentos do Spoty da área visível, com o número de vagas livres.
- **Detalhes do estacionamento:** endereço, vagas livres, preço por hora, horário e há quanto tempo a informação foi atualizada.
- **Como chegar:** abre a rota no aplicativo de mapas.
- **Busca por endereço** (Nominatim/OpenStreetMap) e **"Usar minha localização"** (GPS do navegador).
- **Depoimentos:** quem tem conta pode publicar, editar ou excluir o próprio depoimento.

### Para o dono de estacionamento
- **Virar dono** com CPF ou CNPJ (com validação dos dígitos verificadores).
- **Painel do dono:** cadastrar estacionamentos (o endereço vira um pino no mapa), atualizar vagas livres, tirar do mapa temporariamente e excluir.

### Conta
- Cadastro, login e saída. **Meu perfil** (nome, usuário e telefone) e **Login e segurança** (troca de senha e de e-mail, sempre pedindo a senha atual) ficam em páginas separadas. **Recuperação de senha por e-mail**: o link do e-mail abre a tela "Criar nova senha" (`html/nova-senha.html`).
- Formulário **Fale conosco** que grava as mensagens no banco.

### De onde vêm os dados da busca
| Tipo | Fonte | Vagas livres? |
|---|---|---|
| Particular | Estacionamentos cadastrados pelos donos no Spoty | Sim, informadas pelo dono |
| Particular | Estacionamentos pagos do OpenStreetMap | Não |
| Zona Azul | Tabela `locais_publicos` (conferidos pela equipe) e ruas marcadas como pagas no OpenStreetMap | Não |
| Gratuita | Tabela `locais_publicos` e estacionamentos/ruas marcados como gratuitos no OpenStreetMap | Não |

Não existe uma base aberta nacional com a localização das vagas de Zona Azul, e a cobertura do OpenStreetMap varia por bairro. Para melhorar os resultados de uma região, cadastre pontos na tabela `locais_publicos` pelo painel do Supabase (**Table Editor > locais_publicos > Insert row**), informando categoria (`zona_azul` ou `gratuita`), nome, latitude, longitude, preço (`preco_texto`) e regras (horários).

### Ainda não implementado
- Reservas de vagas.
- Pagamentos e assinaturas.
- Aplicativo mobile.
- Contagem automática de vagas (hoje o número é informado manualmente pelo dono).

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
├── html/                      Demais páginas (login, cadastro, painel do dono...)
├── css/style.css              Estilos de todo o site
├── scripts/
│   ├── comum.js               Funções usadas em todas as páginas (toast, transição, iniciais)
│   ├── supabaseClient.js      Conexão com o Supabase
│   ├── sessao.js              Cabeçalho: mostra "Entrar" ou o menu do usuário
│   ├── script.js              Página inicial: busca, GPS e mapa
│   ├── mapa-vagas.js          Busca por destino, raio, categorias e lista de resultados
│   ├── conta.js               Parte comum de "Meu perfil" e "Login e segurança"
│   ├── depoimentos.js         Carrossel e formulário de depoimentos
│   ├── cadastro.js / login.js / editar-informacoes.js / conectado.js
│   ├── virar-dono.js          Cadastro do dono (CPF/CNPJ)
│   ├── painel-dono.js         Gestão dos estacionamentos
│   └── fale-conosco.js        Formulário de contato
├── supabase/schema.sql        Tabelas, gatilhos e regras de acesso (RLS) do banco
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
  - **donos:** cada pessoa só pode cadastrar a si mesma como dona.
  - **estacionamentos:** todos veem os que estão ativos, mas só o dono cria, edita ou exclui os seus.
  - **feedbacks:** todos leem. Cada pessoa só mexe no próprio depoimento, e o nome exibido vem do perfil.
  - **contatos:** qualquer pessoa envia, mas ninguém lê pelo site (só pelo painel do Supabase).
- Os textos dos usuários são inseridos na página com `textContent`, nunca com `innerHTML`, para evitar injeção de código.
- O painel do dono mostra só os 4 últimos dígitos do CPF/CNPJ.

## Limitações conhecidas

- O número de vagas livres é informado pelo dono e não é medido automaticamente. Por isso cada pino mostra há quanto tempo foi atualizado.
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
