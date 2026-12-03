# NGO Donation Management System (NDMS)

Mini project for Software Engineering (ESC591), Bachelor of Computer Science, Techno India, Salt Lake.
Prepared by **Bidisha Shaw (16500124007)** under the guidance of Prof. Poulami Dutta.

NDMS is a web app for a small NGO. The demo data uses a made-up trust called *Kaanchidhara Seva Trust*.
Donors can give money or goods to a campaign and get their 80G receipt right away, and every campaign page
shows what its money was spent on. Staff run the campaigns, send volunteers to collect pledged goods,
record expenses, and look at a simple campaign report.

## Features (mapped to the SRS)

| SRS | Feature | Who |
| --- | --- | --- |
| FR1 | Register, log in, role-based menus (Donor, Volunteer, NGO Staff, Administrator) | everyone |
| FR2 | Create, edit, publish and close campaigns | staff |
| FR3 | Browse and search campaigns; cover band, progress bar, recent donors, spending list | everyone |
| FR4 | Donate money through a **sandbox payment gateway** (success / failure is simulated, no real money) | donor |
| FR5 | 80G receipt with unique number, printable; public receipt verification | donor, public |
| FR6 | Donor dashboard: totals, donation history, pledge status | donor |
| FR7 | Pledge goods (clothes, food, books, blankets) with pickup address and date | donor |
| FR8 | Staff assign a volunteer and date; volunteer marks pickup collected | staff, volunteer |
| FR9 | Record campaign expenses; spending can never exceed funds raised | staff |
| FR10 | Beneficiary register and aid records: designed in the SRS, not built in this prototype | - |
| FR11 | In-app alerts with unread count (email / SMS left for the real deployment) | everyone |
| FR12 | Campaign report (raised and used), CSV export, user activation and roles | staff, admin |

## Tech stack

- Front end: React 19 with React Router, built by Vite. Plain CSS in one file (`src/styles.css`), no UI kit.
- Back end: Node.js 22 and Express 5. Sessions with `express-session`, passwords hashed with scrypt from `node:crypto`.
- Database: SQLite through Node's built-in `node:sqlite` module (file `data/ndms.db`). Money is stored in paise.

## Run it

Needs Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5103 . On the first run the database is created and filled with demo data.
`npm run dev` starts one Express server that answers the `/api` calls and serves the React pages through Vite,
so a change to a page shows up in the browser straight away.

Other commands:

```bash
npm run seed     # wipe the database and load the demo data again
npm test         # the 25 automated API tests
npm run build    # build the React pages into dist/
npm start        # serve the built pages and the API on the same port (run npm run build first)
```

| Role | Email | Password |
| --- | --- | --- |
| Donor | ananya@example.com | donor123 |
| NGO Staff | staff@kaanchidhara.example.org | staff123 |
| Volunteer | rakesh@kaanchidhara.example.org | vol123 |
| Administrator | admin@kaanchidhara.example.org | admin123 |

## Putting it online (Render)

The repository has a `render.yaml` Blueprint, so Render can set everything up from it.

1. Push this repository to GitHub.
2. In the Render dashboard choose **New > Blueprint** and pick the repository.
3. Render reads `render.yaml`: it installs the packages, builds the React pages (`npm run build`) and starts
   the server with `npm start`. It also creates a random `SESSION_SECRET`.
4. When the deploy finishes, open the `onrender.com` link Render shows and sign in with the logins above.

Notes:

- The free plan has no lasting disk. The SQLite file is created again with the demo data whenever the
  service restarts, redeploys or wakes up after about 15 minutes with no visitors. The demo logins always work.
- To keep data, add a Render disk (paid plan) mounted at `/var/data` and set `NDMS_DB=/var/data/ndms.db`.
- On Render the server listens on the `PORT` that Render gives it, and the login cookie is sent over HTTPS only.

## Tests

`npm test` runs 25 unit and integration tests with Node's own test runner. Each test file starts the API on a
free port with a fresh temporary database and calls it with `fetch`, the same way the React pages do.
They check login, the donation amount limits, a payment that works and one that fails, receipts (including
that one donor can't open another's), pledges and pickups, the spending limit, reports, the
CSV export and the role checks.

## Project layout

```
server/index.js        starts Express (+ Vite in dev mode) on port 5103
server/app.js          middleware and the /api routers
server/db.js           SQLite tables, local-date and money helpers
server/auth.js         password hashing, login session, role checks
server/routes/         auth, campaigns, donations, people (dashboards, pledges, alerts), office (report, CSV, users)
server/seed.js         demo data
shared/labels.js       fixed lists (roles, causes, statuses) used by both sides
src/                   React pages, layout, API helper and stylesheet
tests/                 automated API tests
```

## Note

This is a college prototype. The payment page is a sandbox, so no money moves, and the 80G numbers are only for the demo.
If you ever run it somewhere public, set a `SESSION_SECRET` environment variable first.
