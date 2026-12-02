-- Permissões do armazenamento de arquivos (documentos enviados e fotos/vídeos das notícias)
-- Resolve: "Não foi possível apagar o documento" / erro ao baixar ou enviar arquivos.
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Se o Supabase perguntar sobre "destructive operations" (por causa do "drop policy"), confirme: é seguro.
-- É seguro rodar mais de uma vez. Não apaga nenhum arquivo.
--
-- Porquê: para apagar um arquivo, o Supabase precisa de uma regra de APAGAR e também de uma regra de VER
-- para esse mesmo arquivo. Sem uma delas, o pedido falha ou "não apaga nada".

-- 1) Os dois espaços de arquivos (só cria se ainda não existirem; 50 MB por arquivo)
insert into storage.buckets (id, name, public, file_size_limit)
values ('documentos', 'documentos', false, 52428800)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit)
values ('noticias', 'noticias', true, 52428800)
on conflict (id) do nothing;

-- 2) Documentos (privado): qualquer pessoa envia; só o administrador vê, baixa e apaga
drop policy if exists arq_enviar on storage.objects;
create policy arq_enviar on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'documentos');

drop policy if exists arq_ver on storage.objects;
create policy arq_ver on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.is_admin());

drop policy if exists arq_apagar on storage.objects;
create policy arq_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and public.is_admin());

-- 3) Fotos e vídeos das notícias (público para ler): só o administrador envia e apaga
drop policy if exists nf_enviar on storage.objects;
create policy nf_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'noticias' and public.is_admin());

drop policy if exists nf_ver on storage.objects;
create policy nf_ver on storage.objects for select to authenticated
  using (bucket_id = 'noticias' and public.is_admin());

drop policy if exists nf_apagar on storage.objects;
create policy nf_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'noticias' and public.is_admin());
