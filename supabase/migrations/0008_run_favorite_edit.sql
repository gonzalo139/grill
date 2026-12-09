-- Biblioteca de resultados: favoritos y marca de edición manual.
alter table public.task_runs
  add column if not exists favorite boolean not null default false,
  add column if not exists edited_at timestamptz;
create index if not exists task_runs_project_created_idx on public.task_runs (project_id, created_at desc);
