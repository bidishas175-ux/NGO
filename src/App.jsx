// All page addresses. Role checks here only decide what to show; the API checks every request again.
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Forbidden, Loading, NotFound } from './components/bits.jsx';
import { useSession } from './session.jsx';
import { Home, CampaignList, CampaignDetail, Verify } from './pages/Public.jsx';
import { Login, Register, Logout } from './pages/Auth.jsx';
import { Gateway, DonationResult, Receipt, Dashboard, PledgeForm, Alerts } from './pages/Giving.jsx';
import {
  StaffPledges, VolunteerTasks, CampaignForm, ExpenseForm, Reports, AdminUsers,
} from './pages/Staff.jsx';

const STAFF = ['STAFF', 'ADMIN'];

function Only({ roles, children }) {
  const { user, ready } = useSession();
  const location = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (roles && !roles.includes(user.role)) return <Forbidden />;
  return children;
}

export default function App() {
  const { ready } = useSession();
  const { pathname } = useLocation();
  if (!ready) return null;

  // the receipt is a print page, so it has no top bar
  if (pathname.startsWith('/receipt/')) {
    return <Routes><Route path="/receipt/:id" element={<Only><Receipt /></Only>} /></Routes>;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/campaigns" element={<CampaignList />} />
        <Route path="/campaigns/:id" element={<CampaignDetail />} />
        <Route path="/verify" element={<Verify />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/logout" element={<Logout />} />

        <Route path="/dashboard" element={<Only><Dashboard /></Only>} />
        <Route path="/notifications" element={<Only><Alerts /></Only>} />
        <Route path="/pay/:id" element={<Only roles={['DONOR']}><Gateway /></Only>} />
        <Route path="/donation/:id" element={<Only><DonationResult /></Only>} />
        <Route path="/pledge" element={<Only roles={['DONOR']}><PledgeForm /></Only>} />
        <Route path="/volunteer" element={<Only roles={['VOLUNTEER']}><VolunteerTasks /></Only>} />

        <Route path="/staff/pledges" element={<Only roles={STAFF}><StaffPledges /></Only>} />
        <Route path="/staff/campaigns/new" element={<Only roles={STAFF}><CampaignForm /></Only>} />
        <Route path="/staff/campaigns/:id/edit" element={<Only roles={STAFF}><CampaignForm /></Only>} />
        <Route path="/staff/campaigns/:id/expense" element={<Only roles={STAFF}><ExpenseForm /></Only>} />
        <Route path="/staff/reports" element={<Only roles={STAFF}><Reports /></Only>} />
        <Route path="/admin-panel/users" element={<Only roles={['ADMIN']}><AdminUsers /></Only>} />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
