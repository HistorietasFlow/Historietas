begin;
set local lock_timeout='2s';
-- Bloqueios limitam a consulta, sem subtrair salvamentos ja confirmados.
create or replace function historietas_privado.leitor_total(p_capitulo uuid) returns bigint
language sql stable security definer set search_path='' as $$
 select (
   -- Qualquer origem não comprovada torna o total indeterminado.
   select case when count(*) = count(n.id) then
     count(*)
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
commit;
