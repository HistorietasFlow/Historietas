begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
set local search_path = '';

alter table public.obras add column clima_historia text
  constraint obras_clima_historia_check check (clima_historia in ('leve', 'tenso', 'sombrio'));
comment on column public.obras.clima_historia is 'Clima informado pelo autor; NULL = nao informado.';
grant update (clima_historia) on public.obras to authenticated;

drop trigger exigir_aceite_termos_obra_edicao_publicada on public.obras;
create trigger exigir_aceite_termos_obra_edicao_publicada
before update of titulo, genero, formato, classificacao_indicativa,
  avisos_conteudo, sinopse, tags, capa_url, capa_nome, arquivo_url,
  arquivo_nome, arquivo_tipo, arquivo_tamanho, arquivo_categoria, link,
  status_editorial, clima_historia
on public.obras for each row when (new.publicado is true)
execute function public.exigir_aceite_termos_antes_de_publicar();

-- O filtro pertence a consulta de candidatos, antes do cursor e do limite.
do $migration$
declare
  v_original regprocedure := 'public.listar_obras_catalogo(text,text,text,text,text,text,integer,numeric,timestamptz,uuid,text,numeric,text,text,text,numeric,numeric)'::regprocedure;
  v_corpo text;
  v_alvo text := '    where obra.publicado = true';
begin
  select replace(prosrc, E'\r\n', E'\n') into strict v_corpo from pg_proc where oid = v_original;
  if (select prosecdef or pronargdefaults <> 0 or proconfig is distinct from array['search_path=""']
      from pg_proc where oid = v_original)
    or (length(v_corpo) - length(replace(v_corpo, v_alvo, ''))) <> length(v_alvo) then
    raise exception 'Contrato da variante de 17 argumentos do catalogo divergiu.';
  end if;
  v_corpo := replace(v_corpo, v_alvo, v_alvo ||
    E'\n      and (nullif(p_clima_historia, '''') is null or obra.clima_historia = p_clima_historia)');
  execute 'create function public.listar_obras_catalogo(
    p_busca text, p_genero text, p_formato text, p_classificacao text,
    p_filtro_capitulos text, p_ordenacao text, p_limite integer,
    p_cursor_valor numeric, p_cursor_data timestamptz, p_cursor_id uuid,
    p_tag text, p_nota_minima numeric, p_tag_excluida text,
    p_genero_excluido text, p_status_editorial text,
    p_palavras_minimas numeric, p_palavras_maximas numeric, p_clima_historia text
  ) returns table(obra_id uuid,cursor_valor numeric,cursor_data timestamptz,cursor_id uuid,tem_mais boolean)
  language plpgsql stable security invoker set search_path = ''''
  as ' || quote_literal(v_corpo);
end;
$migration$;
alter function public.listar_obras_catalogo(text,text,text,text,text,text,integer,numeric,timestamptz,uuid,text,numeric,text,text,text,numeric,numeric,text) owner to postgres;
revoke all on function public.listar_obras_catalogo(text,text,text,text,text,text,integer,numeric,timestamptz,uuid,text,numeric,text,text,text,numeric,numeric,text)
  from public, anon, authenticated, service_role;
grant execute on function public.listar_obras_catalogo(text,text,text,text,text,text,integer,numeric,timestamptz,uuid,text,numeric,text,text,text,numeric,numeric,text)
  to anon, authenticated, service_role;
notify pgrst, 'reload schema';
commit;
