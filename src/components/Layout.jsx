// Page frame: one top bar (name of the trust, a few tabs for the role, who is logged in) and a footer.
import { createContext, useContext, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSession, isStaff } from '../session.jsx';
import { ROLES } from '../../shared/labels.js';
import Icon from './Icon.jsx';

export function Wordmark() {
  return (
    <Link className="wordmark" to="/">
      <span className="seal" aria-hidden="true">KS</span>
      <b>Kaanchidhara Seva Trust</b>
    </Link>
  );
}

// one tab; "also" lists extra address prefixes that should mark it as current
function Tab({ to, label, also = [], exact = false }) {
  const { pathname } = useLocation();
  const on = exact ? pathname === to : pathname === to || pathname.startsWith(to + '/') || also.some((p) => pathname.startsWith(p));
  return <Link className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} to={to}>{label}</Link>;
}

// at most six tabs for any role
function tabsFor(user) {
  const camps = <Tab key="c" to="/campaigns" label="Campaigns" also={['/staff/campaigns', '/pay/', '/donation/']} />;
  const verify = <Tab key="v" to="/verify" label="Verify receipt" />;
  if (!user) return [<Tab key="h" to="/" label="Home" exact />, camps, verify, <Tab key="l" to="/login" label="Log in" />];
  if (isStaff(user)) {
    const out = [
      <Tab key="d" to="/dashboard" label="Desk" />,
      <Tab key="p" to="/staff/pledges" label="Pickups" />,
      camps,
      <Tab key="r" to="/staff/reports" label="Report" />,
    ];
    if (user.role === 'ADMIN') out.push(<Tab key="u" to="/admin-panel/users" label="Users" />);
    return [...out, verify];
  }
  if (user.role === 'VOLUNTEER') return [<Tab key="t" to="/volunteer" label="My pickups" />, camps, verify];
  return [<Tab key="d" to="/dashboard" label="My giving" />, <Tab key="g" to="/pledge" label="Give items" />, camps, verify];
}

function TopBar({ user, unread }) {
  return (
    <header className="top">
      <div className="top-in">
        <Wordmark />
        <nav className="tabs" aria-label="Main">{tabsFor(user)}</nav>
        {user ? (
          <div className="me">
            <Link className="bell" to="/notifications" title="Alerts">
              <Icon name="bell" size={19} />
              <span className="sr-only">Alerts</span>
              {unread ? <i className="dot">{unread}</i> : null}
            </Link>
            <span className="who">{user.name.split(' ')[0]}<small>{ROLES[user.role]}</small></span>
            <Link className="out" to="/logout">Log out</Link>
          </div>
        ) : (
          <div className="me">
            <Link className="login-link" to="/login">Log in</Link>
            <Link className="btn sm" to="/register">Join</Link>
          </div>
        )}
      </div>
    </header>
  );
}

// a one-off message passed with navigate(to, { state: { flash } }); shown under the page title
const FlashContext = createContext(null);
export const useFlash = () => useContext(FlashContext);

export function Note({ children, tone = 'ok' }) {
  const [open, setOpen] = useState(true);
  if (!open || !children) return null;
  return (
    <div className={`note ${tone}`} role="status">
      <p>{children}</p>
      <button type="button" className="close" onClick={() => setOpen(false)} aria-label="Dismiss"><Icon name="x" size={14} /></button>
    </div>
  );
}

export function Flash() {
  const flash = useFlash();
  return flash ? <Note>{flash}</Note> : null;
}

export default function Layout({ children }) {
  const { user, unread } = useSession();
  const location = useLocation();
  const flash = location.state?.flash;
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <TopBar user={user} unread={unread} />
      <main id="main" className="content" key={location.key}>
        <FlashContext.Provider value={flash}>{children}</FlashContext.Provider>
      </main>
      <footer className="foot">
        <div className="foot-in">
          <span>Kaanchidhara Seva Trust (demo NGO), EM Block, Salt Lake, Kolkata 700091 · Reg. No. DEMO/2019/0471</span>
          <span>NDMS prototype · test payments only, no real money moves</span>
        </div>
      </footer>
    </>
  );
}
