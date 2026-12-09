-- Equipos: un proyecto puede compartirse con otras cuentas. El dueño (projects.owner_id) es el único que
-- gestiona miembros, renombra y borra; los miembros trabajan en el proyecto (Cerebro, chat, tareas, cola, Estudio, Panel).
create table public.project_members (
  project_id uuid not null references public.projects on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create table public.project_invites (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  email text not null check (email = lower(email)),
  invited_by uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  unique (project_id, email)
);
alter table public.project_members enable row level security;
alter table public.project_invites enable row level security;

-- ¿La persona actual es dueña o miembro? SECURITY DEFINER evita la recursión entre políticas.
create or replace function public.can_access_project(pid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.projects where id = pid and owner_id = auth.uid())
      or exists (select 1 from public.project_members where project_id = pid and user_id = auth.uid());
$$;
create or replace function public.can_access_project_text(t text) returns boolean
language sql security definer stable set search_path = public as $$
  select case when t ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then public.can_access_project(t::uuid) else false end;
$$;
create or replace function public.is_project_owner(pid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.projects where id = pid and owner_id = auth.uid());
$$;
revoke all on function public.can_access_project(uuid), public.can_access_project_text(text), public.is_project_owner(uuid) from public, anon;
grant execute on function public.can_access_project(uuid), public.can_access_project_text(text), public.is_project_owner(uuid) to authenticated;

-- Miembros: los ve el dueño y el propio miembro; el dueño los quita; cualquiera puede salir; entra quien tenga una invitación a su correo.
create policy "members: ver" on public.project_members for select using (user_id = auth.uid() or public.is_project_owner(project_id));
create policy "members: quitar o salir" on public.project_members for delete using (user_id = auth.uid() or public.is_project_owner(project_id));
create policy "members: aceptar invitación" on public.project_members for insert with check (
  user_id = auth.uid() and email = lower(auth.jwt() ->> 'email') and exists (
    select 1 from public.project_invites i where i.project_id = project_members.project_id and i.email = lower(auth.jwt() ->> 'email'))
);
create policy "invites: dueño y destinatario ven" on public.project_invites for select using (public.is_project_owner(project_id) or email = lower(auth.jwt() ->> 'email'));
create policy "invites: dueño crea" on public.project_invites for insert with check (public.is_project_owner(project_id) and invited_by = auth.uid());
create policy "invites: dueño o destinatario borran" on public.project_invites for delete using (public.is_project_owner(project_id) or email = lower(auth.jwt() ->> 'email'));

-- Proyectos: los miembros pueden verlos (solo el dueño modifica o borra)
create policy "member projects" on public.projects for select using (public.can_access_project(id));

-- Tablas del proyecto: acceso para dueño y miembros
drop policy "own docs" on public.brain_docs;
create policy "team docs" on public.brain_docs for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
drop policy "own brain" on public.brain_profile;
create policy "team brain" on public.brain_profile for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
drop policy "own convs" on public.conversations;
create policy "team convs" on public.conversations for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
drop policy "own msgs" on public.messages;
create policy "team msgs" on public.messages for all using (
  exists (select 1 from public.conversations c where c.id = messages.conversation_id and public.can_access_project(c.project_id))
) with check (
  exists (select 1 from public.conversations c where c.id = messages.conversation_id and public.can_access_project(c.project_id))
);
drop policy "own task runs" on public.task_runs;
create policy "team task runs" on public.task_runs for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
drop policy "own workflow runs" on public.workflow_runs;
create policy "team workflow runs" on public.workflow_runs for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
drop policy "own ad snapshots" on public.ad_snapshots;
create policy "team ad snapshots" on public.ad_snapshots for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
drop policy "own content items" on public.content_items;
create policy "team content items" on public.content_items for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
drop policy "own creatives" on public.creatives;
create policy "team creatives" on public.creatives for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

-- Storage: corrige las políticas de 0011 (allí "name" se resolvía como projects.name) y suma a los miembros
drop policy "creativos: leer los propios" on storage.objects;
drop policy "creativos: borrar los propios" on storage.objects;
drop policy "creativos: subir los propios" on storage.objects;
create policy "creativos: leer" on storage.objects for select to authenticated using (
  bucket_id = 'creativos' and public.can_access_project_text((storage.foldername(objects.name))[1]));
create policy "creativos: borrar" on storage.objects for delete to authenticated using (
  bucket_id = 'creativos' and public.can_access_project_text((storage.foldername(objects.name))[1]));
create policy "creativos: subir" on storage.objects for insert to authenticated with check (
  bucket_id = 'creativos' and public.can_access_project_text((storage.foldername(objects.name))[1]));
