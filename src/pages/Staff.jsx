// NGO side: FR2 campaigns, FR8 pickups, FR9 spending, FR12 simple report and user accounts.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, formData, useApi } from '../api.js';
import { useSession } from '../session.jsx';
import { inr, dmy, dm, todayIso, daysFrom, plural } from '../format.js';
import { Bar, Empty, Errors, Gate, Head, Status } from '../components/bits.jsx';
import { Note } from '../components/Layout.jsx';
import Icon from '../components/Icon.jsx';
import { CAMPAIGN_STATUSES, CATEGORIES, ROLES } from '../../shared/labels.js';

export function StaffDashboard({ data }) {
  const live = data.campaigns.filter((c) => c.status === 'OPEN');
  return (
    <>
      <Head title="Donation desk" sub={`${dmy(todayIso())} · ${plural(live.length, 'open campaign')}`}>
        <Link className="btn" to="/staff/campaigns/new"><Icon name="plus" /> New campaign</Link>
      </Head>
      <div className="tiles">
        <div className="tile green"><span>Received today</span><b>Rs {inr(data.today)}</b></div>
        <div className="tile"><span>This month</span><b>Rs {inr(data.month)}</b></div>
        <div className="tile"><span>Pickups waiting</span><b><Link to="/staff/pledges">{data.pendingPledges}</Link></b></div>
      </div>
      <section className="section">
        <div className="section-head"><h2>Campaigns</h2><Link to="/staff/reports">Full report</Link></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Campaign</th><th>Status</th><th className="num">Raised</th><th>Progress</th><th /></tr></thead>
            <tbody>
              {data.campaigns.map((c) => (
                <tr key={c.id}>
                  <td><Link to={`/campaigns/${c.id}`}>{c.title}</Link><small>{c.location}</small></td>
                  <td><Status code={c.status} label={c.statusLabel} /></td>
                  <td className="num">Rs {inr(c.raised)}<small>of {inr(c.goal)}</small></td>
                  <td><Bar value={c.percent} thin label={`${c.percent}% of goal`} /><small>{c.percent}%</small></td>
                  <td><span className="row-links"><Link to={`/staff/campaigns/${c.id}/edit`}>Edit</Link><Link to={`/staff/campaigns/${c.id}/expense`}>Spending</Link></span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function StaffPledges() {
  const state = useApi('/staff/pledges');
  const [errors, setErrors] = useState([]);
  const [note, setNote] = useState('');

  async function schedule(e, p) {
    e.preventDefault();
    const f = formData(e.target);
    try {
      await api.post(`/staff/pledges/${p.id}/schedule`, { volunteerId: f.volunteer, pickupDate: f.pickup_date });
      setNote(`Pickup scheduled for ${p.donorName}.`);
      setErrors([]);
      state.reload();
    } catch (err) {
      setErrors(err.errors);
    }
  }

  return (
    <>
      <Head title="Pickups" sub="Give each new pledge a volunteer and a date. The donor is told straight away." />
      {note && <Note key={note}>{note}</Note>}
      <Errors list={errors} />
      <Gate state={state}>
        {({ pledges, volunteers }) => {
          const waiting = pledges.filter((p) => p.status === 'PLEDGED');
          const later = pledges.filter((p) => p.status !== 'PLEDGED').slice(0, 8);
          return (
            <>
              <section className="section">
                <div className="section-head"><h2>Waiting for a date ({waiting.length})</h2></div>
                {waiting.length ? (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>Donor and items</th><th>Address</th><th>Wants</th><th>Assign</th></tr></thead>
                      <tbody>
                        {waiting.map((p) => (
                          <tr key={p.id}>
                            <td><b>{p.quantity} x {p.itemLabel}</b><small>{p.donorName}{p.description ? ` · ${p.description}` : ''}</small></td>
                            <td><small>{p.pickupAddress}</small></td>
                            <td className="nowrap">{dm(p.preferredDate)}</td>
                            <td>
                              <form className="inline" onSubmit={(e) => schedule(e, p)}>
                                <select name="volunteer" aria-label="Volunteer">{volunteers.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
                                <input type="date" name="pickup_date" defaultValue={p.preferredDate} aria-label="Pickup date" />
                                <button className="btn sm">Schedule</button>
                              </form>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <Empty title="Nothing waiting">New item pledges from donors will appear here.</Empty>}
              </section>
              {later.length > 0 && (
                <section className="section">
                  <div className="section-head"><h2>Scheduled and collected</h2></div>
                  <ul className="list">
                    {later.map((p) => (
                      <li key={p.id}>
                        <div className="grow"><b>{p.quantity} x {p.itemLabel}</b><small>{p.donorName}{p.volunteerName ? ` · ${p.volunteerName}, ${dm(p.pickupDate)}` : ''}</small></div>
                        <Status code={p.status} label={p.statusLabel} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          );
        }}
      </Gate>
    </>
  );
}

export function VolunteerTasks() {
  const state = useApi('/volunteer/pickups');
  const [note, setNote] = useState('');
  async function collected(p) {
    await api.post(`/volunteer/pickups/${p.id}/collected`);
    setNote('Marked as collected. The donor has been told.');
    state.reload();
  }
  const when = (p) => {
    const d = daysFrom(p.pickupDate);
    return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d < 0 ? `Overdue, ${dm(p.pickupDate)}` : dmy(p.pickupDate);
  };
  return (
    <>
      <Head title="My pickups" sub="Items the desk has asked you to collect, nearest date first." />
      {note && <Note key={note}>{note}</Note>}
      <Gate state={state}>
        {(tasks) => {
          const open = tasks.filter((p) => p.status === 'SCHEDULED');
          const done = tasks.filter((p) => p.status !== 'SCHEDULED').slice(0, 6);
          return (
            <>
              <section className="section">
                {open.length ? (
                  <ul className="tasks">
                    {open.map((p) => (
                      <li className="task" key={p.id}>
                        <div>
                          <p className="when">{when(p)}</p>
                          <p className="what">{p.quantity} x {p.itemLabel}</p>
                          <p><Icon name="pin" size={14} /> {p.pickupAddress}</p>
                          <p><b>{p.donorName}</b>{p.donorPhone ? <> · <a href={`tel:${p.donorPhone}`}><Icon name="phone" size={13} /> {p.donorPhone}</a></> : null}</p>
                        </div>
                        <button className="btn lg" onClick={() => collected(p)}><Icon name="check" size={18} /> Mark collected</button>
                      </li>
                    ))}
                  </ul>
                ) : <Empty title="No pickups right now">When the desk assigns you one, it shows up here and you get an alert.</Empty>}
              </section>
              {done.length > 0 && (
                <section className="section">
                  <div className="section-head"><h2>Done</h2></div>
                  <ul className="list">
                    {done.map((p) => (
                      <li key={p.id}>
                        <div className="grow"><b>{p.quantity} x {p.itemLabel}</b><small>{p.donorName} · {dmy(p.pickupDate)}</small></div>
                        <Status code={p.status} label={p.statusLabel} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          );
        }}
      </Gate>
    </>
  );
}

export function CampaignForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = !!id;
  const state = useApi(editing ? `/campaigns/${id}` : '/session');
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const f = formData(e.target);
      const out = editing ? await api.put(`/campaigns/${id}`, f) : await api.post('/campaigns', f);
      navigate(`/campaigns/${out.id}`, { state: { flash: 'Campaign saved.' } });
    } catch (err) {
      setErrors(err.errors);
      setBusy(false);
      window.scrollTo(0, 0);
    }
  }

  return (
    <Gate state={state}>
      {(loaded) => {
        const c = editing ? loaded : { title: '', category: 'EDUCATION', location: '', summary: '', goal: '', startDate: '', endDate: '', status: 'OPEN' };
        return (
          <>
            <Head crumb={<Link to="/campaigns">Campaigns</Link>} title={editing ? 'Edit campaign' : 'New campaign'} sub="Donors see this exactly as you write it." />
            <div className="panel narrow">
              <Errors list={errors} />
              <form className="form" onSubmit={submit}>
                <label className="field">Title<input name="title" defaultValue={c.title} maxLength={120} required /></label>
                <div className="pair">
                  <label className="field">Cause<select name="category" defaultValue={c.category}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label className="field">Place<input name="location" defaultValue={c.location} placeholder="Village or town, district" required /></label>
                </div>
                <label className="field">What it is for<input name="summary" defaultValue={c.summary} maxLength={200} required /><small>One line, shown on the campaign page.</small></label>
                <div className="trio">
                  <label className="field">Goal (Rs)<input name="goal" type="number" min="1000" defaultValue={c.goal} required /></label>
                  <label className="field">Starts<input name="startDate" type="date" defaultValue={c.startDate} required /></label>
                  <label className="field">Ends<input name="endDate" type="date" defaultValue={c.endDate} required /></label>
                </div>
                <label className="field">Status<select name="status" defaultValue={c.status}>{Object.entries(CAMPAIGN_STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  <small>Draft is hidden from donors. Closed stays visible but takes no new gifts.</small></label>
                <div className="form-actions">
                  <button className="btn lg" disabled={busy}>Save campaign</button>
                  <Link to={editing ? `/campaigns/${id}` : '/campaigns'}>Cancel</Link>
                </div>
              </form>
            </div>
          </>
        );
      }}
    </Gate>
  );
}

export function ExpenseForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const state = useApi(`/campaigns/${id}`);
  const [errors, setErrors] = useState([]);

  async function submit(e) {
    e.preventDefault();
    try {
      await api.post(`/campaigns/${id}/expenses`, formData(e.target));
      navigate(`/campaigns/${id}`, { state: { flash: 'Expense recorded.' } });
    } catch (err) {
      setErrors(err.errors);
    }
  }

  return (
    <Gate state={state}>
      {(c) => (
        <>
          <Head crumb={<Link to={`/campaigns/${c.id}`}>{c.title}</Link>} title="Record spending" sub="Each bill is shown to donors on the campaign page." />
          <div className="two-col">
            <div className="panel">
              <Errors list={errors} />
              <form className="form" onSubmit={submit}>
                <label className="field">What was bought or paid for<input name="title" placeholder="e.g. 40 blankets" required /></label>
                <div className="pair">
                  <label className="field">Amount (Rs)<input name="amount" type="number" step="0.01" min="1" required /></label>
                  <label className="field">Date<input name="spentOn" type="date" max={todayIso()} defaultValue={todayIso()} required /></label>
                </div>
                <div className="form-actions"><button className="btn lg">Save expense</button><Link to={`/campaigns/${c.id}`}>Cancel</Link></div>
              </form>
            </div>
            <aside className="tile green">
              <span>Left to spend</span>
              <b>Rs {inr(Math.max(0, c.raised - c.spent))}</b>
              <p className="fine" style={{ color: '#d9eee4' }}>Raised Rs {inr(c.raised)}, used Rs {inr(c.spent)}. A bill above what is left is refused.</p>
            </aside>
          </div>
        </>
      )}
    </Gate>
  );
}

export function Reports() {
  const state = useApi('/reports');
  return (
    <>
      <Head title="Report" sub="Money raised and money used, per campaign">
        <a className="btn" href="/api/reports/donations.csv"><Icon name="download" /> Download donations (CSV)</a>
      </Head>
      <Gate state={state}>
        {({ totals, byCampaign }) => (
          <>
            <div className="tiles">
              <div className="tile green"><span>Total raised</span><b>Rs {inr(totals.raised)}</b></div>
              <div className="tile"><span>Spent on campaigns</span><b>Rs {inr(totals.spent)}</b></div>
              <div className="tile"><span>Not yet spent</span><b>Rs {inr(Math.max(0, totals.raised - totals.spent))}</b></div>
            </div>
            <section className="section">
              <div className="section-head"><h2>Campaign summary</h2></div>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Campaign</th><th className="num">Goal</th><th className="num">Raised</th><th className="num">Used</th><th>Used of raised</th></tr></thead>
                  <tbody>
                    {byCampaign.map((c) => {
                      const used = c.raised ? Math.round((c.spent * 100) / c.raised) : 0;
                      return (
                        <tr key={c.id}>
                          <td><Link to={`/campaigns/${c.id}`}>{c.title}</Link><small>{c.statusLabel}</small></td>
                          <td className="num">{inr(c.goal)}</td><td className="num">{inr(c.raised)}</td><td className="num">{inr(c.spent)}</td>
                          <td><Bar value={used} tone="spend" thin label="used of raised" /><small>{used}%</small></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </Gate>
    </>
  );
}

export function AdminUsers() {
  const state = useApi('/admin/users');
  const { user } = useSession();
  const [errors, setErrors] = useState([]);
  const [note, setNote] = useState('');

  async function act(e, u) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    try {
      const out = action === 'role'
        ? await api.post(`/admin/users/${u.id}/role`, { role: formData(e.target).role })
        : await api.post(`/admin/users/${u.id}/toggle`);
      setErrors([]);
      setNote(out.message);
      state.reload();
    } catch (err) {
      setErrors(err.errors);
    }
  }

  return (
    <>
      <Head title="User accounts" sub="Change a role or switch an account off." />
      {note && <Note key={note}>{note}</Note>}
      <Errors list={errors} />
      <Gate state={state}>
        {(users) => (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Name</th><th>Status</th><th>Role and access</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={u.isActive ? '' : 'off'}>
                    <td><b>{u.name}</b><small>{u.email}</small></td>
                    <td>{u.isActive ? <Status code="active" label="Active" /> : <Status code="off" label="Switched off" />}</td>
                    <td>{u.id !== user?.id ? (
                      <form className="inline" onSubmit={(e) => act(e, u)}>
                        <select name="role" defaultValue={u.role} aria-label={`Role for ${u.name}`}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                        <button className="btn sm light" name="action" value="role">Set role</button>
                        <button className="btn sm light" name="action" value="toggle">{u.isActive ? 'Deactivate' : 'Activate'}</button>
                      </form>
                    ) : <small className="muted">This is you ({u.roleLabel})</small>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Gate>
    </>
  );
}
