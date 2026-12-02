-- Fix: al actualizar pro_tastings el trigger fallaba con
-- record "new" has no field "tasting_id" (la PK es "id").
-- Ejecutar en SQL Editor de Supabase.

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
      null;
  end;

  return coalesce(NEW, OLD);
end;
$$;
