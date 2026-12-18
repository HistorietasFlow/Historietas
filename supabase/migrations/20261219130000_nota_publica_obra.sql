begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $check$
begin
 if not exists(
  select 1 from pg_proc where oid='public.bloquear_autoavaliacao_obra()'::regprocedure
  and prorettype='trigger'::regtype and prosecdef and proconfig=array['search_path=pg_catalog, public, auth, pg_temp']
  and replace(prosrc,chr(13),'')=$expected$
declare
  v_autor_id uuid;
begin
  select obra.user_id
  into v_autor_id
  from public.obras obra
  where obra.id = new.obra_id
  limit 1;

  if v_autor_id is null then
    raise exception 'A obra informada nao existe.'
      using errcode = '23503';
  end if;

  if new.user_id = v_autor_id then
    raise exception 'O autor nao pode avaliar a propria obra.'
      using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.usuarios_bloqueados bloqueio
    where (
      bloqueio.bloqueador_id = new.user_id
      and bloqueio.bloqueado_id = v_autor_id
    )
    or (
      bloqueio.bloqueador_id = v_autor_id
      and bloqueio.bloqueado_id = new.user_id
    )
  ) then
    raise exception 'Usuarios bloqueados nao podem avaliar obras entre si.'
      using errcode = '42501';
  end if;

  return new;
end;
$expected$
  and not has_function_privilege('anon',oid,'execute')
  and not has_function_privilege('authenticated',oid,'execute')
  and not has_function_privilege('service_role',oid,'execute')
 ) or not exists(
  select 1 from pg_trigger where tgrelid='public.obra_avaliacoes'::regclass
  and tgname='impedir_autoavaliacao_obra' and tgfoid='public.bloquear_autoavaliacao_obra()'::regprocedure
  and tgenabled='O' and tgtype=23
 ) then raise exception 'Contrato de avaliacao divergente'; end if;
end $check$;
create table historietas_privado.nota_lab_origem(
 id uuid primary key references public.obra_avaliacoes(id) on delete cascade
);
alter table historietas_privado.nota_lab_origem enable row level security;
revoke all on historietas_privado.nota_lab_origem from public,anon,authenticated,service_role;

create function historietas_privado.nota_lab_publicada(p_id uuid) returns boolean
language sql stable security invoker set search_path='' as $$
select exists (select 1 from public.obras o where o.id=p_id and o.publicado
 and o.classificacao_indicativa in ('Livre','10+','12+','14+','16+')
 and (nullif(btrim(o.arquivo_url),'') is not null or exists (
 select 1 from public.capitulos c where c.obra_id=o.id and c.user_id=o.user_id and c.publicado)))
$$;
revoke all on function historietas_privado.nota_lab_publicada(uuid) from public,anon,authenticated,service_role;

create function historietas_privado.nota_lab_prova() returns trigger
language plpgsql security definer set search_path='' as $$
declare elegivel boolean;
begin
 elegivel := new.user_id=auth.uid() and new.visibilidade='publico'
 and historietas_privado.nota_lab_publicada(new.obra_id)
 and exists(select 1 from public.preferencias_privacidade p where p.user_id=new.user_id
 and p.visibilidade_biblioteca='publico' and p.mostrar_avaliacoes);
 if tg_op='INSERT' then
   if elegivel then insert into historietas_privado.nota_lab_origem values(new.id); end if;
 elsif elegivel is not true or old.obra_id<>new.obra_id or old.user_id<>new.user_id
 or old.visibilidade is distinct from new.visibilidade then
   delete from historietas_privado.nota_lab_origem where id=old.id;
 end if;
 return new;
end $$;
revoke all on function historietas_privado.nota_lab_prova() from public,anon,authenticated,service_role;
create trigger nota_lab_prova after insert or update on public.obra_avaliacoes
for each row execute function historietas_privado.nota_lab_prova();

create function historietas_privado.nota_lab_resumo(p_obra uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when historietas_privado.nota_lab_publicada(p_obra)
 and count(*)=count(m.id) then jsonb_build_object('total',count(*),'media',avg(a.nota)) end
 from public.obra_avaliacoes a join public.preferencias_privacidade p on p.user_id=a.user_id
 left join historietas_privado.nota_lab_origem m on m.id=a.id
 where a.obra_id=p_obra and a.visibilidade in ('publico','parcial')
 and p.visibilidade_biblioteca='publico' and p.mostrar_avaliacoes
$$;
revoke all on function historietas_privado.nota_lab_resumo(uuid) from public,anon,authenticated,service_role;
grant execute on function historietas_privado.nota_lab_resumo(uuid) to anon,authenticated;
create function public.nota_lab_resumo(p_obra uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select historietas_privado.nota_lab_resumo(o.id) from public.obras o where o.id=p_obra and o.publicado
$$;
revoke all on function public.nota_lab_resumo(uuid) from public,anon,authenticated,service_role;
grant execute on function public.nota_lab_resumo(uuid) to anon,authenticated;
create or replace function public.bloquear_autoavaliacao_obra()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $$
declare
  v_autor_id uuid;
begin
  select obra.user_id
  into v_autor_id
  from public.obras obra
  where obra.id = new.obra_id
  limit 1;

  if v_autor_id is null then
    raise exception 'A obra informada nao existe.'
      using errcode = '23503';
  end if;

  if new.user_id = v_autor_id then
    raise exception 'O autor nao pode avaliar a propria obra.'
      using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.usuarios_bloqueados bloqueio
    where (
      bloqueio.bloqueador_id = new.user_id
      and bloqueio.bloqueado_id = v_autor_id
    )
    or (
      bloqueio.bloqueador_id = v_autor_id
      and bloqueio.bloqueado_id = new.user_id
    )
  ) then

    -- Somente a avaliação própria de obra pública da autora que bloqueou o leitor.
    if tg_relid='public.obra_avaliacoes'::regclass and auth.uid()=new.user_id
       and (tg_op='INSERT' or (old.user_id=new.user_id and old.obra_id=new.obra_id and old.id=new.id))
       and historietas_privado.nota_lab_publicada(new.obra_id)
       and exists (select 1 from public.usuarios_bloqueados b where b.bloqueador_id=v_autor_id and b.bloqueado_id=new.user_id)
       and not exists (select 1 from public.usuarios_bloqueados b where b.bloqueador_id=new.user_id and b.bloqueado_id=v_autor_id)
    then return new; end if;
    raise exception 'Usuarios bloqueados nao podem avaliar obras entre si.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;
notify pgrst,'reload schema';
commit;
