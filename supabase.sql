create table if not exists public.inventori (
  id int primary key check (id = 1),
  data jsonb not null,
  versi int not null default 0
);
insert into public.inventori (id, data) values (1, '{"items":[],"tx":[],"log":[]}')
  on conflict (id) do nothing;

alter table public.inventori enable row level security;
revoke all on public.inventori from anon, authenticated;
grant select, update on public.inventori to service_role;
