-- Permissões das tabelas do site (resolve o erro "permission denied for table ...", código 42501)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Se o Supabase perguntar sobre "destructive operations" (por causa do "drop policy"), confirme: é seguro.
-- É seguro rodar mais de uma vez.
--
-- Porquê: projetos novos do Supabase já não dão permissão às tabelas automaticamente.
-- As "policies" (regras por linha) só funcionam depois de a tabela ter estas permissões.

-- 1) Permissões das tabelas
grant usage on schema public to anon, authenticated;

-- Conteúdo público: todos leem; só quem está com login escreve (e as policies abaixo limitam a administradores)
grant select on public.eventos, public.reunioes, public.noticias, public.avisos to anon, authenticated;
grant insert, update, delete on public.eventos, public.reunioes, public.noticias, public.avisos to authenticated;

-- Documentos: os visitantes enviam; só o administrador vê e apaga
grant insert on public.documentos to anon, authenticated;
grant select, update, delete on public.documentos to authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;

-- 2) Segurança por linha (idempotente: garante que só administradores escrevem)
alter table public.eventos  enable row level security;
alter table public.reunioes enable row level security;
alter table public.noticias enable row level security;
alter table public.documentos enable row level security;

drop policy if exists "eventos: leitura publica" on public.eventos;
create policy "eventos: leitura publica" on public.eventos for select to anon, authenticated using (true);
drop policy if exists "eventos: admin escreve" on public.eventos;
create policy "eventos: admin escreve" on public.eventos for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "reunioes: leitura publica" on public.reunioes;
create policy "reunioes: leitura publica" on public.reunioes for select to anon, authenticated using (true);
drop policy if exists "reunioes: admin escreve" on public.reunioes;
create policy "reunioes: admin escreve" on public.reunioes for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "noticias: leitura publica" on public.noticias;
create policy "noticias: leitura publica" on public.noticias for select to anon, authenticated using (true);
drop policy if exists "noticias: admin escreve" on public.noticias;
create policy "noticias: admin escreve" on public.noticias for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "documentos: visitante envia" on public.documentos;
create policy "documentos: visitante envia" on public.documentos for insert to anon, authenticated with check (true);
drop policy if exists "documentos: admin gere" on public.documentos;
create policy "documentos: admin gere" on public.documentos for all to authenticated using (public.is_admin()) with check (public.is_admin());

notify pgrst, 'reload schema';
