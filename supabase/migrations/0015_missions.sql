-- Misiones: trabajo en equipo de los agentes, a pedido o programado. Cada corrida guarda la conversación entre agentes (trace).
create table public.mission_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  template text not null,
  source text not null default 'manual' check (source in ('manual','auto')),
  status text not null default 'running' check (status in ('running','done','error')),
  step text not null default '',
  report text not null default '',
  trace jsonb not null default '[]',
  drafts int not null default 0,
  cost_usd numeric not null default 0,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index on public.mission_runs (project_id, created_at desc);
alter table public.mission_runs enable row level security;
create policy "team mission runs" on public.mission_runs for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

-- Programación semanal: la gestiona el dueño del proyecto; el consumo se carga a su plan.
create table public.mission_schedules (
  project_id uuid not null references public.projects on delete cascade,
  template text not null,
  user_id uuid not null references auth.users on delete cascade,
  weekday smallint not null default 1 check (weekday between 0 and 6),
  enabled boolean not null default true,
  last_run_at timestamptz,
  primary key (project_id, template)
);
alter table public.mission_schedules enable row level security;
create policy "owner mission schedules" on public.mission_schedules for all using (public.is_project_owner(project_id) and user_id = auth.uid()) with check (public.is_project_owner(project_id) and user_id = auth.uid());
