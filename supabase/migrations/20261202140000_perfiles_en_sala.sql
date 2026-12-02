-- Fase 5d: cada jugador se presenta en la sala (nombre y personaje) para que el otro lo vea en la
-- mesa y oiga su voz. Solo puede escribir su propio lado, y solo datos válidos.
alter table public.partidas add column perfil0 jsonb, add column perfil1 jsonb;

create function public.presentarme(p_partida uuid, p_nombre text, p_retrato text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil jsonb;
begin
  if p_retrato not in ('tanguero', 'realeza', 'boxeador', 'boxeadora', 'cajetilla', 'maestra', 'estibador', 'cientifica') then
    raise exception 'Personaje inválido';
  end if;
  v_perfil := jsonb_build_object('nombre', left(trim(coalesce(p_nombre, '')), 20), 'retrato', p_retrato);
  update public.partidas set perfil0 = v_perfil where id = p_partida and jugador0 = (select auth.uid());
  update public.partidas set perfil1 = v_perfil where id = p_partida and jugador1 = (select auth.uid());
end;
$$;

revoke execute on function public.presentarme(uuid, text, text) from public, anon;
grant execute on function public.presentarme(uuid, text, text) to authenticated;
