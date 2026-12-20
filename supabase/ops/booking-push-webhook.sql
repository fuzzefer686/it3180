-- Run once on it3180 after reviewing the booking_notifications migration.
-- The corresponding Edge Function secret must already be set in Vault.
begin;
create extension if not exists pg_net with schema extensions;
do $$
begin
  if not exists(select from vault.secrets where name = 'booking_push_secret') then
    raise exception 'Missing booking_push_secret in Vault';
  end if;
end $$;

create function private.send_booking_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare token text;
begin
  select decrypted_secret into strict token from vault.decrypted_secrets
    where name = 'booking_push_secret';
  perform net.http_post(
    url := 'https://wrvcvxirfwxgkaranlgk.supabase.co/functions/v1/booking-push',
    headers := jsonb_build_object('Content-Type','application/json','x-booking-secret',token),
    body := jsonb_build_object('record',to_jsonb(new)),
    timeout_milliseconds := 15000
  );
  return new;
exception when others then
  -- A push outage should not roll back the booking.
  raise warning 'Booking push unavailable (%)', sqlstate;
  return new;
end $$;
revoke all on function private.send_booking_push() from public, anon, authenticated, service_role;
create trigger send_booking_push after insert on public.booking_notifications
  for each row execute function private.send_booking_push();
commit;
