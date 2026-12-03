// Builds the Express app with every /api route. index.js adds the React side; the tests use this alone.
import express from 'express';
import session from 'express-session';
import crypto from 'node:crypto';
import { loadUser } from './auth.js';
import authRoutes from './routes/auth.js';
import campaignRoutes from './routes/campaigns.js';
import donationRoutes from './routes/donations.js';
import peopleRoutes from './routes/people.js';
import officeRoutes from './routes/office.js';

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  // behind Render's proxy: trust it so the session cookie can be marked secure (HTTPS only)
  const onHost = process.env.NODE_ENV === 'production';
  if (onHost) app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));
  app.use(session({
    name: 'ndms.sid',
    secret: process.env.SESSION_SECRET || crypto.randomBytes(24).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: onHost, maxAge: 8 * 60 * 60 * 1000 },
  }));
  app.use(loadUser(db));

  // changes must come as JSON from the NDMS pages; a plain form posted from another site is refused
  // (together with the SameSite session cookie this stands in for a CSRF token)
  app.use('/api', (req, res, next) => {
    if (req.method !== 'GET' && !req.is('application/json')) {
      return res.status(415).json({ errors: ['Send the request as JSON from the NDMS pages.'] });
    }
    next();
  });

  const api = express.Router();
  api.use(authRoutes(db));
  api.use(campaignRoutes(db));
  api.use(donationRoutes(db));
  api.use(peopleRoutes(db));
  api.use(officeRoutes(db));
  api.use((_req, res) => res.status(404).json({ errors: ['No such API route.'] }));
  app.use('/api', api);

  // anything unexpected becomes a plain 500 instead of a stack trace in the browser
  app.use('/api', (err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ errors: ['Something went wrong on the server.'] });
  });
  return app;
}
