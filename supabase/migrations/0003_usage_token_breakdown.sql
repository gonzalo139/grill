-- Desglose de tokens por llamada. `amount` sigue siendo el total crudo (input + cache + output)
-- y es lo que usan los limites de plan.
alter table public.usage_events
  add column if not exists input_tokens int not null default 0,
  add column if not exists output_tokens int not null default 0,
  add column if not exists cache_write_tokens int not null default 0,
  add column if not exists cache_read_tokens int not null default 0,
  add column if not exists model text;
