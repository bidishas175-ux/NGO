// Demo data for the prototype. "npm run seed" wipes the database and loads it again.
// All people and the NGO (Kaanchidhara Seva Trust) are made up.
import { fileURLToPath } from 'node:url';
import { openDb, now } from './db.js';
import { hashPassword } from './auth.js';

// small fixed-seed random generator so every reset gives the same numbers
function rng(seedValue) {
  let a = seedValue >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    random: next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
  };
}

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = (s) => new Date(s + 'T00:00:00');

export function seed(db) {
  const R = rng(13);
  db.exec(`DELETE FROM notifications; DELETE FROM distributions; DELETE FROM expenses; DELETE FROM pledges;
           DELETE FROM donations; DELETE FROM beneficiaries; DELETE FROM campaigns; DELETE FROM users;`);
  const stamp = now();

  const user = (email, name, role, password, phone = '', city = 'Kolkata', pan = '') =>
    Number(db.run('INSERT INTO users (name, email, password_hash, role, phone, pan, city, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      name, email, hashPassword(password), role, phone, pan, city, stamp).lastInsertRowid);

  user('admin@kaanchidhara.example.org', 'Arindam Ghosh', 'ADMIN', 'admin123', '9830011122');
  const staff = user('staff@kaanchidhara.example.org', 'Payel Mukherjee', 'STAFF', 'staff123', '9830022233');
  const vol1 = user('rakesh@kaanchidhara.example.org', 'Rakesh Mondal', 'VOLUNTEER', 'vol123', '9831044455');
  const vol2 = user('tania@kaanchidhara.example.org', 'Tania Sarkar', 'VOLUNTEER', 'vol123', '9831055566');
  const donors = [
    user('ananya@example.com', 'Ananya Roy', 'DONOR', 'donor123', '9876500011', 'Kolkata', 'ABCPR1234K'),
    user('rahul@example.com', 'Rahul Agarwal', 'DONOR', 'donor123', '9876500022', 'Kolkata', 'AKLPA5521M'),
    user('sneha@example.com', 'Sneha Das', 'DONOR', 'donor123', '9876500033', 'Howrah'),
    user('imran@example.com', 'Imran Hussain', 'DONOR', 'donor123', '9876500044', 'Kolkata', 'BBHPH7781Q'),
    user('priya@example.com', 'Priya Banerjee', 'DONOR', 'donor123', '9876500055', 'Durgapur'),
    user('arjun@example.com', 'Arjun Sen', 'DONOR', 'donor123', '9876500066'),
  ];

  const specs = [
    ['Winter Blankets for Sundarbans Families', 'RELIEF', 'Gosaba, South 24 Parganas', 150000,
      'Warm blankets for 300 families before the cold sets in.',
      'Every winter, families in the low-lying islands of Gosaba sleep in mud houses with no insulation. '
      + 'We buy blankets in bulk from a Kolkata wholesaler and hand them over through the local panchayat.',
      '2026-10-01', '2027-01-15', 'OPEN'],
    ['Mid-day Meals for 200 Children', 'FOOD', 'Baruipur', 240000,
      'One cooked meal a day for children at two village schools.',
      'Rice, dal, vegetables and an egg twice a week. Rs 1,200 feeds one child for the whole term.',
      '2026-08-01', '2027-03-31', 'OPEN'],
    ['Books for Rural Libraries', 'EDUCATION', 'Bankura', 80000,
      'Story books and science kits for five village libraries.',
      'Each library gets 150 Bengali and English books and a basic science kit chosen with local teachers.',
      '2026-08-15', '2027-02-28', 'OPEN'],
    ['Clean Water Filters in Purulia', 'WATER', 'Purulia', 120000,
      'Community water filters for three villages with high fluoride.',
      'Gravity filters installed at schools and handed over to village water committees.',
      '2026-08-01', '2026-11-15', 'CLOSED'],
    ['Health Camp: Free Eye Check-ups', 'HEALTH', 'Diamond Harbour', 60000,
      'Eye tests and free spectacles for elderly villagers.',
      'Two-day camp with volunteer doctors. Funds pay for frames, lenses and transport.',
      '2026-11-20', '2027-01-31', 'OPEN'],
  ];
  // created one second apart so "newest first" lists keep this order reversed, as on the real site
  const camps = specs.map((s, i) => {
    const created = `${stamp.slice(0, 17)}${pad(i)}`;
    const id = Number(db.run(
      `INSERT INTO campaigns (title, category, location, goal, summary, description, start_date, end_date, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      s[0], s[1], s[2], s[3] * 100, s[4], s[5], s[6], s[7], s[8], staff, created,
    ).lastInsertRowid);
    return { id, title: s[0], start: s[6], end: s[7] };
  });

  // donations spread over August to November 2026
  const plan = [[1, 34], [0, 26], [2, 18], [3, 22], [4, 6]];
  const amounts = [250, 500, 500, 1000, 1000, 1500, 2000, 2500, 3000, 5000, 7500, 10000];
  const methods = ['UPI', 'UPI', 'UPI', 'CARD', 'NETBANKING'];
  const rows = [];
  for (const [idx, n] of plan) {
    const c = camps[idx];
    const last = c.end < '2026-11-30' ? c.end : '2026-11-30';
    const span = Math.round((day(last) - day(c.start)) / 86400000);
    for (let i = 0; i < n; i += 1) {
      const d = day(c.start);
      d.setDate(d.getDate() + R.int(0, Math.max(span, 1)));
      rows.push({ when: `${iso(d)} ${pad(R.int(8, 21))}:${pad(R.int(0, 59))}:00`, c });
    }
  }
  rows.sort((a, b) => (a.when < b.when ? -1 : a.when > b.when ? 1 : 0));
  let k = 0;
  for (const { when, c } of rows) {
    const ok = R.random() > 0.07;
    const receipt = ok ? `NDMS/2026-27/${String(++k).padStart(5, '0')}` : null;
    db.run(
      `INSERT INTO donations (donor_id, campaign_id, amount, method, status, anonymous, txn_id, receipt_no, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      R.pick(donors), c.id, R.pick(amounts) * 100, R.pick(methods), ok ? 'SUCCESS' : 'FAILED',
      R.random() < 0.1 ? 1 : 0, `SBX${R.int(1e10, 1e11 - 1)}`, receipt, when,
    );
  }

  const raised = (cid) => db.get("SELECT COALESCE(SUM(amount),0) AS s FROM donations WHERE campaign_id = ? AND status = 'SUCCESS'", cid).s;
  const spent = (cid) => db.get('SELECT COALESCE(SUM(amount),0) AS s FROM expenses WHERE campaign_id = ?', cid).s;
  const expenses = [
    [3, 'Gravity filters (8 units)', 'AquaSafe Traders', 38400, '2026-10-02'],
    [3, 'Installation and plumbing', 'Purulia Plumbing Works', 9800, '2026-10-20'],
    [1, 'Rice and dal, September', 'Baruipur Wholesale', 38500, '2026-09-30'],
    [1, 'Vegetables and eggs, October', 'Local vendors', 21400, '2026-10-31'],
    [2, 'Bengali story books (300)', 'College Street Book House', 21600, '2026-10-12'],
    [0, 'Blankets first lot (120)', 'Burrabazar Textiles', 42000, '2026-11-18'],
  ];
  for (const [i, title, vendor, amt, when] of expenses) {
    const cid = camps[i].id;
    // the same rule the app enforces: never spend more than was raised
    if (spent(cid) + amt * 100 > raised(cid)) throw new Error(`seed expense exceeds funds for ${camps[i].title}`);
    db.run('INSERT INTO expenses (campaign_id, title, vendor, amount, spent_on, recorded_by) VALUES (?, ?, ?, ?, ?, ?)',
      cid, title, vendor, amt * 100, when, staff);
  }

  const people = [
    ['Mina Sardar', 'FAMILY', 'Rangabelia', 'South 24 Parganas', 5],
    ['Gopal Naskar', 'FAMILY', 'Pakhiralaya', 'South 24 Parganas', 4],
    ['Saraswati Mahato', 'ELDERLY', 'Jhalda', 'Purulia', 1],
    ['Baruipur Primary School No. 3', 'SCHOOL', 'Baruipur', 'South 24 Parganas', 112],
    ['Rina Bauri', 'CHILD', 'Chhatna', 'Bankura', 1],
    ['Haripada Mondal', 'ELDERLY', 'Kulpi', 'South 24 Parganas', 2],
    ['Joyanti Hansda', 'FAMILY', 'Arsha', 'Purulia', 6],
    ['Shyampur Village Library', 'SCHOOL', 'Shyampur', 'Bankura', 40],
  ];
  const bens = people.map(([n, c, v, d, m]) => Number(db.run(
    'INSERT INTO beneficiaries (name, category, village, district, members, registered_on) VALUES (?, ?, ?, ?, ?, ?)',
    n, c, v, d, m, '2026-09-01',
  ).lastInsertRowid));
  const given = [
    [0, 0, '3 blankets', 1050, '2026-11-22'],
    [1, 0, '2 blankets', 700, '2026-11-22'],
    [3, 1, 'Meals for October (112 children)', 21400, '2026-10-31'],
    [2, 3, 'Household water filter', 5100, '2026-10-21'],
    [6, 3, 'Household water filter', 5100, '2026-10-21'],
    [7, 2, '150 story books', 10800, '2026-10-15'],
    [4, 2, 'School bag and books', 650, '2026-10-15'],
  ];
  for (const [b, c, items, val, when] of given) {
    db.run('INSERT INTO distributions (beneficiary_id, campaign_id, items, value, given_on) VALUES (?, ?, ?, ?, ?)',
      bens[b], camps[c].id, items, val * 100, when);
  }

  const pledge = (donor, camp, item, qty, desc, addr, pref, vol = null, pick = null, status = 'PLEDGED') => db.run(
    `INSERT INTO pledges (donor_id, campaign_id, item_type, quantity, description, pickup_address, preferred_date, pickup_date, volunteer_id, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, donor, camp, item, qty, desc, addr, pref, pick, vol, status, stamp,
  );
  pledge(donors[0], camps[0].id, 'BLANKETS', 10, 'New woollen blankets', '12B Lake Road, Kolkata 700029', '2026-12-05');
  pledge(donors[2], camps[2].id, 'BOOKS', 40, 'Class 5 to 8 story books', '45 GT Road, Howrah 711101', '2026-12-03', vol1, '2026-12-03', 'SCHEDULED');
  pledge(donors[1], null, 'CLOTHES', 25, "Children's winter wear", '7 Park Circus, Kolkata 700017', '2026-11-20', vol2, '2026-11-21', 'COLLECTED');
  pledge(donors[4], camps[1].id, 'FOOD', 50, 'Rice (kg)', 'City Centre, Durgapur 713216', '2026-12-08');

  const note = (uid, text, link, read = 0) => db.run(
    'INSERT INTO notifications (user_id, text, link, is_read, created_at) VALUES (?, ?, ?, ?, ?)', uid, text, link, read, stamp,
  );
  for (const d of donors) note(d, 'Welcome to NDMS. Your account is ready.', '/dashboard', 1);
  note(staff, 'New in-kind pledge: 10 x Blankets from Ananya Roy.', '/staff/pledges');
  note(vol1, 'New pickup assigned on 03 Dec 2026: 45 GT Road, Howrah 711101.', '/volunteer');

  const count = (t) => db.get(`SELECT COUNT(*) AS n FROM ${t}`).n;
  return `Seeded ${count('users')} users, ${count('campaigns')} campaigns, ${count('donations')} donations, ${count('beneficiaries')} beneficiaries.`;
}

// "npm run seed"
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const db = openDb();
  console.log(seed(db));
  db.close();
}
