begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
set local search_path = '';

alter table public.obras add column download_offline_permitido boolean not null default false;
comment on column public.obras.download_offline_permitido is
  'Autorizacao do autor para download. A entrega exige projecao publica de texto e acesso do leitor. A RLS de obras governa a edicao.';
grant update (download_offline_permitido) on public.obras to authenticated;

notify pgrst, 'reload schema';
commit;
