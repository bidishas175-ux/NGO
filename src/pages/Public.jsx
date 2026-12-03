// FR3 browsing (home, campaign list and page) and FR5 receipt checking. Open to everyone.
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, formData, useApi } from '../api.js';
import { useSession, isStaff } from '../session.jsx';
import { inr, dmy, dm, plural } from '../format.js';
import { Bar, CampaignCards, Cover, Empty, Errors, Gate, Head, endsText } from '../components/bits.jsx';
import Icon from '../components/Icon.jsx';
import { METHODS } from '../../shared/labels.js';

export function Home() {
  const state = useApi('/home');
  const { user } = useSession();
  return (
    <Gate state={state}>
      {({ stats, campaigns }) => (
        <>
          <section className="hero">
            <div>
              <p className="label">Kaanchidhara Seva Trust · Kolkata</p>
              <h1>Give to a cause. <em>See where it went.</em></h1>
              <p className="lede">Donate money or goods to one of our campaigns. Your 80G receipt comes the moment you pay, and every rupee we spend is listed on the campaign page.</p>
              <div className="actions">
                <Link className="btn lg" to="/campaigns">See campaigns</Link>
                <Link className="btn lg light" to={user ? '/pledge' : '/register'}>Give items instead</Link>
              </div>
            </div>
            <aside className="hero-card" aria-label="Figures so far">
              <p className="label">Raised so far</p>
              <p className="total">Rs {inr(stats.raised)}</p>
              <dl>
                <div><dt>Donors</dt><dd>{stats.donors}</dd></div>
                <div><dt>Open campaigns</dt><dd>{stats.campaigns}</dd></div>
              </dl>
            </aside>
          </section>

          <ol className="how" aria-label="How giving works">
            <li><b>Pick a campaign</b><p>Each one says where it is, what it needs and how close it is to the goal.</p></li>
            <li><b>Pay and get a receipt</b><p>UPI, card or net banking. The 80G receipt is ready straight away.</p></li>
            <li><b>See the spending</b><p>Bills paid from the campaign are listed on its page with the date.</p></li>
          </ol>

          <section className="section">
            <div className="section-head">
              <h2>Open right now</h2>
              <Link to="/campaigns">All campaigns <Icon name="arrow" size={15} /></Link>
            </div>
            <CampaignCards list={campaigns} empty={<Empty title="No open campaigns right now">New ones are added every month.</Empty>} />
          </section>
        </>
      )}
    </Gate>
  );
}

export function CampaignList() {
  const [params, setParams] = useSearchParams();
  const { user } = useSession();
  const q = params.get('q') || '';
  const state = useApi(`/campaigns?q=${encodeURIComponent(q)}`);
  // open campaigns first, closed ones after
  const list = state.data ? [...state.data].sort((a, b) => (a.status === 'OPEN' ? 0 : 1) - (b.status === 'OPEN' ? 0 : 1)) : [];

  return (
    <>
      <Head title="Campaigns" sub={state.data ? `${plural(list.length, 'campaign')}${q ? ` matching "${q}"` : ''}` : ' '}>
        {isStaff(user) && <Link className="btn" to="/staff/campaigns/new"><Icon name="plus" /> New campaign</Link>}
      </Head>
      <form className="search" role="search" key={q} onSubmit={(e) => { e.preventDefault(); const v = formData(e.target).q.trim(); setParams(v ? { q: v } : {}); }}>
        <Icon name="search" size={18} />
        <input name="q" defaultValue={q} placeholder="Search by name or place" aria-label="Search campaigns" />
        {q ? <button type="button" className="linkish" onClick={() => setParams({})}>Clear</button> : null}
        <button className="btn sm">Search</button>
      </form>
      <Gate state={state}>
        {() => <CampaignCards list={list} empty={<Empty title="Nothing matches that search">Try another word, such as a village or a need.</Empty>} />}
      </Gate>
    </>
  );
}

const PRESETS = [500, 1000, 2500, 5000];

function DonateBox({ c }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState('1000');

  if (!c.accepting) return <p className="closed-note">This campaign is closed and takes no new gifts.</p>;
  if (!user) {
    return (
      <div className="ask">
        <p>Log in as a donor to give. New here? Joining takes a minute.</p>
        <Link className="btn wide" to={`/login?next=/campaigns/${c.id}`}>Log in to donate</Link>
      </div>
    );
  }
  if (user.role !== 'DONOR') return <p className="closed-note">Only donor accounts can donate.</p>;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const made = await api.post(`/campaigns/${c.id}/donations`, formData(e.target));
      navigate(`/pay/${made.id}`);
    } catch (err) {
      setErrors(err.errors);
      setBusy(false);
    }
  }

  return (
    <form className="form donate" onSubmit={submit}>
      <Errors list={errors} />
      <fieldset>
        <legend>How much?</legend>
        <div className="presets">
          {PRESETS.map((p) => (
            <button type="button" key={p} className={String(p) === amount ? 'on' : ''} aria-pressed={String(p) === amount}
              onClick={() => setAmount(String(p))}>{inr(p)}</button>
          ))}
        </div>
        <label className="rupee">
          <span className="sr-only">Amount in rupees</span>
          <span aria-hidden="true">Rs</span>
          <input name="amount" type="number" min="10" step="1" inputMode="numeric" value={amount}
            onChange={(e) => setAmount(e.target.value)} required />
        </label>
      </fieldset>
      <fieldset>
        <legend>Pay by</legend>
        <div className="methods">
          {Object.entries(METHODS).map(([k, v], i) => (
            <label key={k}><input type="radio" name="method" value={k} defaultChecked={i === 0} /> {k === 'CARD' ? 'Card' : v}</label>
          ))}
        </div>
      </fieldset>
      <button className="btn wide lg" disabled={busy}>Continue to payment</button>
    </form>
  );
}

export function CampaignDetail() {
  const { id } = useParams();
  const state = useApi(`/campaigns/${id}`);
  const { user } = useSession();
  return (
    <Gate state={state}>
      {(c) => {
        const used = c.raised ? Math.round((c.spent * 100) / c.raised) : 0;
        return (
          <>
            <Head crumb={<Link to="/campaigns">Campaigns</Link>} title={c.title}
              sub={`${c.location} · ${dm(c.startDate)} to ${dmy(c.endDate)}`} />
            {isStaff(user) && (
              <p className="staff-bar">
                <b>Staff</b>
                <Link className="btn sm light" to={`/staff/campaigns/${c.id}/edit`}>Edit campaign</Link>
                <Link className="btn sm" to={`/staff/campaigns/${c.id}/expense`}>Record spending</Link>
                <span className="muted">Status: {c.statusLabel}</span>
              </p>
            )}
            <div className="detail">
              <div>
                <Cover c={c} tall />
                <section className="story">
                  <p className="lede">{c.summary}</p>
                  {c.description ? <p>{c.description}</p> : null}
                </section>

                <section className="section panel">
                  <div className="spent-head">
                    <h2>Where the money went</h2>
                    <span className="muted small">Rs {inr(c.spent)} of Rs {inr(c.raised)} used</span>
                  </div>
                  <Bar value={used} tone="spend" label={`${used}% of funds used`} />
                  {c.expenses.length ? (
                    <ul className="spending">
                      {c.expenses.map((e) => (
                        <li key={e.id}><span className="when">{dmy(e.spentOn)}</span><span>{e.title}</span><span className="amt">Rs {inr(e.amount)}</span></li>
                      ))}
                    </ul>
                  ) : <p className="fine">Nothing spent yet. Every bill will be listed here.</p>}
                </section>
              </div>

              <aside className="give">
                <p className="big">Rs {inr(c.raised)}</p>
                <p className="of">raised of Rs {inr(c.goal)} goal</p>
                <Bar value={c.percent} label={`${c.percent}% of goal`} />
                <p className="stats"><span><b>{c.percent}%</b> there</span><span><b>{c.donorCount}</b> {c.donorCount === 1 ? 'donor' : 'donors'}</span><span>{endsText(c)}</span></p>
                <DonateBox c={c} />
                {c.recent.length > 0 && (
                  <ul className="supporters" aria-label="Recent gifts">
                    {c.recent.slice(0, 4).map((d, i) => <li key={i}><span>{d.name}</span><b>Rs {inr(d.amount)}</b></li>)}
                  </ul>
                )}
              </aside>
            </div>
          </>
        );
      }}
    </Gate>
  );
}

export function Verify() {
  const [params, setParams] = useSearchParams();
  const no = params.get('no') || '';
  const state = useApi(`/verify?no=${encodeURIComponent(no)}`);
  return (
    <>
      <Head title="Verify a receipt" sub="Type the number printed at the top of a receipt to check that the trust really issued it." />
      <div className="narrow">
        <form className="search" key={no} onSubmit={(e) => { e.preventDefault(); const v = formData(e.target).no.trim(); setParams(v ? { no: v } : {}); }}>
          <Icon name="search" size={18} />
          <input name="no" defaultValue={no} placeholder="NDMS/2026-27/00004" aria-label="Receipt number" />
          <button className="btn sm">Check</button>
        </form>
        {no && state.data && (state.data.found ? (
          <div className="verdict good">
            <p className="v-title"><Icon name="check" size={22} stroke={2.5} /> Genuine</p>
            <dl className="kv">
              <div><dt>Receipt</dt><dd><b>{state.data.found.receiptNo}</b></dd></div>
              <div><dt>Amount</dt><dd>Rs {inr(state.data.found.amount, 2)}</dd></div>
              <div><dt>Date</dt><dd>{dmy(state.data.found.createdAt)}</dd></div>
              <div><dt>Towards</dt><dd>{state.data.found.campaignTitle}</dd></div>
            </dl>
          </div>
        ) : (
          <div className="verdict no">
            <p className="v-title"><Icon name="x" size={22} stroke={2.5} /> No receipt found</p>
            <p>No receipt with number "{no}" was issued by this NGO. Check the number for typing mistakes, or write to accounts@kaanchidhara.example.org.</p>
          </div>
        ))}
        {!no && <p className="fine">Receipt numbers look like NDMS/2026-27/00004: the financial year, then a running number.</p>}
      </div>
    </>
  );
}
