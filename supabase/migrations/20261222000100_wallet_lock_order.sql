-- Keep payment wallet locks in a consistent order.
begin;

create or replace function public.pay_booking(input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u public.users := private.require_active_user();
  bid uuid;
  b public.bookings;
  p public.payments;
  pw public.wallets;
  dw public.wallets;
  aw public.wallets;
  paid_time timestamptz := clock_timestamp();
begin
  perform private.check_auth_input(input, array['bookingId']);
  begin
    bid := private.auth_text(input, 'bookingId', 36)::uuid;
  exception when invalid_text_representation then
    raise sqlstate 'PT400' using message = 'Invalid booking ID';
  end;

  select * into b from public.bookings where id = bid for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Booking not found';
  end if;
  if b.passenger_id <> u.id then
    raise sqlstate 'PT403' using message = 'Only passenger can pay';
  end if;

  select * into p from public.payments where booking_id = b.id;
  if found then
    return jsonb_build_object('payment', private.payment_json(b));
  end if;

  if b.status <> 'COMPLETED' or b.fare_points is null or b.fee_points is null or b.driver_points is null then
    raise sqlstate 'PT409' using message = 'Booking not ready for payment';
  end if;

  -- Lock user wallets in the same order for every payment.
  perform private.ensure_user_wallet(least(b.passenger_id, b.driver_id));
  perform private.ensure_user_wallet(greatest(b.passenger_id, b.driver_id));
  select * into strict pw from public.wallets where user_id = b.passenger_id;
  select * into strict dw from public.wallets where user_id = b.driver_id;
  insert into public.wallets(kind) values ('APP') on conflict do nothing;
  select * into strict aw from public.wallets where kind = 'APP' for update;

  if pw.balance_points < b.fare_points then
    raise sqlstate 'PT409' using message = 'Insufficient balance';
  end if;

  insert into public.payments (booking_id, paid_at)
  values (b.id, paid_time)
  returning * into p;

  update public.wallets set balance_points = balance_points - b.fare_points where id = pw.id;
  insert into public.wallet_entries (wallet_id, payment_id, request_id, kind, delta_points, created_at)
  values (pw.id, p.id, null, 'RIDE_PAYMENT', -b.fare_points, paid_time);

  update public.wallets set balance_points = balance_points + b.driver_points where id = dw.id;
  insert into public.wallet_entries (wallet_id, payment_id, request_id, kind, delta_points, created_at)
  values (dw.id, p.id, null, 'DRIVER_INCOME', b.driver_points, paid_time);

  update public.wallets set balance_points = balance_points + b.fee_points where id = aw.id;
  insert into public.wallet_entries (wallet_id, payment_id, request_id, kind, delta_points, created_at)
  values (aw.id, p.id, null, 'APP_FEE', b.fee_points, paid_time);

  return jsonb_build_object('payment', private.payment_json(b));
end;
$$;

commit;
