create extension if not exists vector;

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro','max','max_annual')),
  created_at timestamptz default now()
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

-- Cerebro: ficha estructurada + documentos con embeddings
create table brain_profile (
  project_id uuid primary key references projects on delete cascade,
  offer text, audience text, brand_voice text, competitors text, goals text,
  updated_at timestamptz default now()
);

create table brain_docs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  title text, content text not null,
  embedding vector(1024),
  created_at timestamptz default now()
);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  agent text not null,
  created_at timestamptz default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz default now()
);

-- Medicion de uso para limites por plan
create table usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  project_id uuid references projects on delete set null,
  kind text not null check (kind in ('tokens','credits')),
  amount int not null,
  created_at timestamptz default now()
);
create index on usage_events (user_id, created_at);

alter table profiles enable row level security;
alter table projects enable row level security;
alter table brain_profile enable row level security;
alter table brain_docs enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table usage_events enable row level security;

create policy "own profile" on profiles for all using (id = auth.uid());
create policy "own projects" on projects for all using (owner_id = auth.uid());
create policy "own brain" on brain_profile for all using (
  project_id in (select id from projects where owner_id = auth.uid()));
create policy "own docs" on brain_docs for all using (
  project_id in (select id from projects where owner_id = auth.uid()));
create policy "own convs" on conversations for all using (
  project_id in (select id from projects where owner_id = auth.uid()));
create policy "own msgs" on messages for all using (
  conversation_id in (select c.id from conversations c join projects p on p.id = c.project_id where p.owner_id = auth.uid()));
create policy "own usage read" on usage_events for select using (user_id = auth.uid());

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (id) values (new.id); return new; end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create policy "own usage insert" on usage_events for insert with check (user_id = auth.uid());
