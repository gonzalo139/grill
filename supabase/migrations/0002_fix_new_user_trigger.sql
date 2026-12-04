-- Corrige "Database error saving new user": la funcion necesita search_path y schema explicitos.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (id) values (new.id); return new; end $$;
