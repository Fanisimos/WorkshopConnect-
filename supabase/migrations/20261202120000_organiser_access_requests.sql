-- Students (e.g. staff who registered normally) can ask to become organisers.
-- Added 2026-12-02 after the developer asked whether sign-up should offer a
-- role choice: self-chosen roles are unsafe, so instead a student sends a
-- request and an ADMIN approves it with promote_to_organiser() in the SQL
-- editor. Nobody can approve through the app, so the role still never
-- comes from the client.

create type public.access_request_status as enum ('pending', 'approved', 'declined');

create table public.organiser_access_requests (
  -- one request per person; who it is comes from the session, never the client
  user_id     uuid primary key default auth.uid()
              references public.profiles (id) on delete cascade,
  reason      text not null check (char_length(btrim(reason)) between 10 and 500),
  status      public.access_request_status not null default 'pending',
  created_at  timestamptz not null default now(),
  decided_at  timestamptz
);

-- Privileges: students may only write the reason; status is admin-only.
revoke all on public.organiser_access_requests from anon, authenticated;
grant select on public.organiser_access_requests to authenticated;
grant insert (reason) on public.organiser_access_requests to authenticated;

alter table public.organiser_access_requests enable row level security;

create policy "access requests: user reads own"
  on public.organiser_access_requests for select to authenticated
  using (user_id = (select auth.uid()));

-- Only students ask (organisers already are), only for themselves, only pending.
create policy "access requests: student creates own"
  on public.organiser_access_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and not public.is_organiser()
  );

-- Promoting someone also closes their request (admin-only, as before).
create or replace function public.promote_to_organiser(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.profiles p
  set role = 'organiser'
  from auth.users u
  where u.id = p.id and lower(u.email) = lower(btrim(p_email))
  returning p.id into v_id;

  if v_id is null then
    raise exception 'No registered user with email %', p_email;
  end if;

  update public.organiser_access_requests
  set status = 'approved', decided_at = now()
  where user_id = v_id and status = 'pending';
end;
$$;

-- create or replace keeps existing grants, but restate them to be explicit.
revoke execute on function public.promote_to_organiser(text) from public, anon, authenticated;
grant execute on function public.promote_to_organiser(text) to service_role;
