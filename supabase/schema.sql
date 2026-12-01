-- ==========================================================
-- SPOTY - Esquema do banco (Supabase / PostgreSQL)
-- ==========================================================
-- Como usar:
--   1. Abra o seu projeto no Supabase.
--   2. Vá em "SQL Editor" > "New query".
--   3. Cole este arquivo inteiro e clique em "Run".
--
-- O arquivo pode ser rodado mais de uma vez sem quebrar nada
-- (usa "if not exists" e recria as regras de acesso).
--
-- SEGURANÇA: a chave "anon" do Supabase fica pública no front-end
-- (isso é normal). Quem protege os dados são as regras de RLS
-- (Row Level Security) definidas aqui embaixo. Sem elas, qualquer
-- pessoa conseguiria ler e alterar as tabelas.
-- ==========================================================


-- ----------------------------------------------------------
-- 1. PERFIS (dados extras de cada usuário)
-- ----------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nome        text not null,
  usuario     text unique,
  telefone    text,
  created_at  timestamptz not null default now()
);

-- "Ana" e "ana" contam como o mesmo nome de usuário
create unique index if not exists profiles_usuario_sem_maiusculas
  on public.profiles (lower(usuario));

alter table public.profiles enable row level security;

drop policy if exists "perfil: ler o próprio" on public.profiles;
create policy "perfil: ler o próprio" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "perfil: editar o próprio" on public.profiles;
create policy "perfil: editar o próprio" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- O perfil é criado AUTOMATICAMENTE quando alguém se cadastra.
-- O cadastro.js manda nome, usuário e telefone junto com o signUp
-- (em options.data) e este gatilho copia para a tabela profiles.
-- Assim funciona mesmo quando o Supabase exige confirmação de e-mail
-- (nesse caso ainda não existe sessão e o navegador não poderia gravar).
create or replace function public.criar_perfil_do_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nome, usuario, telefone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nome', ''), split_part(new.email, '@', 1)),
    -- Se o cadastro não trouxe nome de usuário, gera um a partir do e-mail
    coalesce(
      nullif(new.raw_user_meta_data ->> 'usuario', ''),
      split_part(new.email, '@', 1) || '_' || left(new.id::text, 4)
    ),
    nullif(new.raw_user_meta_data ->> 'telefone', '')
  );
  return new;
end;
$$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_do_novo_usuario();

-- Permite checar, ANTES do cadastro, se um nome de usuário já existe,
-- sem expor a tabela profiles para quem não está logado.
create or replace function public.usuario_disponivel(nome_usuario text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not exists (
    select 1 from public.profiles where lower(usuario) = lower(trim(nome_usuario))
  );
$$;

grant execute on function public.usuario_disponivel(text) to anon, authenticated;


-- ----------------------------------------------------------
-- 2. DONOS (NÃO USADO MAIS: o Spoty deixou de ter área para donos)
-- ----------------------------------------------------------
-- Mantida só para não apagar dados antigos. O site não lê nem grava aqui.
-- Só é dono quem tem uma linha aqui. O id é o mesmo do usuário.
create table if not exists public.donos (
  id              uuid primary key references public.profiles (id) on delete cascade,
  tipo_documento  text not null check (tipo_documento in ('cpf', 'cnpj')),
  documento       text not null unique check (documento ~ '^[0-9]{11}$|^[0-9]{14}$'),
  nome_fantasia   text not null,
  criado_em       timestamptz not null default now()
);

alter table public.donos enable row level security;

drop policy if exists "dono: ler o próprio" on public.donos;
create policy "dono: ler o próprio" on public.donos
  for select using (auth.uid() = id);

-- Cada pessoa só pode se cadastrar como dona usando o PRÓPRIO id
drop policy if exists "dono: virar dono" on public.donos;
create policy "dono: virar dono" on public.donos
  for insert with check (auth.uid() = id);

drop policy if exists "dono: editar o próprio" on public.donos;
create policy "dono: editar o próprio" on public.donos
  for update using (auth.uid() = id) with check (auth.uid() = id);


-- ----------------------------------------------------------
-- 3. ESTACIONAMENTOS (NÃO USADO MAIS: eram cadastrados pelos donos)
-- ----------------------------------------------------------
-- Mantida só para não apagar dados antigos. Para cadastrar um
-- estacionamento, use a tabela locais_publicos (categoria 'particular').
create table if not exists public.estacionamentos (
  id             bigint generated always as identity primary key,
  dono_id        uuid not null references public.donos (id) on delete cascade,
  nome           text not null check (char_length(nome) between 2 and 80),
  endereco       text not null check (char_length(endereco) between 5 and 200),
  lat            double precision not null check (lat between -34 and 5.5),
  lng            double precision not null check (lng between -74.5 and -32),
  total_vagas    integer not null check (total_vagas between 1 and 5000),
  vagas_livres   integer not null default 0,
  preco_hora     numeric(8, 2) check (preco_hora >= 0),
  horario        text check (char_length(horario) <= 80),
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  constraint vagas_livres_validas check (vagas_livres between 0 and total_vagas)
);

create index if not exists estacionamentos_localizacao
  on public.estacionamentos (lat, lng);

alter table public.estacionamentos enable row level security;

-- Qualquer pessoa (mesmo sem login) vê os estacionamentos ativos no mapa.
-- O dono também vê os próprios, mesmo os desativados.
drop policy if exists "estacionamento: ver" on public.estacionamentos;
create policy "estacionamento: ver" on public.estacionamentos
  for select using (ativo or auth.uid() = dono_id);

drop policy if exists "estacionamento: dono cria" on public.estacionamentos;
create policy "estacionamento: dono cria" on public.estacionamentos
  for insert with check (auth.uid() = dono_id);

drop policy if exists "estacionamento: dono edita" on public.estacionamentos;
create policy "estacionamento: dono edita" on public.estacionamentos
  for update using (auth.uid() = dono_id) with check (auth.uid() = dono_id);

drop policy if exists "estacionamento: dono exclui" on public.estacionamentos;
create policy "estacionamento: dono exclui" on public.estacionamentos
  for delete using (auth.uid() = dono_id);

-- Guarda automaticamente a hora da última atualização
-- (o mapa mostra "atualizado há X min" para o motorista).
create or replace function public.marcar_atualizacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

drop trigger if exists estacionamento_atualizado on public.estacionamentos;
create trigger estacionamento_atualizado
  before update on public.estacionamentos
  for each row execute function public.marcar_atualizacao();


-- ----------------------------------------------------------
-- 4. DEPOIMENTOS (carrossel da página inicial)
-- ----------------------------------------------------------
create table if not exists public.feedbacks (
  id          bigint generated always as identity primary key,
  user_id     uuid not null unique references auth.users (id) on delete cascade,
  nome        text not null default '',
  cidade      text check (char_length(cidade) <= 60),
  nota        integer not null check (nota between 1 and 5),
  mensagem    text not null check (char_length(mensagem) between 10 and 280),
  created_at  timestamptz not null default now()
);

alter table public.feedbacks enable row level security;

drop policy if exists "depoimento: todos leem" on public.feedbacks;
create policy "depoimento: todos leem" on public.feedbacks
  for select using (true);

drop policy if exists "depoimento: publicar o próprio" on public.feedbacks;
create policy "depoimento: publicar o próprio" on public.feedbacks
  for insert with check (auth.uid() = user_id);

drop policy if exists "depoimento: editar o próprio" on public.feedbacks;
create policy "depoimento: editar o próprio" on public.feedbacks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "depoimento: excluir o próprio" on public.feedbacks;
create policy "depoimento: excluir o próprio" on public.feedbacks
  for delete using (auth.uid() = user_id);

-- O nome exibido vem SEMPRE do perfil (o navegador não consegue
-- publicar um depoimento com o nome de outra pessoa).
create or replace function public.preencher_nome_depoimento()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select p.nome into new.nome from public.profiles p where p.id = new.user_id;
  new.nome = coalesce(new.nome, 'Usuário Spoty');
  return new;
end;
$$;

drop trigger if exists depoimento_nome on public.feedbacks;
create trigger depoimento_nome
  before insert or update on public.feedbacks
  for each row execute function public.preencher_nome_depoimento();


-- ----------------------------------------------------------
-- 5. CONTATOS (formulário "Fale conosco")
-- ----------------------------------------------------------
-- Qualquer pessoa pode ENVIAR uma mensagem, mas ninguém pelo site
-- consegue LER as mensagens: elas só aparecem no painel do Supabase.
create table if not exists public.contatos (
  id          bigint generated always as identity primary key,
  nome        text not null check (char_length(nome) between 2 and 100),
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  mensagem    text not null check (char_length(mensagem) between 5 and 2000),
  created_at  timestamptz not null default now()
);

alter table public.contatos enable row level security;

drop policy if exists "contato: qualquer um envia" on public.contatos;
create policy "contato: qualquer um envia" on public.contatos
  for insert with check (true);


-- Funções de gatilho não devem ser chamadas pela API, só pelo próprio banco
revoke execute on function public.criar_perfil_do_novo_usuario() from public, anon, authenticated;
revoke execute on function public.preencher_nome_depoimento() from public, anon, authenticated;
revoke execute on function public.marcar_atualizacao() from public, anon, authenticated;


-- ----------------------------------------------------------
-- 6. CORREÇÃO: usuários antigos sem perfil
-- ----------------------------------------------------------
-- Antes deste script, o perfil era gravado pelo navegador e podia
-- falhar (ex.: com confirmação de e-mail ligada). Cria o perfil que
-- faltar, usando os dados do cadastro ou o começo do e-mail.
insert into public.profiles (id, nome, usuario, telefone)
select
  u.id,
  coalesce(nullif(u.raw_user_meta_data ->> 'nome', ''), split_part(u.email, '@', 1)),
  split_part(u.email, '@', 1) || '_' || left(u.id::text, 4),
  nullif(u.raw_user_meta_data ->> 'telefone', '')
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);


-- ----------------------------------------------------------
-- 7. LOCAIS CONFERIDOS PELA EQUIPE (particular, Zona Azul, gratuita)
-- ----------------------------------------------------------
-- Não existe uma base aberta nacional com a localização da Zona Azul.
-- Esta tabela guarda os pontos conferidos pela equipe do Spoty
-- (cadastrados pelo painel do Supabase). O site só LÊ esta tabela.
-- Eles aparecem na busca por destino junto com os estacionamentos
-- particulares e com os dados do OpenStreetMap.
create table if not exists public.locais_publicos (
  id           bigint generated always as identity primary key,
  categoria    text not null check (categoria in ('particular', 'gratuita', 'zona_azul')),
  nome         text not null check (char_length(nome) between 2 and 100),
  endereco     text check (char_length(endereco) <= 200),
  lat          double precision not null check (lat between -34 and 5.5),
  lng          double precision not null check (lng between -74.5 and -32),
  total_vagas  integer check (total_vagas > 0),
  preco_texto  text check (char_length(preco_texto) <= 120),
  regras       text check (char_length(regras) <= 200),
  ativo        boolean not null default true,
  conferido_em date not null default current_date,
  criado_em    timestamptz not null default now()
);

create index if not exists locais_publicos_localizacao
  on public.locais_publicos (lat, lng);

alter table public.locais_publicos enable row level security;

drop policy if exists "local público: todos leem" on public.locais_publicos;
create policy "local público: todos leem" on public.locais_publicos
  for select using (ativo);


-- ----------------------------------------------------------
-- 8. CACHE DO OPENSTREETMAP (usado pela função vagas-osm)
-- ----------------------------------------------------------
-- Guarda, por "quadro" do mapa (0,01° ≈ 1,1 km), os estacionamentos e
-- vagas na rua do OpenStreetMap. Deixa a busca rápida: a mesma região
-- não precisa ser consultada de novo por 7 dias. Só a função lê e grava
-- (com a chave de serviço); o site não acessa esta tabela direto.
create table if not exists public.cache_osm (
  quadro         text primary key,
  elementos      jsonb not null default '[]'::jsonb,
  atualizado_em  timestamptz not null default now()
);
alter table public.cache_osm enable row level security;
