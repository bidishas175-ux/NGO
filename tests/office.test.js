// FR7/FR8 pledges and pickups, FR12 reports and user admin (6 tests)
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, client, baseData, wipe, pay, shift } from './helpers.js';

let s;
let ids;
before(async () => { s = await startServer(); });
after(async () => { await s.stop(); });
beforeEach(() => { wipe(s.db); ids = baseData(s.db); });

test('full pledge flow: pledge, schedule, collect', async () => {
  const when = shift(3);
  const donor = client(s.base);
  await donor.login('donor@t.org');
  const made = await donor.post('/pledges', { itemType: 'BOOKS', quantity: '20', pickupAddress: '45 GT Road, Howrah', preferredDate: when });
  assert.equal(made.status, 201);
  const staff = client(s.base);
  await staff.login('staff@t.org');
  await staff.post(`/staff/pledges/${made.data.id}/schedule`, { volunteerId: ids.vol, pickupDate: when });
  assert.equal(s.db.get('SELECT status FROM pledges').status, 'SCHEDULED');
  const vol = client(s.base);
  await vol.login('vol@t.org');
  await vol.post(`/volunteer/pickups/${made.data.id}/collected`);
  assert.equal(s.db.get('SELECT status FROM pledges').status, 'COLLECTED');
});

test('a pickup date in the past is refused', async () => {
  const donor = client(s.base);
  await donor.login('donor@t.org');
  const r = await donor.post('/pledges', { itemType: 'BOOKS', quantity: '20', pickupAddress: '45 GT Road, Howrah', preferredDate: '2020-01-01' });
  assert.equal(r.status, 400);
  assert.equal(s.db.get('SELECT COUNT(*) AS n FROM pledges').n, 0);
});

test('CSV export lists successful donations', async () => {
  const donor = client(s.base);
  await donor.login('donor@t.org');
  const d = await pay(donor, ids.camp, '500');
  const st = client(s.base);
  await st.login('staff@t.org');
  const r = await st.get('/reports/donations.csv');
  assert.equal(r.status, 200);
  assert.ok(r.type.startsWith('text/csv'));
  assert.ok(r.data.includes(d.data.receiptNo));
});

test('donors cannot open reports', async () => {
  const donor = client(s.base);
  await donor.login('donor@t.org');
  assert.equal((await donor.get('/reports')).status, 403);
});

test('admin deactivates an account and changes a role', async () => {
  const a = client(s.base);
  await a.login('admin@t.org');
  await a.post(`/admin/users/${ids.donor}/toggle`);
  assert.equal(s.db.get('SELECT is_active FROM users WHERE id = ?', ids.donor).is_active, 0);
  await a.post(`/admin/users/${ids.vol}/role`, { role: 'STAFF' });
  assert.equal(s.db.get('SELECT role FROM users WHERE id = ?', ids.vol).role, 'STAFF');
});

test('staff cannot manage user accounts', async () => {
  const st = client(s.base);
  await st.login('staff@t.org');
  assert.equal((await st.get('/admin/users')).status, 403);
});
