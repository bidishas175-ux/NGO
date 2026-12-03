// Test setup: a fresh temp database and the API on a random free port for every test file.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb, today, now } from '../server/db.js';
import { createApp } from '../server/app.js';
import { hashPassword } from '../server/auth.js';

export async function startServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ndms-test-'));
  const db = openDb(path.join(dir, 'test.db'));
  const server = createApp(db).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  return {
    db,
    base,
    async stop() {
      await new Promise((r) => server.close(r));
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

// a tiny browser: keeps the session cookie between calls
export function client(base) {
  let cookie = '';
  async function call(method, url, body) {
    const res = await fetch(base + url, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : await res.text();
    return { status: res.status, type, data };
  }
  return {
    get: (u) => call('GET', u),
    post: (u, b = {}) => call('POST', u, b),
    put: (u, b = {}) => call('PUT', u, b),
    async login(email, password = 'pass1234') {
      const r = await call('POST', '/auth/login', { email, password });
      if (r.status !== 200) throw new Error(`login failed for ${email}`);
      return r;
    },
    logout: () => call('POST', '/auth/logout', {}),
  };
}

export function addUser(db, email, role, password = 'pass1234') {
  const name = email.split('@')[0].replace(/^./, (c) => c.toUpperCase());
  return Number(db.run('INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)',
    name, email, hashPassword(password), role, now()).lastInsertRowid);
}

const shift = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return today(d);
};
export { shift };

// the same starting point as the old Django test base class
export function baseData(db) {
  const ids = {
    admin: addUser(db, 'admin@t.org', 'ADMIN'),
    staff: addUser(db, 'staff@t.org', 'STAFF'),
    vol: addUser(db, 'vol@t.org', 'VOLUNTEER'),
    donor: addUser(db, 'donor@t.org', 'DONOR'),
  };
  ids.camp = Number(db.run(
    `INSERT INTO campaigns (title, category, summary, description, location, goal, start_date, end_date, status, created_by, created_at)
     VALUES ('Blankets', 'RELIEF', 's', 'd', 'Gosaba', 100000, ?, ?, 'OPEN', ?, ?)`,
    shift(-5), shift(30), ids.staff, now(),
  ).lastInsertRowid);
  return ids;
}

export function wipe(db) {
  db.exec(`DELETE FROM notifications; DELETE FROM distributions; DELETE FROM expenses; DELETE FROM pledges;
           DELETE FROM donations; DELETE FROM beneficiaries; DELETE FROM campaigns; DELETE FROM users;`);
}

// donate and then answer the sandbox gateway, like the donor does in the browser
export async function pay(c, campId, amount = '500', outcome = 'success') {
  const made = await c.post(`/campaigns/${campId}/donations`, { amount, method: 'UPI' });
  if (made.status !== 201) return made;
  return c.post(`/donations/${made.data.id}/pay`, { outcome });
}
