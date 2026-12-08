import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import type { Role } from './data/types';
import Layout from './ui/Layout';
import SignIn from './pages/SignIn';
import AcceptInvite from './pages/AcceptInvite';
import FamilyHome from './pages/family/Home';
import Questions from './pages/family/Questions';
import Areas from './pages/family/Areas';
import Documents from './pages/family/Documents';
import Messages from './pages/family/Messages';
import Families from './pages/advisor/Families';
import FamilyDetail from './pages/advisor/FamilyDetail';
import AdvisorIntros from './pages/advisor/Introductions';
import PartnerOverview from './pages/partner/Overview';
import PartnerIntros from './pages/partner/Introductions';
import CharityOverview from './pages/charity/Overview';

export const HOME: Record<Role, string> = { family: '/family', advisor: '/advisor', partner: '/partner', charity: '/charity' };

function Guard({ role }: { role: Role }) {
  const { session } = useAuth();
  if (!session) return <Navigate to="/" replace />;
  if (session.user.role !== role) return <Navigate to={HOME[session.user.role]} replace />;
  return <Layout />;
}

export default function App() {
  const { session } = useAuth();
  return (
    <Routes>
      <Route path="/" element={session ? <Navigate to={HOME[session.user.role]} replace /> : <SignIn />} />
      <Route path="/invite/:code?" element={<AcceptInvite />} />
      <Route path="/family" element={<Guard role="family" />}>
        <Route index element={<FamilyHome />} />
        <Route path="questions" element={<Questions />} />
        <Route path="areas" element={<Areas />} />
        <Route path="documents" element={<Documents />} />
        <Route path="messages" element={<Messages />} />
      </Route>
      <Route path="/advisor" element={<Guard role="advisor" />}>
        <Route index element={<Families />} />
        <Route path="families/:id" element={<FamilyDetail />} />
        <Route path="introductions" element={<AdvisorIntros />} />
      </Route>
      <Route path="/partner" element={<Guard role="partner" />}>
        <Route index element={<PartnerOverview />} />
        <Route path="introductions" element={<PartnerIntros />} />
      </Route>
      <Route path="/charity" element={<Guard role="charity" />}>
        <Route index element={<CharityOverview />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
