create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.admin_emails (
  email text primary key,
  created_at timestamptz not null default now()
);
grant all on public.admin_emails to service_role;
alter table public.admin_emails enable row level security;

create or replace function public.grant_admin_on_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is not null and new.email_confirmed_at is not null
     and exists (select 1 from public.admin_emails a where lower(a.email) = lower(new.email)) then
    insert into public.user_roles (user_id, role) values (new.id, 'admin')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.grant_admin_on_signup() from public, anon, authenticated;

create trigger grant_admin_on_signup
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.grant_admin_on_signup();

create table public.site_visits (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  ip text,
  country text,
  path text not null default '/',
  referrer text,
  user_agent text,
  device text
);
create index site_visits_created_at_idx on public.site_visits (created_at desc);
grant select, delete on public.site_visits to authenticated;
grant all on public.site_visits to service_role;
alter table public.site_visits enable row level security;
create policy "Admins read visits" on public.site_visits
  for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete visits" on public.site_visits
  for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

grant select, delete on public.applications to authenticated;
create policy "Admins read applications" on public.applications
  for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete applications" on public.applications
  for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.visit_summary()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'total', (select count(*) from public.site_visits),
    'today', (select count(*) from public.site_visits where created_at >= date_trunc('day', now())),
    'last7', (select count(*) from public.site_visits where created_at >= now() - interval '7 days'),
    'unique_ips', (select count(distinct ip) from public.site_visits),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object('day', to_char(s.d, 'YYYY-MM-DD'), 'visits', s.c) order by s.d), '[]'::jsonb)
      from (
        select g.d, (select count(*) from public.site_visits v where v.created_at >= g.d and v.created_at < g.d + interval '1 day') as c
        from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') as g(d)
      ) s
    ),
    'countries', (
      select coalesce(jsonb_agg(jsonb_build_object('name', s.country, 'visits', s.c) order by s.c desc), '[]'::jsonb)
      from (
        select coalesce(country, 'Unknown') as country, count(*) as c
        from public.site_visits group by 1 order by 2 desc limit 8
      ) s
    )
  )
$$;
revoke execute on function public.visit_summary() from public, anon;
grant execute on function public.visit_summary() to authenticated, service_role;