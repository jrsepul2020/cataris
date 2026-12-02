-- Realtime (broadcast) + recuperar enlace de grupo sin regenerarlo
-- Ejecutar en SQL Editor de Supabase.

-- -----------------------------------------------------------------------------
-- 1) Guardar el join token en claro (solo accesible vía RPC admin SECURITY DEFINER)
--    Así cualquier dispositivo admin puede mostrar el mismo QR/enlace.
-- -----------------------------------------------------------------------------
alter table public.pro_tastings
  add column if not exists join_token text;

comment on column public.pro_tastings.join_token is
  'Token de unión en claro; solo se expone con RPCs admin. El hash sigue usándose para lookup.';

-- Al emitir enlace: guardar también el token recuperable
create or replace function public.pro_admin_issue_join_link(p_admin_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
  v_token text;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;
  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  v_token := public.pro_new_token();
  update public.pro_tastings
  set
    join_token_hash = public.pro_hash_token(v_token),
    join_token = v_token,
    updated_at = now()
  where id = v_tasting.id;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'join_token', v_token
  );
end;
$$;

grant execute on function public.pro_admin_issue_join_link(text) to anon, authenticated;

create or replace function public.pro_admin_issue_join_link_by_pin(
  p_pin text,
  p_tasting_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
  v_token text;
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

  v_token := public.pro_new_token();
  update public.pro_tastings
  set
    join_token_hash = public.pro_hash_token(v_token),
    join_token = v_token,
    updated_at = now()
  where id = v_tasting.id;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'join_token', v_token
  );
end;
$$;

grant execute on function public.pro_admin_issue_join_link_by_pin(text, uuid)
  to anon, authenticated;

-- Recuperar el enlace actual SIN rotarlo
create or replace function public.pro_admin_get_join_link(p_admin_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_tasting public.pro_tastings%rowtype;
begin
  if not public.pro_token_ok(p_admin_token) then
    raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001';
  end if;
  v_hash := public.pro_hash_token(p_admin_token);
  select * into v_tasting from public.pro_tastings where admin_token_hash = v_hash;
  if not found then raise exception 'ADMIN_TOKEN_INVALID' using errcode = 'P0001'; end if;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'has_join_link', (v_tasting.join_token_hash is not null),
    'join_token', v_tasting.join_token,
    'recoverable', (v_tasting.join_token is not null)
  );
end;
$$;

grant execute on function public.pro_admin_get_join_link(text) to anon, authenticated;

create or replace function public.pro_admin_get_join_link_by_pin(
  p_pin text,
  p_tasting_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tasting public.pro_tastings%rowtype;
begin
  perform public.pro_assert_admin_pin(p_pin);
  select * into v_tasting from public.pro_tastings where id = p_tasting_id;
  if not found then raise exception 'TASTING_NOT_FOUND' using errcode = 'P0001'; end if;

  return jsonb_build_object(
    'tasting_id', v_tasting.id,
    'name', v_tasting.name,
    'has_join_link', (v_tasting.join_token_hash is not null),
    'join_token', v_tasting.join_token,
    'recoverable', (v_tasting.join_token is not null)
  );
end;
$$;

grant execute on function public.pro_admin_get_join_link_by_pin(text, uuid)
  to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2) Broadcast Realtime al cambiar puntuaciones / participantes / estado cata
--    No hace falta abrir RLS: se usa realtime.send (canal público por tasting_id).
-- -----------------------------------------------------------------------------
create or replace function public.pro_broadcast_tasting_change()
returns trigger
language plpgsql
security definer
set search_path = public, realtime
as $$
declare
  v_tasting_id uuid;
  v_topic text;
begin
  -- pro_tastings usa "id"; el resto usa "tasting_id"
  if TG_TABLE_NAME = 'pro_tastings' then
    v_tasting_id := coalesce(NEW.id, OLD.id);
  else
    v_tasting_id := coalesce(NEW.tasting_id, OLD.tasting_id);
  end if;
  if v_tasting_id is null then
    return coalesce(NEW, OLD);
  end if;

  v_topic := 'pro_tasting:' || v_tasting_id::text;

  begin
    perform realtime.send(
      jsonb_build_object(
        'table', TG_TABLE_NAME,
        'op', TG_OP,
        'tasting_id', v_tasting_id
      ),
      'tasting_changed',
      v_topic,
      false
    );
  exception
    when others then
      -- No tumbar la escritura si Realtime no está disponible
      null;
  end;

  return coalesce(NEW, OLD);
end;
$$;

drop trigger if exists pro_scores_broadcast on public.pro_scores;
create trigger pro_scores_broadcast
  after insert or update or delete on public.pro_scores
  for each row execute function public.pro_broadcast_tasting_change();

drop trigger if exists pro_participants_broadcast on public.pro_participants;
create trigger pro_participants_broadcast
  after insert or update or delete on public.pro_participants
  for each row execute function public.pro_broadcast_tasting_change();

drop trigger if exists pro_tastings_broadcast on public.pro_tastings;
create trigger pro_tastings_broadcast
  after update on public.pro_tastings
  for each row execute function public.pro_broadcast_tasting_change();

drop trigger if exists pro_tasting_samples_broadcast on public.pro_tasting_samples;
create trigger pro_tasting_samples_broadcast
  after insert or update or delete on public.pro_tasting_samples
  for each row execute function public.pro_broadcast_tasting_change();

-- Al crear cata con enlace abierto, guardar también join_token recuperable
create or replace function public.pro_create_tasting(
  p_pin text,
  p_name text,
  p_sample_ids uuid[],
  p_participant_names text[] default '{}'::text[],
  p_tasting_kind text default 'mixed',
  p_open_join boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_expected text;
  v_tasting_id uuid;
  v_admin_token text;
  v_admin_hash text;
  v_join_token text;
  v_join_hash text;
  v_names text[];
  v_kind text;
  v_i int;
  v_token text;
  v_participants jsonb := '[]'::jsonb;
  v_part_id uuid;
begin
  if p_pin is null or p_pin !~ '^\d{4}$' then
    raise exception 'PIN_REQUIRED' using errcode = 'P0001';
  end if;

  select value into v_expected from public.pro_config where key = 'admin_pin_hash';
  if v_expected is null
     or public.pro_hash_token(p_pin) is distinct from v_expected then
    raise exception 'PIN_INVALID' using errcode = 'P0001';
  end if;

  if p_name is null or length(trim(p_name)) < 3 then
    raise exception 'NAME_INVALID' using errcode = 'P0001';
  end if;

  v_kind := coalesce(nullif(trim(p_tasting_kind), ''), 'mixed');
  if v_kind not in ('mixed', 'pro', 'party') then
    raise exception 'KIND_INVALID' using errcode = 'P0001';
  end if;

  if p_sample_ids is null or cardinality(p_sample_ids) < 1 or cardinality(p_sample_ids) > 30 then
    raise exception 'SAMPLES_REQUIRED' using errcode = 'P0001';
  end if;

  if (
    select count(distinct x) from unnest(p_sample_ids) as t(x)
  ) <> cardinality(p_sample_ids) then
    raise exception 'SAMPLES_DUPLICATE' using errcode = 'P0001';
  end if;

  if (
    select count(*) from public.samples s where s.id = any (p_sample_ids)
  ) <> cardinality(p_sample_ids) then
    raise exception 'SAMPLES_NOT_FOUND' using errcode = 'P0001';
  end if;

  v_names := array(
    select trim(n) from unnest(coalesce(p_participant_names, '{}'::text[])) as n
    where length(trim(n)) > 0
  );

  if not coalesce(p_open_join, false) and cardinality(v_names) < 1 then
    raise exception 'PARTICIPANTS_REQUIRED' using errcode = 'P0001';
  end if;

  if cardinality(v_names) > 50 then
    raise exception 'PARTICIPANTS_REQUIRED' using errcode = 'P0001';
  end if;

  v_admin_token := public.pro_new_token();
  v_admin_hash := public.pro_hash_token(v_admin_token);

  if coalesce(p_open_join, true) then
    v_join_token := public.pro_new_token();
    v_join_hash := public.pro_hash_token(v_join_token);
  else
    v_join_token := null;
    v_join_hash := null;
  end if;

  insert into public.pro_tastings (
    name, status, admin_token_hash, tasting_kind, join_token_hash, join_token
  )
  values (trim(p_name), 'open', v_admin_hash, v_kind, v_join_hash, v_join_token)
  returning id into v_tasting_id;

  for v_i in 1 .. cardinality(p_sample_ids) loop
    insert into public.pro_tasting_samples (tasting_id, sample_id, sort_order)
    values (v_tasting_id, p_sample_ids[v_i], v_i);
  end loop;

  if cardinality(v_names) >= 1 then
    for v_i in 1 .. cardinality(v_names) loop
      v_token := public.pro_new_token();
      insert into public.pro_participants (
        tasting_id, display_name, access_token_hash, sort_order, taster_mode
      )
      values (
        v_tasting_id,
        v_names[v_i],
        public.pro_hash_token(v_token),
        v_i,
        case v_kind
          when 'pro' then 'pro'
          when 'party' then 'amateur'
          else null
        end
      )
      returning id into v_part_id;

      v_participants := v_participants || jsonb_build_array(
        jsonb_build_object(
          'id', v_part_id,
          'display_name', v_names[v_i],
          'sort_order', v_i,
          'access_token', v_token
        )
      );
    end loop;
  end if;

  return jsonb_build_object(
    'tasting_id', v_tasting_id,
    'name', trim(p_name),
    'status', 'open',
    'tasting_kind', v_kind,
    'admin_token', v_admin_token,
    'join_token', v_join_token,
    'open_join', coalesce(p_open_join, true),
    'participants', v_participants,
    'sample_ids', to_jsonb(p_sample_ids)
  );
end;
$$;

grant execute on function public.pro_create_tasting(text, text, uuid[], text[], text, boolean)
  to anon, authenticated;
