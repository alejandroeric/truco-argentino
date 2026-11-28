-- Fase 5b: partidas online. El partido completo (cartas de los dos y semilla de la mezcla) vive en
-- una tabla que NADIE puede leer desde la app: solo la función "partida" del servidor (service role).
-- Cada jugador lee su propia vista (lo que ve desde su silla) y las partidas en las que juega.
-- Ningún jugador puede escribir directo: toda jugada pasa por la función, que la valida con el motor.

create table public.partidas (
  id uuid primary key default gen_random_uuid(),
  jugador0 uuid not null references auth.users (id) on delete cascade,
  jugador1 uuid references auth.users (id) on delete cascade,
  config jsonb not null,
  estado text not null default 'esperando' check (estado in ('esperando', 'jugando', 'terminada')),
  version integer not null default 0,
  creada timestamptz not null default now(),
  actualizada timestamptz not null default now(),
  check (jugador1 is null or jugador1 <> jugador0)
);

create table public.partidas_secreto (
  partida_id uuid primary key references public.partidas (id) on delete cascade,
  estado jsonb not null
);

create table public.vistas (
  partida_id uuid not null references public.partidas (id) on delete cascade,
  silla smallint not null check (silla in (0, 1)),
  jugador uuid not null references auth.users (id) on delete cascade,
  vista jsonb not null,
  version integer not null,
  primary key (partida_id, silla)
);

create index vistas_jugador on public.vistas (jugador);
create index partidas_jugador0 on public.partidas (jugador0);
create index partidas_jugador1 on public.partidas (jugador1);

alter table public.partidas enable row level security;
alter table public.partidas_secreto enable row level security;
alter table public.vistas enable row level security;

-- Cada uno ve las partidas en las que juega.
create policy "ver mis partidas" on public.partidas
  for select to authenticated
  using ((select auth.uid()) in (jugador0, jugador1));

-- Cada uno ve SOLO su vista (nunca la del otro, que tiene sus cartas).
create policy "ver mi vista" on public.vistas
  for select to authenticated
  using (jugador = (select auth.uid()));

-- partidas_secreto: sin políticas = nadie la lee desde la app. Además, se le quitan los permisos.
revoke all on public.partidas_secreto from anon, authenticated;
-- Nadie escribe directo en ninguna de las tres.
revoke insert, update, delete on public.partidas, public.vistas from anon, authenticated;

-- Guardar una jugada de una sola vez (todo o nada) y solo si nadie jugó en el medio: si la versión
-- no es la esperada, no guarda nada y devuelve false. Solo la usa la función del servidor.
create function public.guardar_jugada(
  p_partida uuid,
  p_version_esperada integer,
  p_estado jsonb,
  p_estado_partida text,
  p_vista0 jsonb,
  p_vista1 jsonb
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_nueva integer;
  v_j0 uuid;
  v_j1 uuid;
begin
  update public.partidas
     set version = version + 1, estado = p_estado_partida, actualizada = now()
   where id = p_partida and version = p_version_esperada
  returning version, jugador0, jugador1 into v_nueva, v_j0, v_j1;
  if not found then
    return false;
  end if;
  insert into public.partidas_secreto (partida_id, estado) values (p_partida, p_estado)
    on conflict (partida_id) do update set estado = excluded.estado;
  insert into public.vistas (partida_id, silla, jugador, vista, version) values
    (p_partida, 0, v_j0, p_vista0, v_nueva),
    (p_partida, 1, v_j1, p_vista1, v_nueva)
    on conflict (partida_id, silla) do update set vista = excluded.vista, version = excluded.version, jugador = excluded.jugador;
  return true;
end;
$$;

revoke execute on function public.guardar_jugada(uuid, integer, jsonb, text, jsonb, jsonb) from public, anon, authenticated;
