import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { localSupabaseClients } from '../../scripts/local-supabase';
import { removeLocalProfiles } from '../fixtures/local-database';

const { admin, url, publicKey, options } = localSupabaseClients();
const client = createClient(url, publicKey, options);
const anonymous = createClient(url, publicKey, options);
let uid: string | undefined;
beforeAll(async () => {
  const credentials = { email: `trip-${crypto.randomUUID()}@integration.example`, password: 'LocalTrip!2026' };
  const created = await admin.auth.admin.createUser({ ...credentials, email_confirm: true });
  if (created.error) throw created.error;
  uid = created.data.user.id;
  const login = await client.auth.signInWithPassword(credentials);
  if (login.error) throw login.error;
});
afterAll(async () => {
  await client.auth.signOut();
  if (uid) {
    removeLocalProfiles([uid]);
    const result = await admin.auth.admin.deleteUser(uid);
    if (result.error) throw result.error;
  }
});
describe('Quyền API Trip qua Supabase local', () => {
  it('người chưa đăng nhập không gọi RPC chuyến', async () => {
    const result = await anonymous.rpc('list_trips', { input: {} });
    expect(result.error?.code).toBe('42501');
  });
  it('người đăng nhập ACTIVE đọc qua RLS nhưng không ghi trực tiếp bảng trips', async () => {
    expect((await client.from('trips').select('id')).error).toBeNull();
    expect((await client.from('trips').insert({ driver_id: uid, status: 'COMPLETED' })).error?.code).toBe('42501');
  });
  it('client không được gọi hàm lưu route hoặc giả uid để kiểm tra quyền', async () => {
    expect((await client.rpc('save_trip_route', { actor_id: uid, input: {}, calculated: {} })).error?.code).toBe('42501');
    expect((await client.rpc('check_trip_access', { actor_id: uid, require_driver: true })).error?.code).toBe('42501');
  });
});

it('Edge chỉ lấy được thiết bị của tài khoản ACTIVE, người dùng không đọc được khóa', async () => {
  const input = { endpoint: 'https://fcm.googleapis.com/fcm/send/' + crypto.randomUUID(),
    keys: { p256dh: 'a'.repeat(87), auth: 'b'.repeat(22) } };
  expect((await anonymous.rpc('register_booking_push', { input })).error?.code).toBe('42501');
  expect((await client.rpc('register_booking_push', { input })).error).toBeNull();
  expect((await client.from('booking_push_devices').select('*')).error?.code).toBe('42501');
  const devices = () => admin.from('booking_push_devices')
    .select('endpoint,p256dh,auth_key,users!inner(status)')
    .eq('owner_id', uid!).eq('users.status', 'ACTIVE');
  const result = await devices();
  expect(result.error).toBeNull();
  expect(result.data).toMatchObject([{ endpoint: input.endpoint }]);
  expect((await client.rpc('unregister_booking_push', { input })).error).toBeNull();
  expect((await devices()).data).toEqual([]);
});
