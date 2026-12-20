import { createClient } from 'npm:@supabase/supabase-js@2.117.2';
import webpush from 'npm:web-push@3.6.7';
import { bookingNotifications } from '../../../shared/booking-notifications.ts';

Deno.serve(async request => {
  const secret = Deno.env.get('BOOKING_PUSH_SECRET');
  if (!secret || request.method !== 'POST' || request.headers.get('x-booking-secret') !== secret)
    return new Response(null, { status: 403 });
  const { record } = await request.json();
  const message = bookingNotifications[record.kind as keyof typeof bookingNotifications];
  if (!message?.path) return new Response(null, { status: 400 });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await db.from('booking_push_devices')
    .select('endpoint,p256dh,auth_key,users!inner(status)')
    .eq('owner_id', record.recipient_id).eq('users.status', 'ACTIVE');
  if (error) return new Response(null, { status: 500 });
  const results = await Promise.allSettled(data.map(async device => {
    // Only contact known browser push services. Never follow a redirect to another host.
    const url = new URL(device.endpoint);
    if (url.protocol !== 'https:' || url.port || url.username || url.password ||
        !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(url.hostname))
      throw new Error('Invalid push service');
    const details = webpush.generateRequestDetails({
      endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth_key },
    }, JSON.stringify({ ...message, tag: record.id }), {
      TTL: 300, urgency: 'high',
      vapidDetails: {
        subject: Deno.env.get('VAPID_SUBJECT')!, publicKey: Deno.env.get('VAPID_PUBLIC_KEY')!,
        privateKey: Deno.env.get('VAPID_PRIVATE_KEY')!,
      },
    });
    const response = await fetch(url, { method: 'POST', headers: details.headers,
      body: details.body, redirect: 'error', signal: AbortSignal.timeout(8000) });
    await response.body?.cancel();
    if (response.status === 404 || response.status === 410)
      await db.from('booking_push_devices').delete().eq('endpoint', device.endpoint);
    else if (!response.ok) throw new Error('Push failed');
  }));
  const failed = results.filter(result => result.status === 'rejected').length;
  return Response.json({ failed }, { status: failed ? 502 : 200 });
});
