-- Misiones diarias: frecuencia además del día de la semana
alter table public.mission_schedules add column frequency text not null default 'weekly' check (frequency in ('daily','weekly'));
