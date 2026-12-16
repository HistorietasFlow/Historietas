begin;
select plan(11);

insert into auth.users (id) values ('7c000000-0000-4000-8000-000000000001'), ('7c000000-0000-4000-8000-000000000002');
insert into public.obras (id, user_id, titulo, autor, genero, formato, classificacao_indicativa, avisos_conteudo,
  clima_historia, status_editorial, tags, arquivo_url, publicado, slug, criada_em)
select ('7c100000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid,
  '7c000000-0000-4000-8000-000000000001', 'QA Clima ' || g, 'Autor QA',
  case when g = 56 then 'Romance' else 'Fantasia' end, 'Conto',
  case when g = 60 then '18+' else 'Livre' end,
  case when g = 60 then array['violencia_intensa'] else array[]::text[] end,
  case when g in (1, 2, 56, 57, 59, 60) then 'leve' when g <> 58 then 'tenso' end,
  case when g = 2 then 'em_andamento' else 'concluida' end,
  case when g = 57 then array['qa-clima', 'terror'] else array['qa-clima'] end,
  'https://example.invalid/qa.txt', g <> 59, 'qa-clima-' || g,
  '2033-01-01'::timestamptz + g * interval '1 day'
from generate_series(1, 60) g;

select is((select count(*)::integer from pg_proc where pronamespace = 'public'::regnamespace
  and proname = 'listar_obras_catalogo' and pronargs < 18), 7, 'assinaturas anteriores preservadas');
select ok(not prosecdef and pronargdefaults = 0 and proconfig = array['search_path=""']
  and has_function_privilege('anon', oid, 'EXECUTE') and has_function_privilege('authenticated', oid, 'EXECUTE'),
  'catálogo mantém acesso público sob as políticas do invocador')
from pg_proc where oid = 'public.listar_obras_catalogo(text,text,text,text,text,text,integer,numeric,timestamptz,uuid,text,numeric,text,text,text,numeric,numeric,text)'::regprocedure;
select throws_ok(
  $$update public.obras set clima_historia = 'desconhecido' where slug = 'qa-clima-59'$$,
  '23514', null, 'clima desconhecido é rejeitado na gravação');

set local role anon;
select is((select obra_id::text from public.listar_obras_catalogo(
  '','Fantasia','','','todos','mais-recentes',1,null,null,null,'qa-clima',null,'terror','','',null,null,'leve')),
  '7c100000-0000-4000-8000-000000000002', 'primeiro resultado elegível mesmo após mais de 50 obras fora do filtro');
select ok((select tem_mais from public.listar_obras_catalogo(
  '','Fantasia','','','todos','mais-recentes',1,null,null,null,'qa-clima',null,'terror','','',null,null,'leve')),
  'tem_mais considera as obras elegíveis');
select is((select obra_id::text from public.listar_obras_catalogo(
  '','Fantasia','','','todos','mais-recentes',1,0,'2033-01-03','7c100000-0000-4000-8000-000000000002',
  'qa-clima',null,'terror','','',null,null,'leve')),
  '7c100000-0000-4000-8000-000000000001', 'cursor mantém a combinação ao avançar');
select is((select obra_id::text from public.listar_obras_catalogo(
  '','Fantasia','Conto','Livre','todos','mais-recentes',24,null,null,null,'qa-clima',null,'terror','','concluida',null,null,'leve')),
  '7c100000-0000-4000-8000-000000000001', 'combina gênero, formato, classificação, tag e estado da história');
select is((select obra_id::text from public.listar_obras_catalogo(
  '','Fantasia','','','todos','mais-recentes',1,null,null,null,'qa-clima',null,'terror','','',null,null,null)),
  '7c100000-0000-4000-8000-000000000058', 'clima desligado inclui obra sem clima e mantém restrições do catálogo');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '7c000000-0000-4000-8000-000000000002';
select is_empty(
  $$update public.obras set clima_historia = 'sombrio' where slug = 'qa-clima-1' returning id$$,
  'outra conta não edita o clima');
set local request.jwt.claim.sub = '7c000000-0000-4000-8000-000000000001';
select results_eq(
  $$update public.obras set clima_historia = 'sombrio' where slug = 'qa-clima-59' returning clima_historia$$,
  $$values ('sombrio'::text)$$, 'autor pode atualizar seu rascunho');

select throws_ok(
  $$update public.obras set clima_historia = 'sombrio' where slug = 'qa-clima-1'$$,
  'P0001', 'ACEITE_TERMOS_PUBLICACAO_OBRIGATORIO', 'editar o clima de obra publicada exige o aceite vigente');

select * from finish();
rollback;
