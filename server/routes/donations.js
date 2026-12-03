// FR4 money donations through the sandbox gateway, FR5 80G receipts and receipt checking.
import { Router } from 'express';
import crypto from 'node:crypto';
import { needRole, needLogin, isStaff } from '../auth.js';
import { toPaise, rupees, now, today } from '../db.js';
import { notify, staffIds, raisedPaise, nextReceiptNo, inr, bad, notFound, idOf } from '../lib.js';
import { METHODS, DONATION_STATUSES, MIN_DONATION, MAX_DONATION } from '../../shared/labels.js';

function shape(d) {
  return {
    id: d.id,
    amount: rupees(d.amount),
    method: d.method,
    methodLabel: METHODS[d.method],
    status: d.status,
    statusLabel: DONATION_STATUSES[d.status],
    txnId: d.txn_id,
    receiptNo: d.receipt_no,
    createdAt: d.created_at,
    campaignId: d.campaign_id,
    campaignTitle: d.campaign_title,
  };
}

const DONATION_SQL = `SELECT d.*, c.title AS campaign_title FROM donations d JOIN campaigns c ON c.id = d.campaign_id WHERE d.id = ?`;

export default function donationRoutes(db) {
  const r = Router();

  // step 1: the donor fills the form, a Pending donation is saved
  r.post('/campaigns/:id/donations', needRole('DONOR'), (req, res) => {
    const c = db.get('SELECT * FROM campaigns WHERE id = ?', idOf(req.params.id));
    if (!c) return notFound(res);
    if (!(c.status === 'OPEN' && c.end_date >= today())) return bad(res, 'This campaign is not accepting donations.');
    const amount = toPaise(req.body?.amount);
    if (amount === null || amount < MIN_DONATION * 100 || amount > MAX_DONATION * 100) {
      return bad(res, `Enter an amount between Rs ${MIN_DONATION} and Rs ${inr(MAX_DONATION, 0)}.`);
    }
    const method = METHODS[req.body?.method] ? req.body.method : 'UPI';
    const info = db.run(
      `INSERT INTO donations (donor_id, campaign_id, amount, method, anonymous, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      req.user.id, c.id, amount, method, req.body?.anonymous ? 1 : 0, String(req.body?.message || '').slice(0, 140), now(),
    );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  // the gateway and result pages read the donation back (only its own donor may)
  r.get('/donations/:id', needLogin, (req, res) => {
    const d = db.get(DONATION_SQL, idOf(req.params.id));
    if (!d || d.donor_id !== req.user.id) return notFound(res);
    res.json(shape(d));
  });

  // step 2: sandbox gateway. No real money moves; the donor picks success or failure.
  r.post('/donations/:id/pay', needRole('DONOR'), (req, res) => {
    const id = idOf(req.params.id);
    const result = db.tx(() => {
      const d = db.get(DONATION_SQL, id);
      if (!d || d.donor_id !== req.user.id) return null;
      if (d.status !== 'PENDING') return d; // a second confirmation changes nothing
      const txn = 'SBX' + crypto.randomBytes(6).toString('hex').toUpperCase();
      if (req.body?.outcome === 'success') {
        const before = raisedPaise(db, d.campaign_id);
        const receipt = nextReceiptNo(db);
        db.run("UPDATE donations SET status = 'SUCCESS', txn_id = ?, receipt_no = ? WHERE id = ?", txn, receipt, id);
        notify(db, d.donor_id, `Thank you! Rs ${inr(rupees(d.amount))} received for ${d.campaign_title}. Receipt ${receipt}.`, `/receipt/${id}`);
        const goal = db.get('SELECT goal FROM campaigns WHERE id = ?', d.campaign_id).goal;
        if (before < goal && before + d.amount >= goal) {
          for (const s of staffIds(db)) notify(db, s, `Goal reached for '${d.campaign_title}'.`, `/campaigns/${d.campaign_id}`);
        }
      } else {
        db.run("UPDATE donations SET status = 'FAILED', txn_id = ? WHERE id = ?", txn, id);
        notify(db, d.donor_id, `Payment of Rs ${inr(rupees(d.amount))} failed. No money was taken.`, `/campaigns/${d.campaign_id}`);
      }
      return db.get(DONATION_SQL, id);
    });
    if (!result) return notFound(res);
    res.json(shape(result));
  });

  // printable 80G receipt: the donor who paid, or NGO staff
  r.get('/receipts/:id', needLogin, (req, res) => {
    const d = db.get(
      `SELECT d.*, c.title AS campaign_title, u.name AS donor_name, u.email AS donor_email, u.pan AS donor_pan
       FROM donations d JOIN campaigns c ON c.id = d.campaign_id JOIN users u ON u.id = d.donor_id
       WHERE d.id = ? AND d.status = 'SUCCESS'`, idOf(req.params.id),
    );
    if (!d) return notFound(res);
    if (d.donor_id !== req.user.id && !isStaff(req.user)) return res.status(403).json({ errors: ['This receipt belongs to another donor.'] });
    res.json({ ...shape(d), donorName: d.donor_name, donorEmail: d.donor_email, pan: d.donor_pan });
  });

  // anyone can check that a receipt number is genuine
  r.get('/verify', (req, res) => {
    const no = String(req.query.no || '').trim();
    if (!no) return res.json({ found: null });
    const d = db.get(
      `SELECT d.*, c.title AS campaign_title FROM donations d JOIN campaigns c ON c.id = d.campaign_id
       WHERE UPPER(d.receipt_no) = UPPER(?) AND d.status = 'SUCCESS'`, no,
    );
    res.json({ found: d ? shape(d) : null });
  });

  return r;
}
