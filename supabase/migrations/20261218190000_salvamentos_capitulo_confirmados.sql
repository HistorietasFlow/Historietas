begin;
set local lock_timeout='2s';
create table historietas_privado.leitor_salvos_novos(
 id uuid primary key references public.salvos_capitulos(id) on delete cascade on update cascade
);
alter table historietas_privado.leitor_salvos_novos enable row level security;
revoke all on historietas_privado.leitor_salvos_novos from public,anon,authenticated,service_role;

create function historietas_privado.leitor_admitir_salvo() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if (old.capitulo_id,old.user_id,old.obra_id) is distinct from (new.capitulo_id,new.user_id,new.obra_id) then
    delete from historietas_privado.leitor_salvos_novos where id in (new.id,old.id);
  end if;
 elsif current_setting('leitor.salvar',true)=new.capitulo_id::text and new.user_id=auth.uid()
 and exists(select from public.capitulos c join public.obras o on o.id=c.obra_id and o.user_id=c.user_id
 where c.id=new.capitulo_id and new.obra_id is null and c.publicado and o.publicado
 and o.classificacao_indicativa in ('Livre','10+','12+','14+','16+')
 and not historietas_privado.usuarios_possuem_bloqueio(new.user_id,o.user_id)) then
  insert into historietas_privado.leitor_salvos_novos values (new.id);
 end if;
 return new;
end$$;
revoke all on function historietas_privado.leitor_admitir_salvo() from public,anon,authenticated,service_role;
create trigger leitor_admitir_salvo after insert or update on public.salvos_capitulos
for each row execute function historietas_privado.leitor_admitir_salvo();

create function public.leitor_salvar(p_capitulo uuid,p_usuario uuid) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or p_usuario is distinct from auth.uid() or not exists(select from public.capitulos where id=p_capitulo) then return false; end if;
 perform set_config('leitor.salvar', p_capitulo::text,true);
 insert into public.salvos_capitulos(user_id,capitulo_id) values(p_usuario,p_capitulo)
 on conflict(user_id,capitulo_id) do nothing;
 perform set_config('leitor.salvar','',true);
 return exists(select from public.salvos_capitulos where user_id=p_usuario and capitulo_id=p_capitulo);
end$$;
revoke all on function public.leitor_salvar(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.leitor_salvar(uuid,uuid) to authenticated;

create function historietas_privado.leitor_total(p_capitulo uuid) returns bigint
language sql stable security definer set search_path='' as $$
 select (
   -- Qualquer origem não comprovada torna o total indeterminado.
   select case when count(*) = count(n.id) then
     count(*) filter (where not exists (
       select from public.usuarios_bloqueados b
       where (b.bloqueador_id=s.user_id and b.bloqueado_id=o.user_id)
          or (b.bloqueador_id=o.user_id and b.bloqueado_id=s.user_id)
     ))
   end
   from public.salvos_capitulos s
   left join historietas_privado.leitor_salvos_novos n on n.id=s.id and s.obra_id is null
   where s.capitulo_id=c.id
 )
 from public.capitulos c join public.obras o on o.id=c.obra_id and o.user_id=c.user_id
 where c.id=p_capitulo and c.publicado and o.publicado
 and o.classificacao_indicativa in ('Livre','10+','12+','14+','16+')
 and not historietas_privado.usuarios_possuem_bloqueio(auth.uid(),o.user_id);
$$;
revoke all on function historietas_privado.leitor_total(uuid) from public,anon,authenticated,service_role;
grant execute on function historietas_privado.leitor_total(uuid) to anon,authenticated;

create function public.leitor_salvos(p_capitulo uuid) returns table(total bigint,meu boolean)
language sql stable security invoker set search_path='' as $$
 select historietas_privado.leitor_total(c.id),exists(select from public.salvos_capitulos s
 where s.capitulo_id=c.id and s.user_id=auth.uid())
 from public.capitulos c join public.obras o on o.id=c.obra_id
 where c.id=p_capitulo;
$$;
revoke all on function public.leitor_salvos(uuid) from public,anon,authenticated,service_role;
grant execute on function public.leitor_salvos(uuid) to anon,authenticated;
notify pgrst,'reload schema';
commit;
