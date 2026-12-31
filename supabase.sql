create table if not exists public.gudang_data (
  id int primary key check (id = 1),
  data jsonb not null,
  versi int not null default 0
);
insert into public.gudang_data (id, data) values (1, '{}') on conflict (id) do nothing;
alter table public.gudang_data enable row level security;
revoke all on public.gudang_data from anon, authenticated;
grant select, update on public.gudang_data to service_role;
