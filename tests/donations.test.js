// FR4 donations through the sandbox gateway and FR5 receipts (9 tests)
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, client, baseData, wipe, pay, addUser } from './helpers.js';

let s;
let ids;
before(async () => { s = await startServer(); });
after(async () => { await s.stop(); });
beforeEach(() => { wipe(s.db); ids = baseData(s.db); });

const raised = () => s.db.get("SELECT COALESCE(SUM(amount),0) AS s FROM donations WHERE campaign_id = ? AND status = 'SUCCESS'", ids.camp).s / 100;

test('a successful payment gives a receipt and an alert', async () => {
  const c = client(s.base);
  await c.login('donor@t.org');
  const d = await pay(c, ids.camp, '500');
  assert.equal(d.data.status, 'SUCCESS');
  assert.match(d.data.receiptNo, /^NDMS\/2026-27\/\d{5}$/);
  assert.equal(raised(), 500);
  assert.ok(s.db.get('SELECT id FROM notifications WHERE user_id = ? AND text LIKE ?', ids.donor, `%${d.data.receiptNo}%`));
});

test('a failed payment adds nothing', async () => {
  const c = client(s.base);
  await c.login('donor@t.org');
  const d = await pay(c, ids.camp, '500', 'fail');
  assert.equal(d.data.status, 'FAILED');
  assert.equal(d.data.receiptNo, null);
  assert.equal(raised(), 0);
});

test('amounts outside Rs 10 to Rs 5,00,000 are refused', async () => {
  const c = client(s.base);
  await c.login('donor@t.org');
  for (const amount of ['5', 'abc', '600000']) {
    const r = await c.post(`/campaigns/${ids.camp}/donations`, { amount });
    assert.equal(r.status, 400);
  }
  assert.equal(s.db.get('SELECT COUNT(*) AS n FROM donations').n, 0);
});

test('a closed campaign takes no donations', async () => {
  s.db.run("UPDATE campaigns SET status = 'CLOSED' WHERE id = ?", ids.camp);
  const c = client(s.base);
  await c.login('donor@t.org');
  const r = await c.post(`/campaigns/${ids.camp}/donations`, { amount: '500' });
  assert.equal(r.status, 400);
  assert.equal(s.db.get('SELECT COUNT(*) AS n FROM donations').n, 0);
});

test('the same payment cannot be confirmed twice', async () => {
  const c = client(s.base);
  await c.login('donor@t.org');
  const d = await pay(c, ids.camp, '500');
  await c.post(`/donations/${d.data.id}/pay`, { outcome: 'success' });
  assert.equal(s.db.get('SELECT COUNT(*) AS n FROM donations WHERE receipt_no IS NOT NULL').n, 1);
});

test('reaching the goal alerts the staff', async () => {
  const c = client(s.base);
  await c.login('donor@t.org');
  await pay(c, ids.camp, '1000');
  assert.ok(s.db.get("SELECT id FROM notifications WHERE user_id = ? AND text LIKE 'Goal reached%'", ids.staff));
});

test('staff accounts cannot donate', async () => {
  const c = client(s.base);
  await c.login('staff@t.org');
  const r = await c.post(`/campaigns/${ids.camp}/donations`, { amount: '500' });
  assert.equal(r.status, 403);
});

test('a receipt is visible only to its donor and to staff', async () => {
  const c = client(s.base);
  await c.login('donor@t.org');
  const d = await pay(c, ids.camp, '500');
  addUser(s.db, 'other@t.org', 'DONOR');
  const other = client(s.base);
  await other.login('other@t.org');
  assert.equal((await other.get(`/receipts/${d.data.id}`)).status, 403);
  const staff = client(s.base);
  await staff.login('staff@t.org');
  assert.equal((await staff.get(`/receipts/${d.data.id}`)).status, 200);
});

test('anyone can check a receipt number', async () => {
  const c = client(s.base);
  await c.login('donor@t.org');
  const d = await pay(c, ids.camp, '500');
  const pub = client(s.base);
  const good = await pub.get(`/verify?no=${encodeURIComponent(d.data.receiptNo)}`);
  assert.equal(good.data.found.receiptNo, d.data.receiptNo);
  const fake = await pub.get(`/verify?no=${encodeURIComponent('NDMS/2026-27/99999')}`);
  assert.equal(fake.data.found, null);
});
