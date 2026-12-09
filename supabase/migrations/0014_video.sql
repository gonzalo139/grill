-- Videos generados: duración y bucket más grande (50 MB).
alter table public.creatives add column if not exists seconds int;
update storage.buckets set file_size_limit = 52428800 where id = creativos;
