-- Cuentas publicitarias conectadas por API directa (por usuario y proveedor). El secreto va cifrado desde la app.
create table if not exists public.ad_connections (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  account_id text,
  account_name text,
  currency text,
  secret text not null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, provider)
);
alter table public.ad_connections enable row level security;
create policy "own ad connections" on public.ad_connections for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Instantáneas del Panel: datos normalizados de una cuenta en un período, y el análisis de Dante.
create table if not exists public.ad_snapshots (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  provider text not null,
  account_id text,
  date_from date not null,
  date_to date not null,
  data jsonb not null,
  analysis text,
  created_at timestamptz not null default now()
);
create index if not exists ad_snapshots_project_idx on public.ad_snapshots (project_id, provider, created_at desc);
alter table public.ad_snapshots enable row level security;
create policy "own ad snapshots" on public.ad_snapshots for all
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));
