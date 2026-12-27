-- =============================================================================
-- Garaje Virtual — Esquema inicial para Supabase (PostgreSQL + RLS + Storage)
-- Pega todo este archivo en: Supabase Dashboard -> SQL Editor -> New query -> Run
-- =============================================================================

-- Extensión para generar UUIDs seguros
create extension if not exists pgcrypto;

-- =============================================================================
-- 1. TABLA: vehicles
-- =============================================================================
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  brand text not null check (char_length(trim(brand)) > 0),
  model text not null check (char_length(trim(model)) > 0),
  year integer not null check (year between 1900 and 2100),
  vehicle_type text not null default 'sedan'
    check (vehicle_type in ('sedan', 'suv', 'pickup', 'hatchback', 'moto')),
  mileage integer not null default 0 check (mileage >= 0),
  photo_url text,
  -- Campos opcionales con valores por defecto para conservar las funciones actuales de la UI
  plate text not null default '',
  color text not null default '',
  reminders jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_vehicles_user_id on public.vehicles(user_id);

-- =============================================================================
-- 2. TABLA: maintenance_logs
-- =============================================================================
create table if not exists public.maintenance_logs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  service_type text not null check (char_length(trim(service_type)) > 0),
  service_date date not null default current_date,
  mileage integer not null default 0 check (mileage >= 0),
  cost_usd numeric(12, 2) not null default 0 check (cost_usd >= 0),
  workshop text not null default '',
  notes text not null default '',
  photo_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_maintenance_logs_vehicle_date
  on public.maintenance_logs(vehicle_id, service_date desc);
create index if not exists idx_maintenance_logs_user_id
  on public.maintenance_logs(user_id);

-- =============================================================================
-- 3. TABLA: vehicle_specs_cache (lectura pública, escritura solo vía servidor/Edge Function)
-- =============================================================================
create table if not exists public.vehicle_specs_cache (
  id uuid primary key default gen_random_uuid(),
  brand text not null check (char_length(trim(brand)) > 0),
  model text not null check (char_length(trim(model)) > 0),
  year integer not null check (year between 1900 and 2100),
  specs_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_vehicle_specs_cache_unique
  on public.vehicle_specs_cache(lower(trim(brand)), lower(trim(model)), year);

-- Actualiza updated_at automáticamente en vehicle_specs_cache
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_vehicle_specs_cache_updated_at on public.vehicle_specs_cache;
create trigger trg_vehicle_specs_cache_updated_at
  before update on public.vehicle_specs_cache
  for each row
  execute function public.set_updated_at();

-- =============================================================================
-- 4. SEGURIDAD: ROW LEVEL SECURITY (RLS)
-- =============================================================================
alter table public.vehicles enable row level security;
alter table public.maintenance_logs enable row level security;
alter table public.vehicle_specs_cache enable row level security;

-- Políticas para vehicles (cada usuario solo ve, crea, edita y borra los suyos)
drop policy if exists "vehicles_select_own" on public.vehicles;
create policy "vehicles_select_own"
  on public.vehicles for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "vehicles_insert_own" on public.vehicles;
create policy "vehicles_insert_own"
  on public.vehicles for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "vehicles_update_own" on public.vehicles;
create policy "vehicles_update_own"
  on public.vehicles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "vehicles_delete_own" on public.vehicles;
create policy "vehicles_delete_own"
  on public.vehicles for delete
  to authenticated
  using (auth.uid() = user_id);

-- Políticas para maintenance_logs (cada usuario solo gestiona los suyos y en sus propios vehículos)
drop policy if exists "maintenance_logs_select_own" on public.maintenance_logs;
create policy "maintenance_logs_select_own"
  on public.maintenance_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "maintenance_logs_insert_own" on public.maintenance_logs;
create policy "maintenance_logs_insert_own"
  on public.maintenance_logs for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and v.user_id = auth.uid()
    )
  );

drop policy if exists "maintenance_logs_update_own" on public.maintenance_logs;
create policy "maintenance_logs_update_own"
  on public.maintenance_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id and v.user_id = auth.uid()
    )
  );

drop policy if exists "maintenance_logs_delete_own" on public.maintenance_logs;
create policy "maintenance_logs_delete_own"
  on public.maintenance_logs for delete
  to authenticated
  using (auth.uid() = user_id);

-- Políticas para vehicle_specs_cache (lectura pública; escritura reservada a service_role / Edge Functions)
drop policy if exists "vehicle_specs_cache_public_read" on public.vehicle_specs_cache;
create policy "vehicle_specs_cache_public_read"
  on public.vehicle_specs_cache for select
  to anon, authenticated
  using (true);

-- =============================================================================
-- 5. STORAGE: Bucket "vehiculos-fotos" y sus políticas RLS
-- Convención de rutas usadas por la app: <user_id>/vehicles/<archivo> y <user_id>/services/<archivo>
-- =============================================================================

-- Crea el bucket solo si aún no existe (si ya lo creaste en el Dashboard, no lo modifica)
insert into storage.buckets (id, name, public)
values ('vehiculos-fotos', 'vehiculos-fotos', false)
on conflict (id) do nothing;

-- Limpieza segura para que el script pueda ejecutarse varias veces sin error
drop policy if exists "vehiculos_fotos_select_own" on storage.objects;
drop policy if exists "vehiculos_fotos_insert_own" on storage.objects;
drop policy if exists "vehiculos_fotos_update_own" on storage.objects;
drop policy if exists "vehiculos_fotos_delete_own" on storage.objects;

-- Ver únicamente las fotos dentro de la carpeta del propio usuario (<user_id>/...)
create policy "vehiculos_fotos_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'vehiculos-fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Subir únicamente a la carpeta del propio usuario (<user_id>/...)
create policy "vehiculos_fotos_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'vehiculos-fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Actualizar/reemplazar únicamente archivos propios
create policy "vehiculos_fotos_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'vehiculos-fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'vehiculos-fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Eliminar únicamente archivos propios
create policy "vehiculos_fotos_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'vehiculos-fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- NOTA OPCIONAL:
-- Si en el futuro creas enlaces públicos del Pasaporte Vehicular accesibles sin login,
-- marca el bucket "vehiculos-fotos" como Public en Dashboard -> Storage y reemplaza
-- la política "vehiculos_fotos_select_own" por lectura pública en ese bucket.
-- Mientras tanto, la app usa URLs firmadas privadas para mayor seguridad.
