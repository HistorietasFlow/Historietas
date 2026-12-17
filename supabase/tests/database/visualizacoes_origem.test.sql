begin;

select plan(15);

insert into auth.users(id) values ('de510000-0000-4000-8000-000000000001');

insert into public.obras (
  id, user_id, titulo, autor, genero, formato, classificacao_indicativa, publicado, slug, visualizacoes
) values
  ('de510000-0000-4000-8000-000000000002', 'de510000-0000-4000-8000-000000000001',
   'Obra de teste', 'Autor de teste', 'Fantasia', 'Conto', 'Livre', true, 'qa-visualizacao-origem', 0),
  ('de510000-0000-4000-8000-000000000003', 'de510000-0000-4000-8000-000000000001',
   'Rascunho de teste', 'Autor de teste', 'Fantasia', 'Conto', 'Livre', false, 'qa-visualizacao-rascunho', 0);

select is(public.registrar_visualizacao_obra('de510000-0000-4000-8000-000000000002', repeat('a', 64)),
  1, 'acesso direto pela assinatura de dois argumentos conta');
select is(public.registrar_visualizacao_obra('de510000-0000-4000-8000-000000000002', repeat('a', 64), 'explorar'),
  1, 'Explorar não duplica o mesmo acesso direto');
select is(
  (select origem from public.obra_visualizacoes_unicas
   where obra_id = 'de510000-0000-4000-8000-000000000002' and chave_visitante = 'servidor:' || repeat('a', 64)),
  null::text, 'a primeira origem desconhecida permanece sem origem'
);

select is(public.registrar_visualizacao_obra('de510000-0000-4000-8000-000000000002', repeat('b', 64), 'explorar'),
  2, 'primeira abertura pelo Explorar conta');
select is(public.registrar_visualizacao_obra('de510000-0000-4000-8000-000000000002', repeat('b', 64), 'biblioteca'),
  2, 'Biblioteca não duplica a abertura do Explorar');
select is(
  (select origem from public.obra_visualizacoes_unicas
   where obra_id = 'de510000-0000-4000-8000-000000000002' and chave_visitante = 'servidor:' || repeat('b', 64)),
  'explorar', 'a origem Explorar permanece'
);

select is(public.registrar_visualizacao_obra('de510000-0000-4000-8000-000000000002', repeat('c', 64), 'biblioteca'),
  3, 'primeira abertura pela Biblioteca conta');
select is(public.registrar_visualizacao_obra('de510000-0000-4000-8000-000000000002', repeat('c', 64), 'explorar'),
  3, 'Explorar não duplica a abertura da Biblioteca');
select is(
  (select origem from public.obra_visualizacoes_unicas
   where obra_id = 'de510000-0000-4000-8000-000000000002' and chave_visitante = 'servidor:' || repeat('c', 64)),
  'biblioteca', 'a origem Biblioteca permanece'
);

select is(public.registrar_visualizacao_obra('de510000-0000-4000-8000-000000000002', repeat('d', 64), 'https://example.invalid/?busca=teste'),
  4, 'uma origem fora das duas categorias não impede a contagem');
select is(
  (select origem from public.obra_visualizacoes_unicas
   where obra_id = 'de510000-0000-4000-8000-000000000002' and chave_visitante = 'servidor:' || repeat('d', 64)),
  null::text, 'uma origem desconhecida não é armazenada'
);

update public.obra_visualizacoes_unicas set dia = current_date - 1
where obra_id = 'de510000-0000-4000-8000-000000000002' and chave_visitante = 'servidor:' || repeat('b', 64);

select is(public.registrar_visualizacao_obra('de510000-0000-4000-8000-000000000002', repeat('b', 64), 'biblioteca'),
  5, 'o mesmo visitante pode contar novamente em outro dia');
select results_eq(
  $$ select origem from public.obra_visualizacoes_unicas
     where obra_id = 'de510000-0000-4000-8000-000000000002' and chave_visitante = 'servidor:' || repeat('b', 64)
     order by dia $$,
  $$ values ('explorar'::text), ('biblioteca'::text) $$,
  'cada dia conserva a sua primeira origem'
);

select is(public.registrar_visualizacao_obra('de510000-0000-4000-8000-000000000003', repeat('e', 64), 'explorar'),
  0, 'rascunho não registra visualização com origem');
select is(
  (select count(*) from public.obra_visualizacoes_unicas where obra_id = 'de510000-0000-4000-8000-000000000003'),
  0::bigint, 'nenhuma origem é gravada para rascunho'
);

select * from finish();
rollback;
