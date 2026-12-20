-- One event per successful transition. Delivery runs asynchronously after commit.
create table public.booking_notifications (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  recipient_id uuid not null references public.users(id) on delete cascade,
  kind text not null check (kind in ('WAITING','CONFIRMED')),
  created_at timestamptz not null default now(),
  unique (booking_id, kind)
);
alter table public.booking_notifications enable row level security;
revoke all on public.booking_notifications from public, anon, authenticated;
grant select on public.booking_notifications to authenticated;
create policy own_notifications on public.booking_notifications for select to authenticated
  using (recipient_id = (select auth.uid()));

create function private.notify_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.status = 'WAITING' then
    insert into public.booking_notifications(booking_id,recipient_id,kind)
      values(new.id,new.driver_id,'WAITING') on conflict do nothing;
  elsif tg_op = 'UPDATE' and old.status = 'WAITING' and new.status = 'CONFIRMED' then
    insert into public.booking_notifications(booking_id,recipient_id,kind)
      values(new.id,new.passenger_id,'CONFIRMED') on conflict do nothing;
  end if;
  return new;
end $$;
revoke all on function private.notify_booking() from public, anon, authenticated;
create trigger booking_notification after insert or update of status on public.bookings
  for each row execute function private.notify_booking();

do $$
begin
  if exists (select from pg_publication where pubname='supabase_realtime' and not puballtables) then
    alter publication supabase_realtime add table public.booking_notifications;
  end if;
end $$;

create table public.booking_push_devices (
  endpoint text primary key check (length(endpoint) between 20 and 2048),
  owner_id uuid not null references public.users(id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth_key text not null check (auth_key ~ '^[A-Za-z0-9_-]{22}$')
);
create index booking_push_owner on public.booking_push_devices(owner_id);
alter table public.booking_push_devices enable row level security;
revoke all on public.booking_push_devices from public, anon, authenticated;
grant select,delete on public.booking_push_devices to service_role;

create function public.register_booking_push(input jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if not exists(select from public.users where id=uid and status='ACTIVE') then
    raise exception 'Account unavailable' using errcode='PT403';
  end if;
  insert into public.booking_push_devices(endpoint,owner_id,p256dh,auth_key)
    values(input->>'endpoint',uid,input->'keys'->>'p256dh',input->'keys'->>'auth')
    on conflict(endpoint) do update set owner_id=uid, p256dh=excluded.p256dh, auth_key=excluded.auth_key
      where booking_push_devices.owner_id=uid;
  if not found then raise exception 'Device already registered' using errcode='PT409'; end if;
end $$;
revoke all on function public.register_booking_push(jsonb) from public, anon;
grant execute on function public.register_booking_push(jsonb) to authenticated;
grant select(id,status) on public.users to service_role;

create function public.unregister_booking_push(input jsonb) returns void
language sql security definer set search_path = '' as $$
  delete from public.booking_push_devices where owner_id=auth.uid() and endpoint=input->>'endpoint';
$$;
revoke all on function public.unregister_booking_push(jsonb) from public, anon;
grant execute on function public.unregister_booking_push(jsonb) to authenticated;
