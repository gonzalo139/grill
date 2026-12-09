-- Cola de contenido para redes: borradores -> listas -> aprobadas -> publicadas. Brío no publica solo: avisa y entrega la pieza lista.
create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  title text not null,
  network text not null default 'instagram',
  format text not null default 'post',
  caption text not null default '',
  hashtags text not null default '',
  notes text not null default '',
  status text not null default 'borrador' check (status in ('borrador','lista','aprobada','publicada')),
  scheduled_at timestamptz,
  published_at timestamptz,
  creative_id uuid references public.creatives on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.content_items (project_id, status, scheduled_at);
alter table public.content_items enable row level security;
create policy "own content items" on public.content_items for all using (
  exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
) with check (
  exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
);
