create table public.workflow_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  workflow_id text not null,
  created_at timestamptz default now()
);
create index on public.workflow_runs (project_id, created_at desc);
alter table public.workflow_runs enable row level security;
create policy "own workflow runs" on public.workflow_runs for all using (
  project_id in (select id from public.projects where owner_id = auth.uid()));

alter table public.task_runs
  add column if not exists workflow_run_id uuid references public.workflow_runs on delete cascade,
  add column if not exists step int;
create index on public.task_runs (workflow_run_id, step);
