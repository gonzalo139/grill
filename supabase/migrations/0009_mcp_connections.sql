-- Conexiones a servidores MCP (por usuario). Los tokens se guardan cifrados (AES-256-GCM) desde la app.
create table if not exists public.mcp_connections (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  client_id text not null,
  token_endpoint text not null,
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, provider)
);
alter table public.mcp_connections enable row level security;
create policy "own mcp connections" on public.mcp_connections for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Estado temporal del flujo OAuth (PKCE). Se borra al completar o vence a los 15 minutos.
create table if not exists public.mcp_oauth_states (
  state text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  verifier text not null,
  client_id text not null,
  token_endpoint text not null,
  redirect_uri text not null,
  created_at timestamptz not null default now()
);
alter table public.mcp_oauth_states enable row level security;
create policy "own mcp oauth states" on public.mcp_oauth_states for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
