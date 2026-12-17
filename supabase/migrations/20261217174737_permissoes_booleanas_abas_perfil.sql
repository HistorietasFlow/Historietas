begin;

-- O visitante não tem auth.uid(). Uma comparação de autoria pode resultar
-- em NULL. Só uma autorização positiva permite exibir a aba.
create or replace function historietas_privado.carregar_permissoes_abas_perfil(p_user_id uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'obras', public.usuario_pode_ver_aba_perfil(
      p_user_id, coalesce(p.visibilidade_obras, 'publico')
    ) is true,
    'sobre', public.usuario_pode_ver_aba_perfil(
      p_user_id, coalesce(p.visibilidade_sobre, 'publico')
    ) is true,
    'diario', public.usuario_pode_ver_aba_perfil(
      p_user_id, coalesce(p.visibilidade_diario, 'publico')
    ) is true,
    'comunidade', public.usuario_pode_ver_aba_perfil(
      p_user_id, coalesce(p.visibilidade_comunidade, 'publico')
    ) is true,
    'biblioteca', public.usuario_pode_ver_aba_perfil(
      p_user_id, coalesce(p.visibilidade_biblioteca, 'somente_eu')
    ) is true,
    'atividades', public.usuario_pode_ver_aba_perfil(
      p_user_id, coalesce(p.visibilidade_atividades, 'seguidores')
    ) is true
  )
  -- A conta pode ainda não ter preferências. Nesse caso, usar os padrões.
  from (values (p_user_id)) as alvo(user_id)
  left join public.preferencias_privacidade p on p.user_id = alvo.user_id;
$$;

commit;
