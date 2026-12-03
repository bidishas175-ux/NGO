// Shared bits of business logic: alerts, campaign totals, receipt numbers, error replies.
import { now, today, rupees } from './db.js';
import { CATEGORIES, CAMPAIGN_STATUSES } from '../shared/labels.js';

export function notify(db, userId, text, link = '') {
  db.run('INSERT INTO notifications (user_id, text, link, created_at) VALUES (?, ?, ?, ?)', userId, text, link, now());
}

export function staffIds(db) {
  return db.all("SELECT id FROM users WHERE role IN ('STAFF','ADMIN') AND is_active = 1").map((r) => r.id);
}

export function raisedPaise(db, campaignId) {
  return db.get("SELECT COALESCE(SUM(amount),0) AS s FROM donations WHERE campaign_id = ? AND status = 'SUCCESS'", campaignId).s;
}

export function spentPaise(db, campaignId) {
  return db.get('SELECT COALESCE(SUM(amount),0) AS s FROM expenses WHERE campaign_id = ?', campaignId).s;
}

// a campaign row plus the numbers every page shows next to it
export function withFigures(db, c) {
  const raised = raisedPaise(db, c.id);
  const spent = spentPaise(db, c.id);
  const donors = db.get("SELECT COUNT(DISTINCT donor_id) AS n FROM donations WHERE campaign_id = ? AND status = 'SUCCESS'", c.id).n;
  return {
    id: c.id,
    title: c.title,
    category: c.category,
    categoryLabel: CATEGORIES[c.category] || c.category,
    summary: c.summary,
    description: c.description,
    location: c.location,
    goal: rupees(c.goal),
    startDate: c.start_date,
    endDate: c.end_date,
    status: c.status,
    statusLabel: CAMPAIGN_STATUSES[c.status],
    raised: rupees(raised),
    spent: rupees(spent),
    percent: c.goal ? Math.min(100, Math.floor((raised * 100) / c.goal)) : 0,
    donorCount: donors,
    accepting: c.status === 'OPEN' && c.end_date >= today(),
  };
}

export function nextReceiptNo(db) {
  const n = db.get('SELECT COUNT(*) AS n FROM donations WHERE receipt_no IS NOT NULL').n + 1;
  return `NDMS/2026-27/${String(n).padStart(5, '0')}`;
}

// Indian digit grouping for alert texts: 150000 -> 1,50,000.00
export function inr(value, places = 2) {
  const neg = value < 0;
  const [whole, frac] = Math.abs(value).toFixed(places).split('.');
  let head = whole.slice(0, -3);
  const tail = whole.slice(-3);
  const groups = [];
  while (head.length > 2) {
    groups.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) groups.unshift(head);
  const out = groups.length ? `${groups.join(',')},${tail}` : tail;
  return (neg ? '-' : '') + out + (frac ? `.${frac}` : '');
}

export function prettyDate(iso) {
  const d = new Date(iso.slice(0, 10) + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const bad = (res, errors, code = 400) => res.status(code).json({ errors: Array.isArray(errors) ? errors : [errors] });
export const notFound = (res) => res.status(404).json({ errors: ['Not found.'] });
export const idOf = (v) => (/^\d+$/.test(String(v)) ? Number(v) : 0);
