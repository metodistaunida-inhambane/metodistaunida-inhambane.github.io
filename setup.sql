-- ===== CONFIGURAÇÃO DO SERVIDOR: rode UMA vez no SQL Editor do Supabase =====
-- NÃO envie este arquivo para o GitHub (o repositório é público e ele contém e-mails).

-- 1) ADMINISTRADORES. Para acrescentar outro depois, rode só uma linha como a de baixo.
create table admins(email text primary key);
insert into admins(email) values ('oldenleicy@gmail.com');
-- insert into admins(email) values ('outro@email.com');
alter table admins enable row level security;

create function is_admin() returns boolean language sql security definer set search_path = public stable as $$
  select exists(select 1 from admins where lower(email) = lower(auth.jwt() ->> 'email'))
$$;
grant execute on function is_admin() to anon, authenticated;

-- 2) TABELAS
create table eventos(id uuid primary key default gen_random_uuid(), grupo text not null default 'geral', titulo text not null, data date not null, inicio time, fim time, local text, descricao text, criado_em timestamptz default now());
create table reunioes(id uuid primary key default gen_random_uuid(), grupo text not null default 'geral', titulo text not null, data date not null, hora time, local text, assuntos jsonb not null default '[]', criado_em timestamptz default now());
create table noticias(id uuid primary key default gen_random_uuid(), grupo text not null default 'geral', titulo text not null, data date not null default current_date, texto text, midia jsonb not null default '[]', criado_em timestamptz default now());
create table documentos(id uuid primary key default gen_random_uuid(), grupo text not null default 'geral', nome text not null, contato text, assunto text, mensagem text, arquivo text, arquivo_nome text, tipo text, tamanho bigint, criado_em timestamptz default now());
alter table eventos enable row level security;
alter table reunioes enable row level security;
alter table noticias enable row level security;
alter table documentos enable row level security;

-- 3) REGRAS: todos leem agenda, reuniões e notícias; só administradores alteram.
create policy ev_ver on eventos for select to anon, authenticated using (true);
create policy ev_admin on eventos for all to authenticated using (is_admin()) with check (is_admin());
create policy re_ver on reunioes for select to anon, authenticated using (true);
create policy re_admin on reunioes for all to authenticated using (is_admin()) with check (is_admin());
create policy no_ver on noticias for select to anon, authenticated using (true);
create policy no_admin on noticias for all to authenticated using (is_admin()) with check (is_admin());
-- Documentos: qualquer pessoa envia; só administradores veem e apagam.
create policy doc_enviar on documentos for insert to anon, authenticated with check (true);
create policy doc_ver on documentos for select to authenticated using (is_admin());
create policy doc_apagar on documentos for delete to authenticated using (is_admin());

-- 4) ARMAZENAMENTO DE ARQUIVOS (50 MB por arquivo)
insert into storage.buckets(id,name,public,file_size_limit) values ('documentos','documentos',false,52428800);
insert into storage.buckets(id,name,public,file_size_limit) values ('noticias','noticias',true,52428800);
create policy arq_enviar on storage.objects for insert to anon, authenticated with check (bucket_id='documentos');
create policy arq_ver on storage.objects for select to authenticated using (bucket_id='documentos' and is_admin());
create policy arq_apagar on storage.objects for delete to authenticated using (bucket_id='documentos' and is_admin());
create policy nf_enviar on storage.objects for insert to authenticated with check (bucket_id='noticias' and is_admin());
create policy nf_apagar on storage.objects for delete to authenticated using (bucket_id='noticias' and is_admin());
