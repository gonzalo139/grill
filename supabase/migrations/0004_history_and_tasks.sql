alter table public.conversations add column if not exists title text;

update public.conversations c set title = left(coalesce(
  (select m.content from public.messages m where m.conversation_id = c.id and m.role = 'user' order by m.created_at limit 1),
  'Conversación'), 60)
where c.title is null;

create table public.task_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  task_id text not null,
  inputs jsonb not null default '{}',
  output text not null default '',
  created_at timestamptz default now()
);
create index on public.task_runs (project_id, task_id, created_at desc);
alter table public.task_runs enable row level security;
create policy "own task runs" on public.task_runs for all using (
  project_id in (select id from public.projects where owner_id = auth.uid()));
