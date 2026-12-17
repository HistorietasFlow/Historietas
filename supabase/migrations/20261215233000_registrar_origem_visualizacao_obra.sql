begin;
set local lock_timeout = '5s';
set local search_path = '';

alter table public.obra_visualizacoes_unicas
  add column origem text,
  add constraint obra_visualizacoes_unicas_origem_valida
    check (origem in ('explorar', 'biblioteca'));

comment on column public.obra_visualizacoes_unicas.origem is
  'Categoria da primeira visualização contabilizada. NULL indica origem não identificada.';

create or replace function public.registrar_visualizacao_obra(
  p_obra_id uuid,
  p_chave_visitante text,
  p_origem text
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_total integer := 0;
  v_inseridas integer := 0;
  v_permitida_minuto boolean := false;
  v_permitida_dia boolean := false;
begin
  if p_obra_id is null
    or p_chave_visitante is null
    or p_chave_visitante !~ '^[0-9a-f]{64}$'
  then
    raise exception using
      errcode = '22023',
      message = 'Parâmetros inválidos para registrar a visualização.';
  end if;

  select coalesce(obra.visualizacoes, 0)
  into v_total
  from public.obras as obra
  where obra.id = p_obra_id
    and coalesce(obra.publicado, false) = true
  limit 1;

  if not found then
    return 0;
  end if;

  select resultado.permitido
  into v_permitida_minuto
  from historietas_privado.consumir_limite_requisicao(
    'visualizacao:minuto',
    p_chave_visitante,
    60,
    60,
    60
  ) as resultado;

  if not coalesce(v_permitida_minuto, false) then
    return v_total;
  end if;

  select resultado.permitido
  into v_permitida_dia
  from historietas_privado.consumir_limite_requisicao(
    'visualizacao:dia',
    p_chave_visitante,
    500,
    86400,
    0
  ) as resultado;

  if not coalesce(v_permitida_dia, false) then
    return v_total;
  end if;

  insert into public.obra_visualizacoes_unicas (
    obra_id,
    chave_visitante,
    dia,
    origem
  )
  values (
    p_obra_id,
    'servidor:' || p_chave_visitante,
    current_date,
    case when p_origem in ('explorar', 'biblioteca') then p_origem end
  )
  on conflict (obra_id, chave_visitante, dia) do nothing;

  get diagnostics v_inseridas = row_count;

  if v_inseridas = 0 then
    return v_total;
  end if;

  update public.obras as obra
  set visualizacoes = coalesce(obra.visualizacoes, 0) + 1
  where obra.id = p_obra_id
    and coalesce(obra.publicado, false) = true
  returning coalesce(obra.visualizacoes, 0)
  into v_total;

  return coalesce(v_total, 0);
end;
$$;

alter function public.registrar_visualizacao_obra(uuid, text, text)
owner to postgres;

revoke all on function public.registrar_visualizacao_obra(uuid, text, text)
from public, anon, authenticated, service_role;

grant execute on function public.registrar_visualizacao_obra(uuid, text, text)
to service_role;

comment on function public.registrar_visualizacao_obra(uuid, text, text) is
  'Registra a primeira visualização do dia e a categoria de origem. Entrada exclusiva do servidor.';

-- Mantém a assinatura usada pelas versões já implantadas e pelos acessos sem origem.
create or replace function public.registrar_visualizacao_obra(
  p_obra_id uuid,
  p_chave_visitante text
)
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  select public.registrar_visualizacao_obra(p_obra_id, p_chave_visitante, null::text);
$$;

commit;
