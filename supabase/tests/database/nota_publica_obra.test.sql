begin;
select plan(10);

select ok(not prosecdef and proconfig = array['search_path=""'], 'Resumo usa RLS da obra no acesso externo')
from pg_proc where oid = 'public.nota_lab_resumo(uuid)'::regprocedure;
select ok(prosecdef and proconfig = array['search_path=""'], 'Agregado interno com caminho fixo')
from pg_proc where oid = 'historietas_privado.nota_lab_resumo(uuid)'::regprocedure;
select ok(relrowsecurity, 'Origem protegida por RLS') from pg_class
where oid = 'historietas_privado.nota_lab_origem'::regclass;
select ok(not has_table_privilege(r, 'historietas_privado.nota_lab_origem','SELECT'),
          r || ' sem leitura de origem') from unnest(array['anon','authenticated']) r;
select ok(not has_function_privilege(r, 'historietas_privado.nota_lab_prova()','EXECUTE'),
          r || ' sem acesso direto ao gatilho') from unnest(array['anon','authenticated']) r;
select ok(has_function_privilege(r, 'public.nota_lab_resumo(uuid)','EXECUTE'),
          r || ' consulta o resumo') from unnest(array['anon','authenticated']) r;
select is(public.nota_lab_resumo(null::uuid), null::jsonb, 'Sem obra acessível não há falso zero');

select * from finish();
rollback;
