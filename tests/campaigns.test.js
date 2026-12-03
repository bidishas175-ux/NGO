// FR2 campaign management, FR3 search, FR9 spending limit (5 tests)
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, client, baseData, wipe, pay } from './helpers.js';

let s;
let ids;
before(async () => { s = await startServer(); });
after(async () => { await s.stop(); });
beforeEach(() => { wipe(s.db); ids = baseData(s.db); });

const form = { title: 'Eye camp', category: 'HEALTH', summary: 'x', description: 'y', location: 'Kulpi', goal: '50000', startDate: '2026-12-01', endDate: '2027-01-31', status: 'OPEN' };

test('staff create a campaign', async () => {
  const c = client(s.base);
  await c.login('staff@t.org');
  const r = await c.post('/campaigns', form);
  assert.equal(r.status, 201);
  assert.ok(s.db.get("SELECT id FROM campaigns WHERE title = 'Eye camp'"));
});

test('an end date before the start date is refused', async () => {
  const c = client(s.base);
  await c.login('staff@t.org');
  const r = await c.post('/campaigns', { ...form, title: 'Bad', startDate: '2027-01-31', endDate: '2026-12-01' });
  assert.equal(r.status, 400);
  assert.equal(s.db.get("SELECT id FROM campaigns WHERE title = 'Bad'"), undefined);
});

test('donors cannot create campaigns', async () => {
  const c = client(s.base);
  await c.login('donor@t.org');
  assert.equal((await c.post('/campaigns', form)).status, 403);
});

test('search by word', async () => {
  const pub = client(s.base);
  const byWord = await pub.get('/campaigns?q=blank');
  assert.deepEqual(byWord.data.map((x) => x.title), ['Blankets']);
  const none = await pub.get('/campaigns?q=zzzz');
  assert.equal(none.data.length, 0);
});

test('spending can never go above the money raised', async () => {
  const d = client(s.base);
  await d.login('donor@t.org');
  await pay(d, ids.camp, '800');
  const st = client(s.base);
  await st.login('staff@t.org');
  const tooMuch = await st.post(`/campaigns/${ids.camp}/expenses`, { title: 'Blankets', amount: '900', spentOn: '2026-11-20' });
  assert.equal(tooMuch.status, 400);
  assert.equal(s.db.get('SELECT COUNT(*) AS n FROM expenses').n, 0);
  const fine = await st.post(`/campaigns/${ids.camp}/expenses`, { title: 'Blankets', amount: '700', spentOn: '2026-11-20' });
  assert.equal(fine.status, 201);
  assert.equal(s.db.get('SELECT SUM(amount) AS s FROM expenses').s, 70000);
});
