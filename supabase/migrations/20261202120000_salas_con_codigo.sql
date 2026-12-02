-- Fase 5c: salas con código corto y aviso en tiempo real.

-- Código de sala: 5 letras y números sin los que se confunden (0/O, 1/I/L).
create function public.nuevo_codigo() returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 5);
$$;

alter table public.partidas add column codigo text not null unique default public.nuevo_codigo();

-- Buscar una sala por código para sentarse. Devuelve solo el id y solo si la sala está esperando
-- a alguien: no sirve para espiar partidas ajenas (la tabla sigue protegida por RLS).
create function public.buscar_sala(p_codigo text) returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.partidas
   where codigo = upper(trim(p_codigo)) and estado = 'esperando' and jugador1 is null
   limit 1;
$$;

revoke execute on function public.buscar_sala(text) from public, anon;
grant execute on function public.buscar_sala(text) to authenticated;
revoke execute on function public.nuevo_codigo() from public, anon, authenticated;
grant execute on function public.nuevo_codigo() to service_role;

-- Tiempo real: cada jugador recibe al instante los cambios de SU vista (RLS se respeta) y de sus
-- partidas (para saber cuándo se sentó el amigo).
alter publication supabase_realtime add table public.vistas, public.partidas;
