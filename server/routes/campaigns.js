// FR2 campaign management, FR3 browsing and search, FR9 spending against a campaign.
import { Router } from 'express';
import { needRole, isStaff } from '../auth.js';
import { isDate, toPaise, rupees, now } from '../db.js';
import { withFigures, spentPaise, raisedPaise, inr, bad, notFound, idOf } from '../lib.js';
import { CATEGORIES, CAMPAIGN_STATUSES } from '../../shared/labels.js';

export default function campaignRoutes(db) {
  const r = Router();

  // home page numbers + three open campaigns
  r.get('/home', (_req, res) => {
    const ok = "status = 'SUCCESS'";
    const open = db.all("SELECT * FROM campaigns WHERE status = 'OPEN' ORDER BY created_at DESC, id DESC");
    res.json({
      stats: {
        raised: rupees(db.get(`SELECT COALESCE(SUM(amount),0) AS s FROM donations WHERE ${ok}`).s),
        donors: db.get(`SELECT COUNT(DISTINCT donor_id) AS n FROM donations WHERE ${ok}`).n,
        campaigns: open.length,
      },
      campaigns: open.slice(0, 3).map((c) => withFigures(db, c)),
    });
  });

  r.get('/campaigns', (req, res) => {
    const where = ["status <> 'DRAFT'"];
    const args = [];
    const q = String(req.query.q || '').trim();
    if (q) {
      where.push('(title LIKE ? OR summary LIKE ? OR location LIKE ?)');
      args.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const rows = db.all(`SELECT * FROM campaigns WHERE ${where.join(' AND ')} ORDER BY created_at DESC, id DESC`, ...args);
    res.json(rows.map((c) => withFigures(db, c)));
  });

  r.get('/campaigns/:id', (req, res) => {
    const c = db.get('SELECT * FROM campaigns WHERE id = ?', idOf(req.params.id));
    if (!c) return notFound(res);
    if (c.status === 'DRAFT' && !isStaff(req.user)) return res.status(403).json({ errors: ['This campaign is not published yet.'] });
    const recent = db.all(
      `SELECT d.amount, d.anonymous, u.name FROM donations d JOIN users u ON u.id = d.donor_id
       WHERE d.campaign_id = ? AND d.status = 'SUCCESS' ORDER BY d.created_at DESC, d.id DESC LIMIT 6`, c.id,
    ).map((d) => ({ name: d.anonymous ? 'A kind donor' : d.name, amount: rupees(d.amount) }));
    const expenses = db.all('SELECT * FROM expenses WHERE campaign_id = ? ORDER BY spent_on DESC, id DESC LIMIT 8', c.id)
      .map((e) => ({ id: e.id, title: e.title, vendor: e.vendor, amount: rupees(e.amount), spentOn: e.spent_on }));
    res.json({ ...withFigures(db, c), recent, expenses });
  });

  // create and edit share one validator
  function readCampaign(body) {
    const b = body || {};
    const c = {
      title: String(b.title || '').trim(),
      category: String(b.category || ''),
      summary: String(b.summary || '').trim(),
      // the prototype form has no long description; keep what is stored when the field is not sent
      description: b.description === undefined ? null : String(b.description).trim(),
      location: String(b.location || '').trim(),
      goal: toPaise(b.goal),
      start_date: String(b.startDate || ''),
      end_date: String(b.endDate || ''),
      status: CAMPAIGN_STATUSES[b.status] ? b.status : 'OPEN',
    };
    const errors = [];
    if (!c.title || !c.summary || !c.location) errors.push('Title, summary and location are required.');
    if (!CATEGORIES[c.category]) errors.push('Choose a category.');
    if (c.goal === null || c.goal < 1000 * 100) errors.push('Goal must be at least Rs 1,000.');
    if (!isDate(c.start_date) || !isDate(c.end_date) || c.end_date < c.start_date) errors.push('End date must be on or after the start date.');
    return { c, errors };
  }

  r.post('/campaigns', needRole('STAFF', 'ADMIN'), (req, res) => {
    const { c, errors } = readCampaign(req.body);
    if (errors.length) return bad(res, errors);
    const info = db.run(
      `INSERT INTO campaigns (title, category, summary, description, location, goal, start_date, end_date, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      c.title, c.category, c.summary, c.description ?? '', c.location, c.goal, c.start_date, c.end_date, c.status, req.user.id, now(),
    );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  r.put('/campaigns/:id', needRole('STAFF', 'ADMIN'), (req, res) => {
    const old = db.get('SELECT id FROM campaigns WHERE id = ?', idOf(req.params.id));
    if (!old) return notFound(res);
    const { c, errors } = readCampaign(req.body);
    if (errors.length) return bad(res, errors);
    db.run(
      `UPDATE campaigns SET title = ?, category = ?, summary = ?, description = COALESCE(?, description), location = ?, goal = ?,
       start_date = ?, end_date = ?, status = ? WHERE id = ?`,
      c.title, c.category, c.summary, c.description, c.location, c.goal, c.start_date, c.end_date, c.status, old.id,
    );
    res.json({ id: old.id });
  });

  // FR9: spending can never go above what has been raised for that campaign
  r.post('/campaigns/:id/expenses', needRole('STAFF', 'ADMIN'), (req, res) => {
    const c = db.get('SELECT * FROM campaigns WHERE id = ?', idOf(req.params.id));
    if (!c) return notFound(res);
    const title = String(req.body?.title || '').trim();
    const amount = toPaise(req.body?.amount);
    const spentOn = String(req.body?.spentOn || '');
    if (!title || amount === null || amount <= 0 || !isDate(spentOn)) return bad(res, 'Title, a positive amount and a date are required.');
    const raised = raisedPaise(db, c.id);
    const spent = spentPaise(db, c.id);
    if (spent + amount > raised) {
      return bad(res, `Spending cannot exceed funds raised (Rs ${inr(rupees(raised))} raised, Rs ${inr(rupees(spent))} already used).`);
    }
    db.run('INSERT INTO expenses (campaign_id, title, vendor, amount, spent_on, recorded_by) VALUES (?, ?, ?, ?, ?, ?)',
      c.id, title, String(req.body?.vendor || '').trim(), amount, spentOn, req.user.id);
    res.status(201).json({ ok: true });
  });

  return r;
}
