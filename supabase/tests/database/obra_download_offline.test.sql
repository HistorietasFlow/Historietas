begin;
select plan(12);

select ok(has_column_privilege('authenticated', 'public.obras', 'download_offline_permitido', 'UPDATE'),
  'autenticado tem UPDATE na coluna de permissão');
select ok(not has_table_privilege('authenticated', 'public.obras', 'UPDATE'),
  'a alteração não dá UPDATE amplo na tabela');
select ok(not has_column_privilege('authenticated', 'public.obras', 'user_id', 'UPDATE'),
  'a edição não permite transferir propriedade');
select ok(not has_column_privilege('anon', 'public.obras', 'download_offline_permitido', 'UPDATE'),
  'visitante não pode atualizar a permissão');

insert into auth.users(id) values
  ('df100000-0000-4000-8000-000000000001'),
  ('df100000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub', 'df100000-0000-4000-8000-000000000001', true);
select public.aceitar_termos_publicacao('2026-08-05', '2026-08-05', '2026-08-05');
select set_config('request.jwt.claim.sub', '', true);

insert into public.obras(id, user_id, titulo, autor, genero, formato, classificacao_indicativa, publicado, slug) values
  ('df200000-0000-4000-8000-000000000001', 'df100000-0000-4000-8000-000000000001',
    'Obra pública', 'QA', 'Fantasia', 'Conto', 'Livre', true, 'qa-download-offline'),
  ('df200000-0000-4000-8000-000000000002', 'df100000-0000-4000-8000-000000000001',
    'Obra privada', 'QA', 'Fantasia', 'Conto', 'Livre', false, 'qa-download-offline-privada');
select is((select download_offline_permitido from public.obras where slug = 'qa-download-offline'),
  false, 'obra criada sem a nova coluna começa com a permissão desligada');

select set_config('request.jwt.claim.sub', 'df100000-0000-4000-8000-000000000002', true);
set local role authenticated;
with gravada as (
  update public.obras set download_offline_permitido = true where slug = 'qa-download-offline' returning id
)
select is((select count(*) from gravada), 0::bigint, 'outra conta não libera obra pública');
reset role;

select set_config('request.jwt.claim.sub', 'df100000-0000-4000-8000-000000000001', true);
set local role authenticated;
with gravada as (
  update public.obras set download_offline_permitido = true where slug = 'qa-download-offline'
  returning download_offline_permitido
)
select is((select download_offline_permitido from gravada), true, 'o autor pode liberar sua obra');
reset role;

select set_config('request.jwt.claim.sub', '', true);
set local role anon;
select is((select download_offline_permitido from public.obras where slug = 'qa-download-offline'),
  true, 'a obra pública mostra a disponibilidade de download');
select is((select count(*) from public.obras where slug = 'qa-download-offline-privada'),
  0::bigint, 'a escolha não abre acesso ao rascunho');
reset role;

select set_config('request.jwt.claim.sub', 'df100000-0000-4000-8000-000000000001', true);
set local role authenticated;
with gravada as (
  update public.obras set download_offline_permitido = false where slug = 'qa-download-offline'
  returning download_offline_permitido
)
select is((select download_offline_permitido from gravada), false, 'o autor pode retirar a permissão');
reset role;

select is((select revisao from historietas_privado.obra_projecao_revisoes
  where obra_id = 'df200000-0000-4000-8000-000000000001'), 3::bigint,
  'liberação e retirada mudam a revisão usada pelas cópias offline');
select is((select download_offline_permitido from public.obras where slug = 'qa-download-offline-privada'),
  false, 'a alteração fica restrita à obra escolhida');

select * from finish();
rollback;
