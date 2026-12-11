import { Navigate, Route, Routes } from 'react-router-dom';
import Plan from './pages/family/Plan';
import HoursOverview from './pages/advisor/Hours';
import MyTime from './pages/advisor/Time';
import Expenses from './pages/advisor/Expenses';
import Quotes from './pages/advisor/Quotes';
import Finance from './pages/advisor/Finance';
import Proposal from './pages/family/Proposal';
import Calendar from './pages/family/Calendar';
import Profile from './pages/family/Profile';
import AdvisorCalendar from './pages/advisor/Calendar';
import { useAuth } from './auth/AuthContext';
import type { Role } from './data/types';
import Layout from './ui/Layout';
import SignIn from './pages/SignIn';
import AcceptInvite from './pages/AcceptInvite';
import TwoStep from './pages/TwoStep';
import ResetPassword from './pages/ResetPassword';
import Security from './pages/Security';
import Community from './pages/Community';
import Admin from './pages/advisor/Admin';
import type { Session } from './data/types';
import FamilyHome from './pages/family/Home';
import Journey from './pages/family/Journey';
import FamilyForms, { FormFill } from './pages/family/Forms';
import StaffForms from './pages/advisor/Forms';
import { PrintDocument, PrintStrategy } from './pages/Print';
import Discovery, { DiscoveryArea } from './pages/family/Discovery';
import Questions from './pages/family/Questions';
import Areas from './pages/family/Areas';
import Documents from './pages/family/Documents';
import FamilyTasks from './pages/family/Tasks';
import Academy, { Course, Certificate } from './pages/family/Academy';
import Messages from './pages/family/Messages';
import Families from './pages/advisor/Families';
import FamilyDetail from './pages/advisor/FamilyDetail';
import AdvisorIntros from './pages/advisor/Introductions';
import AdvisorAcademy from './pages/advisor/Academy';
import HubSpot from './pages/advisor/HubSpot';
import Deal from './pages/advisor/Deal';
import Inbox from './pages/advisor/Inbox';
import Channels from './pages/advisor/Channels';
import Notifications from './pages/Notifications';
import AllTasks from './pages/advisor/AllTasks';
import Team from './pages/advisor/Team';
import Requests from './pages/advisor/Requests';
import FamilyGiving from './pages/family/Giving';
import Updates from './pages/Updates';
import BuildLog from './pages/advisor/BuildLog';
import Suggest from './pages/Suggest';
import Roadmap from './pages/Roadmap';
import Docs from './pages/Docs';
import { GivingConsole, GivingFamily } from './pages/advisor/Giving';
import PartnerOverview from './pages/partner/Overview';
import PartnerIntros from './pages/partner/Introductions';
import { CharityDueDiligence, CharityHome, CharityMessages, CharityProfilePage, CharityRota, CharityUpdates, FamilyCharities } from './pages/charity/Portal';
import { CharitiesList, CharityConsole } from './pages/advisor/Charities';
import { CharityReports, CharityVisits } from './pages/charity/Phase2';
import FamilyTravel from './pages/family/Travel';
import TravelRequests from './pages/advisor/Travel';
import FamilySpecialists from './pages/family/Specialists';
import SpecialistsConsole from './pages/advisor/Specialists';
import Dashboard from './pages/advisor/Dashboard';
import Insights, { InsightArticle } from './pages/Insights';
import TeamFeedbackPage from './pages/advisor/Feedback';
import { PartnerPlan, PartnerAgreement, PartnerDocuments, PartnerDocument } from './pages/partner/Workspace';
import { PartnersList, PartnerConsole } from './pages/advisor/Partners';

export const HOME: Record<Role, string> = { family: '/family', advisor: '/advisor', partner: '/partner', charity: '/charity' };

/** Where someone goes after signing in: their home, or the code screen if one is still needed. */
export const landing = (s: Session) => (s.pending ? '/verify' : HOME[s.user.role]);

function SignedIn() {
  const { session } = useAuth();
  if (!session) return <Navigate to="/" replace />;
  if (session.pending) return <Navigate to="/verify" replace />;
  return <Layout />;
}

function Guard({ role }: { role: Role }) {
  const { session } = useAuth();
  if (!session) return <Navigate to="/" replace />;
  if (session.pending) return <Navigate to="/verify" replace />;
  if (session.user.role !== role) return <Navigate to={HOME[session.user.role]} replace />;
  return <Layout />;
}

export default function App() {
  const { session } = useAuth();
  return (
    <Routes>
      <Route path="/" element={session ? <Navigate to={landing(session)} replace /> : <SignIn />} />
      <Route path="/invite/:code?" element={<AcceptInvite />} />
      <Route path="/verify" element={<TwoStep />} />
      <Route path="/reset" element={<ResetPassword />} />
      <Route path="/print/strategy/:fid/:sid" element={<PrintStrategy />} />
      <Route path="/print/document/:fid/:did" element={<PrintDocument />} />
      <Route path="/security" element={<SignedIn />}>
        <Route index element={<Security />} />
      </Route>
      <Route path="/people" element={<SignedIn />}>
        <Route index element={<Profile />} />
        <Route path=":id" element={<Profile />} />
      </Route>
      <Route path="/suggest" element={<SignedIn />}>
        <Route index element={<Suggest />} />
      </Route>
      <Route path="/updates" element={<SignedIn />}>
        <Route index element={<Updates />} />
      </Route>
      <Route path="/docs" element={<SignedIn />}>
        <Route index element={<Docs />} />
        <Route path=":space" element={<Docs />} />
        <Route path=":space/:slug" element={<Docs />} />
      </Route>
      <Route path="/notifications" element={<SignedIn />}>
        <Route index element={<Notifications />} />
      </Route>
      <Route path="/roadmap" element={<SignedIn />}>
        <Route index element={<Roadmap />} />
      </Route>
      <Route path="/family" element={<Guard role="family" />}>
        <Route index element={<FamilyHome />} />
        <Route path="journey" element={<Journey />} />
        <Route path="forms" element={<FamilyForms />} />
        <Route path="forms/:id" element={<FormFill />} />
        <Route path="tasks" element={<FamilyTasks />} />
        <Route path="academy" element={<Academy />} />
        <Route path="academy/:id" element={<Course />} />
        <Route path="academy/:id/certificate" element={<Certificate />} />
        <Route path="questions" element={<Questions />} />
        <Route path="areas" element={<Areas />} />
        <Route path="discovery" element={<Discovery />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="profile" element={<Profile />} />
        <Route path="community" element={<Community />} />
        <Route path="profile/:id" element={<Profile />} />
        <Route path="plan" element={<Plan />} />
        <Route path="discovery/:area" element={<DiscoveryArea />} />
        <Route path="giving" element={<FamilyGiving />} />
        <Route path="giving/charities" element={<FamilyCharities />} />
        <Route path="documents" element={<Documents />} />
        <Route path="messages" element={<Messages />} />
        <Route path="proposal" element={<Proposal />} />
        <Route path="travel" element={<FamilyTravel />} />
        <Route path="specialists" element={<FamilySpecialists />} />
        <Route path="insights" element={<Insights />} />
        <Route path="insights/:slug" element={<InsightArticle />} />
      </Route>
      <Route path="/advisor" element={<Guard role="advisor" />}>
        <Route index element={<Dashboard />} />
        <Route path="today" element={<Navigate to="/advisor" replace />} />
        <Route path="forms" element={<StaffForms />} />
        <Route path="feedback" element={<TeamFeedbackPage />} />
        <Route path="families" element={<Families />} />
        <Route path="families/:id" element={<FamilyDetail />} />
        <Route path="tasks" element={<AllTasks />} />
        <Route path="inbox" element={<Inbox />} />
        <Route path="channels" element={<Channels />} />
        <Route path="channels/:name" element={<Channels />} />
        <Route path="team" element={<Team />} />
        <Route path="requests" element={<Requests />} />
        <Route path="giving" element={<GivingConsole />} />
        <Route path="giving/:id" element={<GivingFamily />} />
        <Route path="introductions" element={<AdvisorIntros />} />
        <Route path="community" element={<Community />} />
        <Route path="admin" element={<Admin />} />
        <Route path="academy" element={<AdvisorAcademy />} />
        <Route path="calendar" element={<AdvisorCalendar />} />
        <Route path="hours" element={<HoursOverview />} />
        <Route path="time" element={<MyTime />} />
        <Route path="expenses" element={<Expenses />} />
        <Route path="quotes" element={<Quotes />} />
        <Route path="finance" element={<Finance />} />
        <Route path="build-log" element={<BuildLog />} />
        <Route path="travel" element={<TravelRequests />} />
        <Route path="specialists" element={<SpecialistsConsole />} />
        <Route path="dashboard" element={<Navigate to="/advisor" replace />} />
        <Route path="partners" element={<PartnersList />} />
        <Route path="partners/:id" element={<PartnerConsole />} />
        <Route path="charities" element={<CharitiesList />} />
        <Route path="charities/:id" element={<CharityConsole />} />
        <Route path="insights" element={<Insights />} />
        <Route path="insights/:slug" element={<InsightArticle />} />
        <Route path="hubspot" element={<HubSpot />} />
        <Route path="hubspot/:dealId" element={<Deal />} />
      </Route>
      <Route path="/partner" element={<Guard role="partner" />}>
        <Route index element={<PartnerOverview />} />
        <Route path="introductions" element={<PartnerIntros />} />
        <Route path="plan" element={<PartnerPlan />} />
        <Route path="agreement" element={<PartnerAgreement />} />
        <Route path="documents" element={<PartnerDocuments />} />
        <Route path="documents/:id" element={<PartnerDocument />} />
      </Route>
      <Route path="/charity" element={<Guard role="charity" />}>
        <Route index element={<CharityHome />} />
        <Route path="updates" element={<CharityUpdates />} />
        <Route path="rota" element={<CharityRota />} />
        <Route path="documents" element={<CharityDueDiligence />} />
        <Route path="profile" element={<CharityProfilePage />} />
        <Route path="reports" element={<CharityReports />} />
        <Route path="visits" element={<CharityVisits />} />
        <Route path="messages" element={<CharityMessages />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
