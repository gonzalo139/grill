alter table public.brain_profile add column if not exists graph jsonb, add column if not exists graph_at timestamptz;
