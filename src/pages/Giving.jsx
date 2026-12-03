// FR4 sandbox payment, FR5 receipt, FR6 dashboards, FR7 item pledges, FR11 alerts.
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api, formData, useApi } from '../api.js';
import { useSession } from '../session.jsx';
import { inr, dmy, dm, dmTime, inWords, todayIso } from '../format.js';
import { Empty, Errors, Gate, Head, Status, Steps } from '../components/bits.jsx';
import Icon from '../components/Icon.jsx';
import { ITEMS } from '../../shared/labels.js';
import { StaffDashboard } from './Staff.jsx';

export function Gateway() {
  const { id } = useParams();
  const navigate = useNavigate();
  const state = useApi(`/donations/${id}`);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const outcome = e.nativeEvent.submitter?.value || 'fail';
    await api.post(`/donations/${id}/pay`, { outcome }).catch(() => null);
    navigate(`/donation/${id}`, { replace: true });
  }

  return (
    <Gate state={state}>
      {(d) => (d.status !== 'PENDING' ? <Navigate to={`/donation/${d.id}`} replace /> : (
        <div className="flow">
          <Steps at={2} />
          <div className="panel">
            <p className="sandbox"><b>Test payment.</b> No real money moves. The live system would open the bank or UPI app here.</p>
            <div>
              <div>
                <p className="label">You are paying</p>
                <p className="pay-amt">Rs {inr(d.amount, 2)}</p>
                <dl className="kv">
                  <div><dt>To</dt><dd><b>Kaanchidhara Seva Trust</b></dd></div>
                  <div><dt>For</dt><dd>{d.campaignTitle}</dd></div>
                  <div><dt>By</dt><dd>{d.methodLabel}</dd></div>
                </dl>
              </div>
              <form className="form" onSubmit={submit}>
                <button className="btn wide lg" name="outcome" value="success" disabled={busy}>Simulate successful payment</button>
                <button className="btn wide light" name="outcome" value="fail" disabled={busy}>Simulate failed payment</button>
              </form>
            </div>
          </div>
        </div>
      ))}
    </Gate>
  );
}

export function DonationResult() {
  const { id } = useParams();
  const state = useApi(`/donations/${id}`);
  const { user } = useSession();
  const first = user ? user.name.split(' ')[0] : '';
  return (
    <Gate state={state}>
      {(d) => (
        <div className="flow">
          {d.status === 'SUCCESS' ? (
            <>
              <Steps at={3} />
              <div className="result panel">
                <p className="tick"><Icon name="check" size={34} stroke={2.4} /></p>
                <h1>Thank you, {first}.</h1>
                <p className="lede">Rs {inr(d.amount, 2)} has reached <Link to={`/campaigns/${d.campaignId}`}>{d.campaignTitle}</Link>. Your receipt is ready.</p>
                <dl className="kv">
                  <div><dt>Receipt</dt><dd><b>{d.receiptNo}</b></dd></div>
                  <div><dt>Transaction</dt><dd className="mono">{d.txnId}</dd></div>
                  <div><dt>Paid by</dt><dd>{d.methodLabel}</dd></div>
                </dl>
                <div className="form-actions">
                  <Link className="btn" to={`/receipt/${d.id}`}>View 80G receipt</Link>
                  <Link className="btn light" to="/dashboard">My giving</Link>
                </div>
              </div>
            </>
          ) : (
            <>
              <Steps at={2} failed />
              <div className="result panel">
                <p className="tick no"><Icon name="x" size={34} stroke={2.4} /></p>
                <h1>Payment did not go through</h1>
                <p className="lede">No money was taken and nothing was added to the campaign. You can try again with the same or another payment method.</p>
                <div className="form-actions"><Link className="btn" to={`/campaigns/${d.campaignId}`}>Back to campaign</Link></div>
              </div>
            </>
          )}
        </div>
      )}
    </Gate>
  );
}

// printable page without the masthead (see App.jsx)
export function Receipt() {
  const { id } = useParams();
  const state = useApi(`/receipts/${id}`);
  useEffect(() => {
    document.body.classList.add('paper');
    return () => document.body.classList.remove('paper');
  }, []);
  return (
    <Gate state={state}>
      {(d) => (
        <>
          <p className="noprint receipt-bar">
            <Link to="/dashboard"><Icon name="back" size={14} /> Back to my giving</Link>
            <button className="btn" onClick={() => window.print()}><Icon name="print" /> Print / save as PDF</button>
          </p>
          <article className="receipt">
            <header>
              <div className="lh">
                <span className="seal big" aria-hidden="true">KS</span>
                <div>
                  <b>Kaanchidhara Seva Trust</b>
                  <small>EM Block, Salt Lake, Kolkata 700091</small>
                  <small>Reg. No. DEMO/2019/0471 · PAN AAATK0000X</small>
                </div>
              </div>
              <div className="r">
                <p className="doc">Donation receipt</p>
                <small>Under Section 80G of the Income Tax Act, 1961</small>
              </div>
            </header>
            <div className="r-meta">
              <p><span>Receipt No.</span><b>{d.receiptNo}</b></p>
              <p><span>Date</span><b>{dmy(d.createdAt)}</b></p>
            </div>
            <p className="r-body">Received with thanks from <b>{d.donorName}</b> ({d.donorEmail}) the sum of <b>{inWords(d.amount)}</b> by {d.methodLabel} (transaction {d.txnId}) towards <b>{d.campaignTitle}</b>.</p>
            <table>
              <tbody>
                <tr><th>Donor PAN</th><td>{d.pan || 'Not given'}</td></tr>
                <tr><th>Mode</th><td>{d.methodLabel}</td></tr>
                <tr><th>Transaction</th><td className="mono">{d.txnId}</td></tr>
                <tr className="amt"><th>Amount</th><td>Rs {inr(d.amount, 2)}</td></tr>
              </tbody>
            </table>
            <div className="r-foot">
              <p className="small">80G approval no. AAATK0000X/80G/DEMO (demonstration only). Donations to the trust qualify for deduction under Section 80G, subject to the limits in the Act. Check this receipt at /verify.</p>
              <p className="sign"><span>For Kaanchidhara Seva Trust</span><span className="line" /><span>Authorised signatory</span><small>Computer generated receipt, no signature needed.</small></p>
            </div>
          </article>
        </>
      )}
    </Gate>
  );
}

function DonorDashboard({ data }) {
  const { user } = useSession();
  const first = user.name.split(' ')[0];
  const waiting = data.pledges.filter((p) => p.status === 'PLEDGED' || p.status === 'SCHEDULED').length;
  return (
    <>
      <Head title={`Hello, ${first}`} sub="Your gifts, receipts and items offered for pickup.">
        <Link className="btn" to="/campaigns">Donate</Link>
      </Head>
      <div className="tiles">
        <div className="tile green"><span>Total given</span><b>Rs {inr(data.total)}</b></div>
        <div className="tile"><span>Campaigns supported</span><b>{data.campaignsBacked}</b></div>
        <div className="tile"><span>Items waiting for pickup</span><b>{waiting}</b></div>
      </div>
      <div className="two-col">
        <section className="section">
          <div className="section-head"><h2>Donation history</h2></div>
          {data.donations.length ? (
            <ul className="list">
              {data.donations.map((d) => (
                <li key={d.id}>
                  <div className="grow">
                    <Link className="t" to={`/campaigns/${d.campaignId}`}>{d.campaignTitle}</Link>
                    <small>{dmy(d.createdAt)} · {d.methodLabel}{d.receiptNo ? ` · ${d.receiptNo}` : ''}</small>
                  </div>
                  <span className="amt">Rs {inr(d.amount)}</span>
                  {d.receiptNo ? <Link className="btn sm light" to={`/receipt/${d.id}`}>Receipt</Link> : <Status code={d.status} label={d.statusLabel} />}
                </li>
              ))}
            </ul>
          ) : <Empty title="No donations yet" to="/campaigns" action="Find a campaign">Your receipts will be kept here.</Empty>}
        </section>
        <section className="section">
          <div className="section-head"><h2>Items I offered</h2><Link to="/pledge">Give items</Link></div>
          {data.pledges.length ? (
            <ul className="list">
              {data.pledges.map((p) => (
                <li key={p.id}>
                  <div className="grow">
                    <b>{p.quantity} x {p.itemLabel}</b>
                    <small>{p.pickupDate ? `Pickup ${dmy(p.pickupDate)}` : `Asked for ${dm(p.preferredDate)}`}</small>
                  </div>
                  <Status code={p.status} label={p.statusLabel} />
                </li>
              ))}
            </ul>
          ) : <Empty title="No items offered" to="/pledge" action="Give items">Clothes, books, blankets or dry food.</Empty>}
        </section>
      </div>
    </>
  );
}

export function Dashboard() {
  const state = useApi('/dashboard');
  return (
    <Gate state={state}>
      {(data) => {
        if (data.kind === 'volunteer') return <Navigate to="/volunteer" replace />;
        if (data.kind === 'staff') return <StaffDashboard data={data} />;
        return <DonorDashboard data={data} />;
      }}
    </Gate>
  );
}

export function PledgeForm() {
  const navigate = useNavigate();
  const [errors, setErrors] = useState([]);

  async function submit(e) {
    e.preventDefault();
    try {
      await api.post('/pledges', formData(e.target));
      navigate('/dashboard', { state: { flash: 'Thank you! Our team will confirm a pickup date.' } });
    } catch (err) {
      setErrors(err.errors);
      window.scrollTo(0, 0);
    }
  }

  return (
    <>
      <Head title="Give items" sub="Tell us what you have. A volunteer will collect it from your door." />
      <div className="two-col">
        <div className="panel">
          <Errors list={errors} />
          <form className="form" onSubmit={submit}>
            <div className="pair">
              <label className="field">What are you giving?<select name="itemType">{Object.entries(ITEMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className="field">How many?<input name="quantity" type="number" min="1" max="1000" inputMode="numeric" required /><small>Pieces, or kg for food</small></label>
            </div>
            <label className="field">Pickup address<input name="pickupAddress" autoComplete="street-address" placeholder="House, street, area, city" required /></label>
            <label className="field">Best day for pickup<input name="preferredDate" type="date" min={todayIso()} required /></label>
            <div className="form-actions"><button className="btn lg">Submit pledge</button></div>
          </form>
        </div>
        <aside className="panel">
          <p className="label">What happens next</p>
          <ol className="steps-list">
            <li>Our desk fixes a date and a volunteer.</li>
            <li>You get an alert with the date.</li>
            <li>The volunteer collects the items and you get a thank-you alert.</li>
          </ol>
          <p className="fine">Clean, usable items only. Food should be sealed and in date.</p>
        </aside>
      </div>
    </>
  );
}

export function Alerts() {
  const state = useApi('/notifications');
  const { unread, refresh } = useSession();
  async function markRead() {
    await api.post('/notifications/read');
    await refresh();
    state.reload();
  }
  return (
    <>
      <Head title="Alerts" sub={unread ? `${unread} new` : 'You are all caught up.'}>
        {unread ? <button className="btn light" onClick={markRead}>Mark all as read</button> : null}
      </Head>
      <Gate state={state}>
        {(items) => (items.length ? (
          <ul className="list alerts narrow">
            {items.map((n) => (
              <li key={n.id} className={n.isRead ? '' : 'new'}>
                <div className="grow">
                  <b>{n.link ? <Link to={n.link}>{n.text}</Link> : n.text}</b>
                  <small>{dmTime(n.createdAt)}</small>
                </div>
                {!n.isRead && <span className="sr-only">unread</span>}
              </li>
            ))}
          </ul>
        ) : <Empty title="No alerts yet">Pickup dates, receipts and goal news will show up here.</Empty>)}
      </Gate>
    </>
  );
}
