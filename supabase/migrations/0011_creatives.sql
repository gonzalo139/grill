-- Imágenes generadas (Nano Banana). El archivo vive en Storage (bucket privado); aquí se guarda el registro.
create table public.creatives (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  kind text not null default 'image' check (kind in ('image','video')),
  prompt text not null,
  final_prompt text,
  aspect text,
  model text not null,
  path text not null,
  mime text not null default 'image/png',
  created_at timestamptz not null default now()
);
create index on public.creatives (project_id, created_at desc);
alter table public.creatives enable row level security;
create policy "own creatives" on public.creatives for all using (
  exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
) with check (
  exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
);

insert into storage.buckets (id, name, public, file_size_limit)
values ('creativos', 'creativos', false, 15728640)
on conflict (id) do nothing;

-- Las rutas son <project_id>/<archivo>; solo el dueño del proyecto lee y borra.
create policy "creativos: leer los propios" on storage.objects for select to authenticated using (
  bucket_id = 'creativos' and exists (select 1 from public.projects p where p.id::text = (storage.foldername(name))[1] and p.owner_id = auth.uid())
);
create policy "creativos: borrar los propios" on storage.objects for delete to authenticated using (
  bucket_id = 'creativos' and exists (select 1 from public.projects p where p.id::text = (storage.foldername(name))[1] and p.owner_id = auth.uid())
);
create policy "creativos: subir los propios" on storage.objects for insert to authenticated with check (
  bucket_id = 'creativos' and exists (select 1 from public.projects p where p.id::text = (storage.foldername(name))[1] and p.owner_id = auth.uid())
);
