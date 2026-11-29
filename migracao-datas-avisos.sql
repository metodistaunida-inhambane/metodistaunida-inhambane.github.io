-- Datas de lançamento/expiração + editor de avisos
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Faça isto ANTES de publicar o site novo (senão salvar itens dá erro, porque as colunas ainda não existem).
-- É seguro rodar mais de uma vez.

-- 1) Eventos, reuniões e notícias ganham duas colunas.
--    Itens que já existem ficam com as colunas vazias = continuam sempre visíveis.
alter table public.eventos  add column if not exists publicar_em timestamptz, add column if not exists expirar_em timestamptz;
alter table public.reunioes add column if not exists publicar_em timestamptz, add column if not exists expirar_em timestamptz;
alter table public.noticias add column if not exists publicar_em timestamptz, add column if not exists expirar_em timestamptz;

-- 2) Nova tabela de avisos (antes os avisos estavam escritos à mão no index.html).
create table if not exists public.avisos (
  id          uuid primary key default gen_random_uuid(),
  grupo       text not null,
  titulo      text not null,
  texto       text not null,
  publicar_em timestamptz not null default now(),
  expirar_em  timestamptz,
  criado_em   timestamptz not null default now()
);

-- 3) Segurança: qualquer visitante lê; só administradores criam, editam e apagam
--    (usa a mesma função is_admin() que o site já usa no login).
alter table public.avisos enable row level security;

drop policy if exists "avisos: leitura publica" on public.avisos;
create policy "avisos: leitura publica" on public.avisos
  for select to anon, authenticated using (true);

drop policy if exists "avisos: admin escreve" on public.avisos;
create policy "avisos: admin escreve" on public.avisos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 4) OPCIONAL: recria os 3 avisos que estavam escritos à mão no site, para não desaparecerem.
--    Só rode este bloco uma vez (se rodar de novo, ficam duplicados). Depois ajuste as datas de expiração no painel.
-- insert into public.avisos (grupo, titulo, texto) values
--   ('geral', 'Cantata de Natal', 'Nosso coral prepara uma noite especial de músicas e leituras sobre o nascimento de Jesus. Convide amigos e vizinhos.'),
--   ('geral', 'Campanha do agasalho', 'Entregue roupas e cobertores na secretaria até o fim de dezembro.'),
--   ('geral', 'Atualização de cadastro', 'Envie seus dados e documentos pelo formulário abaixo.');
