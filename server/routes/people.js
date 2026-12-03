// FR6 dashboards, FR7 item pledges, FR8 volunteer pickups, FR11 alerts.
import { Router } from 'express';
import { needLogin, needRole, isStaff } from '../auth.js';
import { isDate, rupees, now, today } from '../db.js';
import { withFigures, notify, staffIds, prettyDate, bad, notFound, idOf } from '../lib.js';
import { ITEMS, PLEDGE_STATUSES, METHODS, DONATION_STATUSES } from '../../shared/labels.js';

function pledgeShape(p) {
  return {
    id: p.id,
    itemType: p.item_type,
    itemLabel: ITEMS[p.item_type],
    quantity: p.quantity,
    description: p.description,
    pickupAddress: p.pickup_address,
    preferredDate: p.preferred_date,
    pickupDate: p.pickup_date,
    status: p.status,
    statusLabel: PLEDGE_STATUSES[p.status],
    createdAt: p.created_at,
    campaignTitle: p.campaign_title || null,
    donorName: p.donor_name,
    donorPhone: p.donor_phone,
    volunteerName: p.volunteer_name || null,
  };
}

const PLEDGE_SQL = `SELECT p.*, c.title AS campaign_title, d.name AS donor_name, d.phone AS donor_phone, v.name AS volunteer_name
  FROM pledges p JOIN users d ON d.id = p.donor_id LEFT JOIN campaigns c ON c.id = p.campaign_id LEFT JOIN users v ON v.id = p.volunteer_id`;

export default function peopleRoutes(db) {
  const r = Router();

  // FR6: one dashboard address, the content depends on the role
  r.get('/dashboard', needLogin, (req, res) => {
    const u = req.user;
    if (u.role === 'VOLUNTEER') return res.json({ kind: 'volunteer' });
    if (isStaff(u)) {
      const ok = "status = 'SUCCESS'";
      const t = today();
      return res.json({
        kind: 'staff',
        campaigns: db.all('SELECT * FROM campaigns ORDER BY created_at DESC, id DESC').map((c) => withFigures(db, c)),
        pendingPledges: db.get("SELECT COUNT(*) AS n FROM pledges WHERE status = 'PLEDGED'").n,
        today: rupees(db.get(`SELECT COALESCE(SUM(amount),0) AS s FROM donations WHERE ${ok} AND substr(created_at,1,10) = ?`, t).s),
        month: rupees(db.get(`SELECT COALESCE(SUM(amount),0) AS s FROM donations WHERE ${ok} AND substr(created_at,1,7) = ?`, t.slice(0, 7)).s)
      });
    }
    const mine = db.all(
      `SELECT d.*, c.title AS campaign_title FROM donations d JOIN campaigns c ON c.id = d.campaign_id
       WHERE d.donor_id = ? ORDER BY d.created_at DESC, d.id DESC LIMIT 20`, u.id,
    );
    const totals = db.get(
      `SELECT COALESCE(SUM(amount),0) AS s, COUNT(*) AS n, COUNT(DISTINCT campaign_id) AS c
       FROM donations WHERE donor_id = ? AND status = 'SUCCESS'`, u.id,
    );
    res.json({
      kind: 'donor',
      total: rupees(totals.s),
      count: totals.n,
      campaignsBacked: totals.c,
      donations: mine.map((d) => ({
        id: d.id, createdAt: d.created_at, campaignId: d.campaign_id, campaignTitle: d.campaign_title,
        methodLabel: METHODS[d.method], status: d.status, statusLabel: DONATION_STATUSES[d.status],
        amount: rupees(d.amount), receiptNo: d.receipt_no,
      })),
      pledges: db.all(`${PLEDGE_SQL} WHERE p.donor_id = ? ORDER BY p.created_at DESC, p.id DESC LIMIT 10`, u.id).map(pledgeShape),
    });
  });

  // FR11 alerts
  r.get('/notifications', needLogin, (req, res) => {
    res.json(db.all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 40', req.user.id)
      .map((n) => ({ id: n.id, text: n.text, link: n.link, isRead: !!n.is_read, createdAt: n.created_at })));
  });

  r.post('/notifications/read', needLogin, (req, res) => {
    db.run('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', req.user.id);
    res.json({ ok: true });
  });

  // FR7: a donor offers goods for pickup
  r.post('/pledges', needRole('DONOR'), (req, res) => {
    const b = req.body || {};
    const qty = String(b.quantity ?? '');
    const address = String(b.pickupAddress || '').trim();
    const errors = [];
    if (!ITEMS[b.itemType]) errors.push('Choose what you are donating.');
    if (!/^\d+$/.test(qty) || Number(qty) < 1 || Number(qty) > 1000) errors.push('Quantity must be a whole number from 1 to 1000.');
    if (!isDate(b.preferredDate) || b.preferredDate < today()) errors.push('Pick a pickup date from today onwards.');
    if (address.length < 10) errors.push('Enter the full pickup address.');
    if (errors.length) return bad(res, errors);
    const camp = db.get('SELECT id FROM campaigns WHERE id = ?', idOf(b.campaignId));
    const info = db.run(
      `INSERT INTO pledges (donor_id, campaign_id, item_type, quantity, description, pickup_address, preferred_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      req.user.id, camp ? camp.id : null, b.itemType, Number(qty), String(b.description || '').slice(0, 160), address, b.preferredDate, now(),
    );
    for (const s of staffIds(db)) {
      notify(db, s, `New in-kind pledge: ${qty} x ${ITEMS[b.itemType]} from ${req.user.name}.`, '/staff/pledges');
    }
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  // FR8: staff assign a volunteer and a date
  r.get('/staff/pledges', needRole('STAFF', 'ADMIN'), (_req, res) => {
    res.json({
      pledges: db.all(`${PLEDGE_SQL} ORDER BY p.created_at DESC, p.id DESC`).map(pledgeShape),
      volunteers: db.all("SELECT id, name FROM users WHERE role = 'VOLUNTEER' AND is_active = 1 ORDER BY name"),
    });
  });

  r.post('/staff/pledges/:id/schedule', needRole('STAFF', 'ADMIN'), (req, res) => {
    const p = db.get('SELECT * FROM pledges WHERE id = ?', idOf(req.params.id));
    if (!p) return notFound(res);
    const vol = db.get("SELECT * FROM users WHERE id = ? AND role = 'VOLUNTEER'", idOf(req.body?.volunteerId));
    const when = String(req.body?.pickupDate || '');
    if (!vol || !isDate(when)) return bad(res, 'Choose a volunteer and a pickup date.');
    db.run("UPDATE pledges SET volunteer_id = ?, pickup_date = ?, status = 'SCHEDULED' WHERE id = ?", vol.id, when, p.id);
    notify(db, p.donor_id, `Pickup for your ${ITEMS[p.item_type].toLowerCase()} is on ${prettyDate(when)}.`, '/dashboard');
    notify(db, vol.id, `New pickup assigned on ${prettyDate(when)}: ${p.pickup_address}.`, '/volunteer');
    res.json({ ok: true });
  });

  r.get('/volunteer/pickups', needRole('VOLUNTEER'), (req, res) => {
    // scheduled first, then by date
    const rows = db.all(`${PLEDGE_SQL} WHERE p.volunteer_id = ? ORDER BY CASE p.status WHEN 'SCHEDULED' THEN 0 ELSE 1 END, p.pickup_date`, req.user.id);
    res.json(rows.map(pledgeShape));
  });

  r.post('/volunteer/pickups/:id/collected', needRole('VOLUNTEER'), (req, res) => {
    const p = db.get('SELECT * FROM pledges WHERE id = ? AND volunteer_id = ?', idOf(req.params.id), req.user.id);
    if (!p) return notFound(res);
    if (p.status === 'SCHEDULED') {
      db.run("UPDATE pledges SET status = 'COLLECTED' WHERE id = ?", p.id);
      notify(db, p.donor_id, `We have collected your ${ITEMS[p.item_type].toLowerCase()}. Thank you!`, '/dashboard');
    }
    res.json({ ok: true });
  });

  return r;
}
