-- Fase 5e: cuenta optativa. Una fila por cuenta con mail: el jugador (nombre, personaje, reverso
-- y estadísticas). Cada uno lee y escribe solo la suya; las sesiones anónimas (del online) no.
create table public.cuentas (
  usuario uuid primary key references auth.users (id) on delete cascade,
  perfil jsonb not null check (jsonb_typeof(perfil) = 'object' and pg_column_size(perfil) < 8000),
  actualizada timestamptz not null default now()
);

alter table public.cuentas enable row level security;

create policy "leo mi cuenta" on public.cuentas for select to authenticated
  using (usuario = (select auth.uid()) and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, true));

create policy "creo mi cuenta" on public.cuentas for insert to authenticated
  with check (usuario = (select auth.uid()) and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, true));

create policy "actualizo mi cuenta" on public.cuentas for update to authenticated
  using (usuario = (select auth.uid()) and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, true))
  with check (usuario = (select auth.uid()));

revoke all on public.cuentas from anon;
