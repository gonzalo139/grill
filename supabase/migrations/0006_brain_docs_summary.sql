alter table public.brain_docs add column if not exists summary text;
create index if not exists brain_docs_project_idx on public.brain_docs (project_id, created_at desc);
