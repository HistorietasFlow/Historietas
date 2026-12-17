begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
set local search_path = '';

-- A mesma projeção de cota atende ao RLS, às reservas e à gravação final.
create function historietas_privado.upload_storage_dentro_cota_usuario(
  p_usuario_id uuid,
  p_bucket_id text,
  p_nome text,
  p_tamanho_texto text,
  p_objeto_id uuid
)
returns boolean
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_prefixo_usuario text;
  v_tamanho_novo bigint;
  v_limite_arquivo bigint;
  v_limite_objetos_bucket bigint;
  v_objeto_anterior_encontrado boolean := false;
  v_bucket_anterior text;
  v_tamanho_anterior bigint := 0;
  v_bytes_globais bigint := 0;
  v_objetos_globais bigint := 0;
  v_bytes_usuario bigint := 0;
  v_objetos_usuario bigint := 0;
  v_objetos_bucket_usuario bigint := 0;
  v_bytes_globais_projetados bigint;
  v_objetos_globais_projetados bigint;
  v_bytes_usuario_projetados bigint;
  v_objetos_usuario_projetados bigint;
  v_objetos_bucket_projetados bigint;
  v_limite_bytes_global constant bigint := 700 * 1024 * 1024;
  v_limite_objetos_global constant bigint := 5000;
  v_limite_bytes_usuario constant bigint := 100 * 1024 * 1024;
  v_limite_objetos_usuario constant bigint := 100;
begin
  if p_usuario_id is null
    or p_bucket_id is null
    or p_bucket_id <> all (
      array['avatars', 'capas-obras', 'arquivos-obras']::text[]
    )
    or nullif(p_nome, '') is null
    or char_length(p_nome) > 1024
    or (storage.foldername(p_nome))[1] is distinct from p_usuario_id::text
  then
    return false;
  end if;

  select
    limites.limite_arquivo,
    limites.limite_objetos
  into
    v_limite_arquivo,
    v_limite_objetos_bucket
  from (
    values
      ('avatars'::text, 1::bigint * 1024 * 1024, 5::bigint),
      ('capas-obras'::text, 2::bigint * 1024 * 1024, 60::bigint),
      ('arquivos-obras'::text, 5::bigint * 1024 * 1024, 30::bigint)
  ) as limites(bucket_id, limite_arquivo, limite_objetos)
  where limites.bucket_id = p_bucket_id;

  -- A checagem prévia do Storage pode receber metadata sem size.
  -- Nesse caso usamos o tamanho máximo do bucket.
  if pg_catalog.pg_input_is_valid(
    coalesce(p_tamanho_texto, ''),
    'pg_catalog.int8'
  ) then
    v_tamanho_novo := p_tamanho_texto::bigint;
  else
    v_tamanho_novo := v_limite_arquivo;
  end if;

  if v_tamanho_novo < 0 or v_tamanho_novo > v_limite_arquivo then
    return false;
  end if;

  v_prefixo_usuario := p_usuario_id::text || '/%';

  -- Reservas e gravações definitivas do Storage usam a mesma trava.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('historietas:storage:cota:v1', 0)
  );

  -- Uma eventual escrita no caminho reservado nao pode diminuir a capacidade
  -- ainda comprometida antes da finalizacao. O namespace segue bloqueado.
  select greatest(v_tamanho_novo, coalesce(max(r.tamanho_reservado), 0))
    into v_tamanho_novo from historietas_privado.capitulo_uploads_pendentes r
    where p_bucket_id = 'arquivos-obras' and r.storage_path = p_nome
      and r.liberado_em is null and r.expira_em > statement_timestamp();

  if p_objeto_id is not null then
    select
      objeto.bucket_id,
      case
        when pg_catalog.pg_input_is_valid(
          coalesce(objeto.metadata->>'size', ''),
          'pg_catalog.int8'
        )
        then (objeto.metadata->>'size')::bigint
        else case objeto.bucket_id
          when 'avatars' then 1::bigint * 1024 * 1024
          when 'capas-obras' then 2::bigint * 1024 * 1024
          when 'capas-obras-privadas' then 2::bigint * 1024 * 1024
          when 'arquivos-obras' then 5::bigint * 1024 * 1024
        end
      end
    into v_bucket_anterior, v_tamanho_anterior
    from historietas_privado.objetos_storage_com_reservas() as objeto
    where objeto.id = p_objeto_id
      and objeto.bucket_id = any (
        array['avatars', 'capas-obras', 'capas-obras-privadas', 'arquivos-obras']::text[]
      )
      and objeto.name like v_prefixo_usuario
    limit 1;
  else
    -- O upsert do Storage começa como INSERT. Procurar também por bucket/nome
    -- permite contabilizar a substituição sem tratá-la como um objeto novo.
    select
      objeto.bucket_id,
      case
        when pg_catalog.pg_input_is_valid(
          coalesce(objeto.metadata->>'size', ''),
          'pg_catalog.int8'
        )
        then (objeto.metadata->>'size')::bigint
        else case objeto.bucket_id
          when 'avatars' then 1::bigint * 1024 * 1024
          when 'capas-obras' then 2::bigint * 1024 * 1024
          when 'capas-obras-privadas' then 2::bigint * 1024 * 1024
          when 'arquivos-obras' then 5::bigint * 1024 * 1024
        end
      end
    into v_bucket_anterior, v_tamanho_anterior
    from historietas_privado.objetos_storage_com_reservas() as objeto
    where objeto.bucket_id = p_bucket_id
      and objeto.name = p_nome
      and objeto.name like v_prefixo_usuario
    limit 1;
  end if;

  v_objeto_anterior_encontrado := found;

  select
    count(*)::bigint,
    coalesce(sum(
      case
        when pg_catalog.pg_input_is_valid(
          coalesce(objeto.metadata->>'size', ''),
          'pg_catalog.int8'
        )
        then (objeto.metadata->>'size')::bigint
        else case objeto.bucket_id
          when 'avatars' then 1::bigint * 1024 * 1024
          when 'capas-obras' then 2::bigint * 1024 * 1024
          when 'capas-obras-privadas' then 2::bigint * 1024 * 1024
          when 'arquivos-obras' then 5::bigint * 1024 * 1024
        end
      end
    ), 0)::bigint
  into v_objetos_globais, v_bytes_globais
  from historietas_privado.objetos_storage_com_reservas() as objeto
  where objeto.bucket_id = any (
    array['avatars', 'capas-obras', 'capas-obras-privadas', 'arquivos-obras']::text[]
  );

  select
    count(*)::bigint,
    coalesce(sum(
      case
        when pg_catalog.pg_input_is_valid(
          coalesce(objeto.metadata->>'size', ''),
          'pg_catalog.int8'
        )
        then (objeto.metadata->>'size')::bigint
        else case objeto.bucket_id
          when 'avatars' then 1::bigint * 1024 * 1024
          when 'capas-obras' then 2::bigint * 1024 * 1024
          when 'capas-obras-privadas' then 2::bigint * 1024 * 1024
          when 'arquivos-obras' then 5::bigint * 1024 * 1024
        end
      end
    ), 0)::bigint
  into v_objetos_usuario, v_bytes_usuario
  from historietas_privado.objetos_storage_com_reservas() as objeto
  where objeto.bucket_id = any (
      array['avatars', 'capas-obras', 'capas-obras-privadas', 'arquivos-obras']::text[]
    )
    and objeto.name like v_prefixo_usuario;

  select count(*)::bigint
  into v_objetos_bucket_usuario
  from historietas_privado.objetos_storage_com_reservas() as objeto
  where (objeto.bucket_id = p_bucket_id
    or (p_bucket_id = 'capas-obras' and objeto.bucket_id = 'capas-obras-privadas'))
    and objeto.name like v_prefixo_usuario;

  v_bytes_globais_projetados :=
    v_bytes_globais
    - case when v_objeto_anterior_encontrado then v_tamanho_anterior else 0 end
    + v_tamanho_novo;
  v_objetos_globais_projetados :=
    v_objetos_globais
    + case when v_objeto_anterior_encontrado then 0 else 1 end;

  v_bytes_usuario_projetados :=
    v_bytes_usuario
    - case when v_objeto_anterior_encontrado then v_tamanho_anterior else 0 end
    + v_tamanho_novo;
  v_objetos_usuario_projetados :=
    v_objetos_usuario
    + case when v_objeto_anterior_encontrado then 0 else 1 end;

  v_objetos_bucket_projetados :=
    v_objetos_bucket_usuario
    - case
        when v_objeto_anterior_encontrado
          and v_bucket_anterior = p_bucket_id
        then 1
        else 0
      end
    + 1;

  -- Se uma instalação já estiver acima de um teto, ainda permitimos apenas
  -- substituições que não aumentem o uso. Assim o usuário pode reduzir dados.
  if v_bytes_globais_projetados > v_limite_bytes_global
    and not (
      v_objeto_anterior_encontrado
      and v_bytes_globais_projetados <= v_bytes_globais
    )
  then
    return false;
  end if;

  if v_objetos_globais_projetados > v_limite_objetos_global
    and not (
      v_objeto_anterior_encontrado
      and v_objetos_globais_projetados <= v_objetos_globais
    )
  then
    return false;
  end if;

  if v_bytes_usuario_projetados > v_limite_bytes_usuario
    and not (
      v_objeto_anterior_encontrado
      and v_bytes_usuario_projetados <= v_bytes_usuario
    )
  then
    return false;
  end if;

  if v_objetos_usuario_projetados > v_limite_objetos_usuario
    and not (
      v_objeto_anterior_encontrado
      and v_objetos_usuario_projetados <= v_objetos_usuario
    )
  then
    return false;
  end if;

  if v_objetos_bucket_projetados > v_limite_objetos_bucket
    and not (
      v_objeto_anterior_encontrado
      and v_bucket_anterior = p_bucket_id
      and v_objetos_bucket_projetados <= v_objetos_bucket_usuario
    )
  then
    return false;
  end if;

  return true;
end;
$$;

alter function historietas_privado.upload_storage_dentro_cota_usuario(
  uuid, text, text, text, uuid
) owner to postgres;

revoke all on function historietas_privado.upload_storage_dentro_cota_usuario(
  uuid, text, text, text, uuid
) from public, anon, authenticated, service_role;

-- Preserva a assinatura, a identidade e os grants das políticas e das reservas.
create or replace function historietas_privado.upload_storage_dentro_cota(
  p_bucket_id text,
  p_nome text,
  p_tamanho_texto text,
  p_objeto_id uuid
)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select historietas_privado.upload_storage_dentro_cota_usuario(
    (select auth.uid()), p_bucket_id, p_nome, p_tamanho_texto, p_objeto_id
  );
$$;

create function historietas_privado.proteger_cota_commit_storage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_objeto_id uuid;
begin
  -- A admissão com RLS é desfeita antes da transferência. Na gravação final,
  -- o Storage usa a role de serviço e mantém em owner_id o dono autenticado.
  if current_setting('role', true) is distinct from 'service_role' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    v_objeto_id := old.id;
  end if;

  if not historietas_privado.upload_storage_dentro_cota_usuario(
    new.owner_id::uuid, new.bucket_id, new.name, new.metadata->>'size', v_objeto_id
  ) then
    raise exception using errcode = '42501', message = 'Cota do Storage excedida.';
  end if;

  return new;
end;
$$;

alter function historietas_privado.proteger_cota_commit_storage() owner to postgres;

revoke all on function historietas_privado.proteger_cota_commit_storage()
from public, anon, authenticated, service_role;

create trigger proteger_cota_commit_storage
before insert or update of bucket_id, name, metadata on storage.objects
for each row
when (
  new.owner_id is not null
  and new.bucket_id in ('avatars', 'capas-obras', 'arquivos-obras')
)
execute function historietas_privado.proteger_cota_commit_storage();

commit;
