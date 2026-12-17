begin;
select plan(6);

insert into auth.users(id) values
  ('b7010000-0000-4000-8000-000000000001'),
  ('b7010000-0000-4000-8000-000000000002');
insert into public.profiles(id, user_id, nome, tipo)
select id, id, 'Autor fictício', 'autor' from auth.users
where id in ('b7010000-0000-4000-8000-000000000001', 'b7010000-0000-4000-8000-000000000002');

select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is(public.carregar_permissoes_abas_perfil('b7010000-0000-4000-8000-000000000001'),
  '{"obras":true,"sobre":true,"diario":true,"comunidade":true,"biblioteca":false,"atividades":false}'::jsonb,
  'Visitante sem preferências recebe seis booleanos com os padrões de acesso');
reset role;

insert into public.preferencias_privacidade
  (user_id, visibilidade_obras, visibilidade_sobre, visibilidade_diario,
   visibilidade_comunidade, visibilidade_biblioteca, visibilidade_atividades)
values ('b7010000-0000-4000-8000-000000000001', 'seguidores', 'seguindo', 'somente_eu',
        'seguidores', 'publico', 'seguidores');

set local role anon;
select is(public.carregar_permissoes_abas_perfil('b7010000-0000-4000-8000-000000000001'),
  '{"obras":false,"sobre":false,"diario":false,"comunidade":false,"biblioteca":true,"atividades":false}'::jsonb,
  'Visitante vê apenas a aba explicitamente pública');
reset role;

select set_config('request.jwt.claim.sub', 'b7010000-0000-4000-8000-000000000001', true);
set local role authenticated;
select is(public.carregar_permissoes_abas_perfil(auth.uid()),
  '{"obras":true,"sobre":true,"diario":true,"comunidade":true,"biblioteca":true,"atividades":true}'::jsonb,
  'O titular mantém acesso às próprias abas');
reset role;

select set_config('request.jwt.claim.sub', 'b7010000-0000-4000-8000-000000000002', true);
set local role authenticated;
select is(public.carregar_permissoes_abas_perfil('b7010000-0000-4000-8000-000000000001'),
  '{"obras":false,"sobre":false,"diario":false,"comunidade":false,"biblioteca":true,"atividades":false}'::jsonb,
  'Outro usuário sem relação recebe apenas a aba pública');
reset role;

insert into public.seguindo_usuarios(seguidor_id, seguido_id)
values ('b7010000-0000-4000-8000-000000000002', 'b7010000-0000-4000-8000-000000000001');
set local role authenticated;
select is(public.carregar_permissoes_abas_perfil('b7010000-0000-4000-8000-000000000001'),
  '{"obras":true,"sobre":false,"diario":false,"comunidade":true,"biblioteca":true,"atividades":true}'::jsonb,
  'Seguidor mantém as permissões de seguidores sem acesso à aba exclusiva do titular');
reset role;
select ok(not (select prosecdef from pg_proc
  where oid = 'public.carregar_permissoes_abas_perfil(uuid)'::regprocedure),
  'O RPC público continua SECURITY INVOKER');
select * from finish();
rollback;
