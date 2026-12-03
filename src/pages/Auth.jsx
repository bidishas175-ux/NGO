// FR1: login, sign-up and logout.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, formData } from '../api.js';
import { useSession } from '../session.jsx';
import { Errors } from '../components/bits.jsx';
import { Wordmark } from '../components/Layout.jsx';
import Icon from '../components/Icon.jsx';

// green panel beside the sign-in and join forms
function Side({ title, points }) {
  return (
    <aside className="auth-side">
      <Wordmark />
      <h2>{title}</h2>
      <p>A small Kolkata trust working on schooling, health, food and clean water in rural Bengal.</p>
      <ul>{points.map((t) => <li key={t}><Icon name="check" size={18} stroke={2.4} />{t}</li>)}</ul>
    </aside>
  );
}

const DEMO = [
  ['Donor', 'ananya@example.com', 'donor123'],
  ['NGO staff', 'staff@kaanchidhara.example.org', 'staff123'],
  ['Volunteer', 'rakesh@kaanchidhara.example.org', 'vol123'],
  ['Admin', 'admin@kaanchidhara.example.org', 'admin123'],
];

export function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refresh } = useSession();
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const form = useRef(null);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/auth/login', formData(e.target));
      await refresh();
      const next = params.get('next') || '';
      navigate(next.startsWith('/') ? next : '/dashboard');
    } catch (err) {
      setErrors(err.errors);
      setBusy(false);
      e.target.password.value = '';
      e.target.password.focus();
    }
  }

  // fills the form with a demo account; the user still presses the button
  function fill(email, pw) {
    form.current.email.value = email;
    form.current.password.value = pw;
    form.current.password.focus();
  }

  return (
    <div className="auth">
      <Side title="Good to see you again." points={['Your receipts in one place', 'Pickup dates for items you give', 'Alerts when a campaign moves']} />
      <div className="auth-main">
        <h1>Welcome back</h1>
        <p className="sub">Log in with the email you joined with.</p>
        <Errors list={errors} />
        <form className="form" onSubmit={submit} ref={form}>
          <label className="field">Email<input name="email" type="email" autoComplete="email" required autoFocus /></label>
          <label className="field">Password<input name="password" type="password" autoComplete="current-password" required /></label>
          <button className="btn wide lg" disabled={busy}>Log in</button>
        </form>
        <p className="after">New here? <Link to="/register">Create an account</Link></p>
        <div className="demo" aria-label="Demo accounts">
          <p className="label">Demo accounts (tap one to fill the form)</p>
          <ul className="demo-list">
            {DEMO.map(([role, email, pw]) => (
              <li key={email}>
                <button type="button" className="demo-pick" onClick={() => fill(email, pw)}>
                  <b>{role}</b><span>{email}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function Register() {
  const navigate = useNavigate();
  const { refresh } = useSession();
  const [errors, setErrors] = useState([]);
  const [role, setRole] = useState('DONOR');

  async function submit(e) {
    e.preventDefault();
    try {
      await api.post('/auth/register', formData(e.target));
      await refresh();
      navigate('/dashboard', { state: { flash: 'Account created. Welcome!' } });
    } catch (err) {
      setErrors(err.errors);
      window.scrollTo(0, 0);
    }
  }

  return (
    <div className="auth">
      <Side title="Join in two minutes." points={['Donate online and get an 80G receipt', 'Offer clothes, books or food for pickup', 'Or sign up to collect items as a volunteer']} />
      <div className="auth-main">
        <h1>Create an account</h1>
        <p className="sub">Pick how you want to help. You can donate either way later.</p>
        <Errors list={errors} />
        <form className="form" onSubmit={submit}>
          <fieldset>
            <legend>I am joining as</legend>
            <div className="role-pick">
              {[['DONOR', 'Donor', 'Give money or items'], ['VOLUNTEER', 'Volunteer', 'Collect items from donors']].map(([k, t, d]) => (
                <label key={k} className={role === k ? 'on' : ''}>
                  <input type="radio" name="role" value={k} checked={role === k} onChange={() => setRole(k)} />
                  <span><b>{t}</b>{d}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">Full name<input name="name" autoComplete="name" required /></label>
          <div className="pair">
            <label className="field">Email<input name="email" type="email" autoComplete="email" required /></label>
            <label className="field">Phone <span className="muted">(optional)</span><input name="phone" inputMode="tel" autoComplete="tel" placeholder="10 digits" /></label>
          </div>
          <div className="pair">
            <label className="field">Password<input name="password" type="password" autoComplete="new-password" required /><small>At least 6 characters</small></label>
            <label className="field">Repeat password<input name="password2" type="password" autoComplete="new-password" required /></label>
          </div>
          <button className="btn wide lg">Create account</button>
        </form>
        <p className="after">Already registered? <Link to="/login">Log in</Link></p>
      </div>
    </div>
  );
}

export function Logout() {
  const navigate = useNavigate();
  const { refresh } = useSession();
  useEffect(() => {
    api.post('/auth/logout').finally(async () => {
      await refresh();
      navigate('/', { replace: true });
    });
  }, [navigate, refresh]);
  return <p className="loading">Logging out…</p>;
}
