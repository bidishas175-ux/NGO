// FR1: sign-up, login, logout and "who am I".
import { Router } from 'express';
import { hashPassword, checkPassword, publicUser } from '../auth.js';
import { now } from '../db.js';
import { notify, bad } from '../lib.js';

export default function authRoutes(db) {
  const r = Router();

  r.get('/session', (req, res) => {
    const unread = req.user ? db.get('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', req.user.id).n : 0;
    res.json({ user: publicUser(req.user), unread });
  });

  r.post('/auth/register', (req, res) => {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const phone = String(b.phone || '').trim();
    const city = String(b.city || '').trim();
    const pw1 = String(b.password || '');
    const pw2 = String(b.password2 || '');
    // only these two roles can be picked on the sign-up form; staff and admin are set by the administrator
    const role = ['DONOR', 'VOLUNTEER'].includes(b.role) ? b.role : 'DONOR';
    const errors = [];
    if (!name || !email || !email.includes('@')) errors.push('Name and a valid email are required.');
    if (email && db.get('SELECT id FROM users WHERE email = ?', email)) errors.push('This email is already registered.');
    if (pw1.length < 6) errors.push('Password must have at least 6 characters.');
    if (pw1 !== pw2) errors.push('The two passwords do not match.');
    if (phone && !/^\d{10}$/.test(phone)) errors.push('Phone number must have 10 digits.');
    if (errors.length) return bad(res, errors);

    const info = db.run(
      'INSERT INTO users (name, email, password_hash, role, phone, city, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      name, email, hashPassword(pw1), role, phone, city, now(),
    );
    const id = Number(info.lastInsertRowid);
    notify(db, id, 'Welcome to NDMS. Your account is ready.', '/dashboard');
    req.session.uid = id;
    res.status(201).json({ user: publicUser(db.get('SELECT * FROM users WHERE id = ?', id)) });
  });

  r.post('/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const u = db.get('SELECT * FROM users WHERE email = ?', email);
    if (!u || !u.is_active || !checkPassword(req.body?.password || '', u.password_hash)) {
      return bad(res, 'Wrong email or password, or the account is inactive.');
    }
    req.session.regenerate(() => {
      req.session.uid = u.id;
      res.json({ user: publicUser(u) });
    });
  });

  r.post('/auth/logout', (req, res) => {
    req.session.destroy(() => res.json({ ok: true }));
  });

  return r;
}
