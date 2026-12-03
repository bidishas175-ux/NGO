// FR1: sign-up and login (5 tests)
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, client, baseData, wipe } from './helpers.js';

let s;
before(async () => { s = await startServer(); });
after(async () => { await s.stop(); });
beforeEach(() => { wipe(s.db); baseData(s.db); });

test('register creates a donor and logs them in', async () => {
  const c = client(s.base);
  const r = await c.post('/auth/register', { name: 'Riya Paul', email: 'riya@x.com', phone: '9876543210', password: 'secret1', password2: 'secret1', role: 'DONOR' });
  assert.equal(r.status, 201);
  assert.equal(s.db.get("SELECT role FROM users WHERE email = 'riya@x.com'").role, 'DONOR');
  const me = await c.get('/session');
  assert.equal(me.data.user.email, 'riya@x.com');
});

test('register rejects an email that is already used', async () => {
  const r = await client(s.base).post('/auth/register', { name: 'D', email: 'donor@t.org', password: 'secret1', password2: 'secret1' });
  assert.equal(r.status, 400);
  assert.ok(r.data.errors.some((e) => e.includes('already registered')));
});

test('nobody can sign up as administrator', async () => {
  await client(s.base).post('/auth/register', { name: 'Hack Er', email: 'h@x.com', password: 'secret1', password2: 'secret1', role: 'ADMIN' });
  assert.equal(s.db.get("SELECT role FROM users WHERE email = 'h@x.com'").role, 'DONOR');
});

test('wrong password is refused', async () => {
  const r = await client(s.base).post('/auth/login', { email: 'donor@t.org', password: 'nope' });
  assert.equal(r.status, 400);
  assert.match(r.data.errors[0], /Wrong email or password/);
});

test('a deactivated user cannot log in', async () => {
  s.db.run("UPDATE users SET is_active = 0 WHERE email = 'donor@t.org'");
  const r = await client(s.base).post('/auth/login', { email: 'donor@t.org', password: 'pass1234' });
  assert.equal(r.status, 400);
  assert.match(r.data.errors[0], /Wrong email or password/);
});
