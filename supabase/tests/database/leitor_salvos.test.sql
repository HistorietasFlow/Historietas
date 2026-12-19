begin;
select no_plan();
insert into auth.users(id) values ('fe710000-0000-4000-8000-000000000001'),('fe710000-0000-4000-8000-000000000002'),('fe710000-0000-4000-8000-000000000003');
insert into public.profiles(id,user_id,nome,tipo) values
('fe710000-0000-4000-8000-000000000001','fe710000-0000-4000-8000-000000000001','QA A','autor'),('fe710000-0000-4000-8000-000000000002','fe710000-0000-4000-8000-000000000002','QA B','leitor'),('fe710000-0000-4000-8000-000000000003','fe710000-0000-4000-8000-000000000003','QA C','leitor');
set local request.jwt.claim.sub='fe710000-0000-4000-8000-000000000001';
select public.aceitar_termos_publicacao('2026-08-05','2026-08-05','2026-08-05');
insert into public.obras(id,user_id,titulo,autor,genero,formato,classificacao_indicativa,avisos_conteudo,publicado,slug)
values ('fe710000-0000-4000-8000-000000000004','fe710000-0000-4000-8000-000000000001','QA salvos','QA','Fantasia','Romance','Livre','{}',true,'qa-salvos-confirmados');
insert into public.capitulos(id,obra_id,user_id,titulo,texto,ordem,publicado) values
('fe710000-0000-4000-8000-000000000005','fe710000-0000-4000-8000-000000000004','fe710000-0000-4000-8000-000000000001','Um','Texto do capítulo',1,true),
('fe710000-0000-4000-8000-000000000006','fe710000-0000-4000-8000-000000000004','fe710000-0000-4000-8000-000000000001','Dois','Texto reservado',2,false);
select ok(not has_function_privilege('anon','public.leitor_salvar(uuid,uuid)','execute'),'visitante sem escrita');
select ok(not has_table_privilege('authenticated','historietas_privado.leitor_salvos_novos','select'),'marcas inacessíveis');
set local role authenticated;
set local request.jwt.claim.sub='fe710000-0000-4000-8000-000000000002';
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),0::bigint,'zero confirmado');
select is(public.leitor_salvar('fe710000-0000-4000-8000-000000000006','fe710000-0000-4000-8000-000000000002'),false,'rascunho não pode ser salvo');
select is(public.leitor_salvar('fe710000-0000-4000-8000-000000000005','fe710000-0000-4000-8000-000000000002'),true,'primeiro salvamento');
select is(public.leitor_salvar('fe710000-0000-4000-8000-000000000005','fe710000-0000-4000-8000-000000000002'),true,'repetição idempotente');
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),1::bigint,'não duplica');
select is((select meu from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),true,'estado pessoal');
set local request.jwt.claim.sub='fe710000-0000-4000-8000-000000000003';
select is((select meu from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),false,'segunda conta sem vínculo');
-- Um bloqueio posterior nao invalida o salvamento confirmado de B.
reset role;
insert into public.usuarios_bloqueados(bloqueador_id,bloqueado_id) values ('fe710000-0000-4000-8000-000000000001','fe710000-0000-4000-8000-000000000002');
set local role authenticated;
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),1::bigint,'terceiro mantem total com bloqueio 1-2');
set local request.jwt.claim.sub='fe710000-0000-4000-8000-000000000002';
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),null::bigint,'bloqueio 1-2 preserva restricao do consulente');
reset role;
delete from public.usuarios_bloqueados where bloqueador_id='fe710000-0000-4000-8000-000000000001' and bloqueado_id='fe710000-0000-4000-8000-000000000002';
set local role authenticated;
select is((select meu from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),true,'salvo pessoal preservado apos desbloqueio 1-2');
set local request.jwt.claim.sub='fe710000-0000-4000-8000-000000000003';
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),1::bigint,'total apos desbloqueio 1-2');
reset role;
insert into public.usuarios_bloqueados(bloqueador_id,bloqueado_id) values ('fe710000-0000-4000-8000-000000000002','fe710000-0000-4000-8000-000000000001');
set local role authenticated;
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),1::bigint,'terceiro mantem total com bloqueio 2-1');
set local request.jwt.claim.sub='fe710000-0000-4000-8000-000000000002';
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),null::bigint,'bloqueio 2-1 preserva restricao do consulente');
reset role;
delete from public.usuarios_bloqueados where bloqueador_id='fe710000-0000-4000-8000-000000000002' and bloqueado_id='fe710000-0000-4000-8000-000000000001';
set local role authenticated;
select is((select meu from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),true,'salvo pessoal preservado apos desbloqueio 2-1');
set local request.jwt.claim.sub='fe710000-0000-4000-8000-000000000003';
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),1::bigint,'total apos desbloqueio 2-1');

-- Cliente anterior continua gravando, sem retroagir ou exibir subtotal.
insert into public.salvos_capitulos(user_id,capitulo_id) values ('fe710000-0000-4000-8000-000000000003','fe710000-0000-4000-8000-000000000005');
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),null::bigint,'origem incerta oculta total');
select is((select meu from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),true,'lista antiga preservada');
select is(public.leitor_salvar('fe710000-0000-4000-8000-000000000005','fe710000-0000-4000-8000-000000000003'),true,'repetição sobre legado');
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),null::bigint,'sem reclassificação');
delete from public.salvos_capitulos where user_id='fe710000-0000-4000-8000-000000000003' and capitulo_id='fe710000-0000-4000-8000-000000000005';
set local request.jwt.claim.sub='';
set local role anon;
select is((select count(*) from public.leitor_salvos('fe710000-0000-4000-8000-000000000006')),0::bigint,'visitante sem rascunho');
select is((select total from public.leitor_salvos('fe710000-0000-4000-8000-000000000005')),1::bigint,'visitante vê total confirmado');
reset role;
select * from finish();
rollback;
