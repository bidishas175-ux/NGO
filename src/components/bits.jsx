// Small pieces used on many pages.
import { Link, Navigate, useLocation } from 'react-router-dom';
import { inr, dmy, daysFrom, plural } from '../format.js';
import { Flash } from './Layout.jsx';
import Icon from './Icon.jsx';

export function PageHead({ title, sub, crumb, children }) {
  return (
    <header className="page-head">
      <div>
        {crumb ? <p className="crumb">{crumb}</p> : null}
        <h1>{title}</h1>
        {sub ? <p className="sub">{sub}</p> : null}
      </div>
      {children ? <div className="actions">{children}</div> : null}
    </header>
  );
}

// title row plus any message carried over from the previous page
export function Head(props) {
  return (
    <>
      <PageHead {...props} />
      <Flash />
    </>
  );
}

export function Status({ code, label }) {
  return <span className={`st st-${String(code).toLowerCase()}`}>{label}</span>;
}

export function Errors({ list }) {
  if (!list || !list.length) return null;
  return (
    <div className="note bad" role="alert">
      {list.map((e) => <p key={e} className="error">{e}</p>)}
    </div>
  );
}

// friendly empty box: a bold line, a short hint and an optional button
export function Empty({ title, children, to, action }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children ? <span>{children}</span> : null}
      {to ? <div><Link className="btn sm" to={to}>{action}</Link></div> : null}
    </div>
  );
}

export function Loading() {
  return <p className="loading" aria-live="polite">Loading…</p>;
}

export function Forbidden() {
  return (
    <div className="gate">
      <p className="code">403</p>
      <h1>You can't open this page</h1>
      <p>Your account role does not have access to it. <Link to="/dashboard">Go to your home page</Link>.</p>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="gate">
      <p className="code">404</p>
      <h1>Page not found</h1>
      <p>That address does not exist here. <Link to="/">Go to the home page</Link>.</p>
    </div>
  );
}

// what a page shows while its API call is loading or after it failed
export function Gate({ state, children }) {
  const location = useLocation();
  if (state.error) {
    if (state.error.status === 401) {
      return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
    }
    if (state.error.status === 403) return <Forbidden />;
    if (state.error.status === 404) return <NotFound />;
    return <Errors list={state.error.errors} />;
  }
  if (state.loading && !state.data) return <Loading />;
  return children(state.data);
}

export function Bar({ value, tone = '', label, thin = false }) {
  const v = Math.max(0, Math.min(100, Math.round(value || 0)));
  return (
    <span className={`bar ${tone}${thin ? ' thin' : ''}`} role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow={v} aria-label={label}>
      <span style={{ width: `${v}%` }} />
    </span>
  );
}

export function endsText(c) {
  if (c.status === 'CLOSED') return 'Closed';
  const d = daysFrom(c.endDate);
  if (d < 0) return `Ended ${dmy(c.endDate)}`;
  if (d === 0) return 'Last day today';
  if (d <= 60) return `${plural(d, 'day')} left`;
  return `Until ${dmy(c.endDate)}`;
}

// coloured band with the cause name and its picture; used on cards and the campaign page
export function Cover({ c, tall = false }) {
  const cat = c.category.toLowerCase();
  return (
    <div className={`cover cat-${cat}${tall ? ' tall' : ''}`}>
      {c.status === 'CLOSED' ? <span className="st">Closed</span> : null}
      <span className="cause">{c.categoryLabel}</span>
      <span className="art"><Icon name={cat} size={tall ? 120 : 68} stroke={1.4} /></span>
    </div>
  );
}

export function CampaignCard({ c }) {
  return (
    <li className={`card cat-${c.category.toLowerCase()}${c.status === 'CLOSED' ? ' closed' : ''}`}>
      <Cover c={c} />
      <div className="card-body">
        <h3><Link to={`/campaigns/${c.id}`}>{c.title}</Link></h3>
        <p className="place"><Icon name="pin" size={14} /> {c.location}</p>
        <p className="money"><b>Rs {inr(c.raised)}</b><span>of Rs {inr(c.goal)}</span></p>
        <Bar value={c.percent} label={`${c.percent}% of goal`} />
        <p className="meta"><span>{c.percent}% raised</span><span>{endsText(c)}</span></p>
      </div>
    </li>
  );
}

export function CampaignCards({ list, empty }) {
  if (!list.length) return empty;
  return <ul className="cards">{list.map((c) => <CampaignCard key={c.id} c={c} />)}</ul>;
}

// Amount -> Payment -> Receipt, shown on the donation pages
export function Steps({ at, failed = false }) {
  const names = ['Amount', 'Payment', 'Receipt'];
  return (
    <ol className="steps" aria-label="Donation steps">
      {names.map((n, i) => {
        const k = i + 1;
        const state = k < at ? 'done' : k === at ? (failed ? 'stop' : 'now') : '';
        return <li key={n} className={state} aria-current={k === at ? 'step' : undefined}><i>{k < at ? '✓' : k}</i>{n}</li>;
      })}
    </ol>
  );
}
