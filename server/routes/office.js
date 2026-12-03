// FR12: a simple report, CSV export and user administration. (FR10 beneficiaries is designed in the SRS but not built in the prototype.)
import { Router } from 'express';
import { needRole } from '../auth.js';
import { rupees } from '../db.js';
import { withFigures, notify, bad, notFound, idOf } from '../lib.js';
import { ROLES } from '../../shared/labels.js';

const STAFF = needRole('STAFF', 'ADMIN');

export default function officeRoutes(db) {
  const r = Router();

  // ---- FR12 reports ----
  r.get('/reports', STAFF, (_req, res) => {
    const ok = "status = 'SUCCESS'";
    const byCampaign = db.all("SELECT * FROM campaigns WHERE status <> 'DRAFT' ORDER BY created_at DESC, id DESC").map((c) => withFigures(db, c));
    res.json({
      totals: {
        raised: rupees(db.get(`SELECT COALESCE(SUM(amount),0) AS s FROM donations WHERE ${ok}`).s),
        spent: rupees(db.get('SELECT COALESCE(SUM(amount),0) AS s FROM expenses').s),
        failed: db.get("SELECT COUNT(*) AS n FROM donations WHERE status = 'FAILED'").n,
      },
      byCampaign,
    });
  });

  r.get('/reports/donations.csv', STAFF, (_req, res) => {
    const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const lines = [['Receipt No', 'Date', 'Donor', 'Email', 'Campaign', 'Method', 'Amount (Rs)'].join(',')];
    for (const d of db.all(
      `SELECT d.*, u.name, u.email, c.title FROM donations d JOIN users u ON u.id = d.donor_id JOIN campaigns c ON c.id = d.campaign_id
       WHERE d.status = 'SUCCESS' ORDER BY d.created_at, d.id`,
    )) {
      const [y, m, day] = d.created_at.slice(0, 10).split('-');
      lines.push([d.receipt_no, `${day}-${m}-${y}`, d.name, d.email, d.title, d.method, rupees(d.amount).toFixed(2)].map(cell).join(','));
    }
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="ndms_donations.csv"');
    res.send(lines.join('\r\n') + '\r\n');
  });

  // ---- FR12 user administration ----
  r.get('/admin/users', needRole('ADMIN'), (_req, res) => {
    const rows = db.all(
      `SELECT u.*, COALESCE((SELECT SUM(amount) FROM donations WHERE donor_id = u.id AND status = 'SUCCESS'),0) AS given
       FROM users u ORDER BY CASE u.role WHEN 'ADMIN' THEN 0 WHEN 'DONOR' THEN 1 WHEN 'STAFF' THEN 2 ELSE 3 END, u.name`,
    );
    res.json(rows.map((u) => ({
      id: u.id, name: u.name, email: u.email, role: u.role, roleLabel: ROLES[u.role], isActive: !!u.is_active, given: rupees(u.given),
    })));
  });

  function target(req, res) {
    const u = db.get('SELECT * FROM users WHERE id = ?', idOf(req.params.id));
    if (!u) {
      notFound(res);
      return null;
    }
    if (u.id === req.user.id) {
      bad(res, 'You cannot change your own account here.');
      return null;
    }
    return u;
  }

  r.post('/admin/users/:id/toggle', needRole('ADMIN'), (req, res) => {
    const u = target(req, res);
    if (!u) return;
    db.run('UPDATE users SET is_active = ? WHERE id = ?', u.is_active ? 0 : 1, u.id);
    res.json({ message: `${u.name} is now ${u.is_active ? 'deactivated' : 'active'}.` });
  });

  r.post('/admin/users/:id/role', needRole('ADMIN'), (req, res) => {
    const u = target(req, res);
    if (!u) return;
    const role = req.body?.role;
    if (!ROLES[role]) return bad(res, 'Choose a valid role.');
    db.run('UPDATE users SET role = ? WHERE id = ?', role, u.id);
    notify(db, u.id, `Your role was changed to ${ROLES[role]}.`);
    res.json({ message: 'Role updated.' });
  });

  return r;
}
