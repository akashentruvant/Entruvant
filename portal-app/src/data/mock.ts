import { listing } from '../ui/specialists';
import { STAGE_ORDER, STAGE_ALERT_DAYS } from '../ui/dashboard';
import { AccessDenied, MAX_FILE_BYTES, type PortalApi } from './api';
import type { MyTimeEntry, TimeDraft, TimeTarget, RunningTimer, WorkLog, TimesheetWeek, TimeOff, TimeOffKind, LeaveBalance, UtilisationRow, TimePolicy, TimePerson, InvoiceRow, InvoiceLine, Booking, BookingDraft, ForecastRow, HoursBudget, TimeByPerson, FirmWork, TimeSource, SalesStep, SalesTimeRow, SalesReminders } from './types';
import type { Connection, StaffConnection, ConnectionSeries, ConnectionRecord, ConnectionPatch, AssistantTurn, AssistantReply, FormDef, FormQuestion, FormSend, MyForm, FormAnswers, FormAnswerValue } from './types';
import { REACTIONS } from './types';
import { LINKEDIN, cleanLabels } from '../profile';
import type { FeedbackKind, FeedbackStatus, MyFeedback, TeamFeedback } from './types';
import type { Expense, ExpenseDraft, AdminOverview, TeamRole, Channel, ChannelPost, ChannelReply } from './types';
import type { Rate, RateDraft, FinanceSettings, Quote, QuoteDraft, QuoteLine, Proposal, FamilyBudget, BudgetDraft, LineRate, InvoiceDetail, FinanceData, Billing } from './types';
import { lineTotal, quoteTotal, maxDiscount, round2 } from '../finance';
import { seed } from './seed';
import { PLAN_EVENTS } from './events';
import { standardPlan } from '../hours';
import { cleanQuiz, cleanResources } from '../academy';
import { STAGE_TASKS, stageIndex } from '../content';
import type { CharityGift, CharityUpdate, VolunteerSlot, DdItem, DdItemKind, StaffCharity, CharityProfile, CharityProfileFields, CharityMessage, ReportRequest, ReportOutcome, CharityReport, GivingVisit, VisitRequest } from './types';
import type { PartnerWorkspace, PartnerPlanItem, PartnerImpact, PartnerDoc, PartnerDocKind, StaffPartner } from './types';
import type { InsightMark, InsightCount } from '../insightTypes';
import type { TeamDashboard, Specialist, SpecialistRequest, SpecialistRequestStatus, TravelDetails, TravelRequest, TravelStatus, DocFolder, DocVersion, MemberProfile, FamilyBadge, ProfileCard, ProfileCardFields, PlanLine, HourLine, TimeEntry, NewTime, HoursSummaryRow, CalendarEvent, TeamEvent, EventReplyRow, EventDraft, FeatureRequest, FeatureRequestRow, RequestStatus, RoadmapVote, RoadmapVoteRow,
  Answer,
  AuditAction,
  AuditEvent,
  Charity,
  Cohort,
  Course,
  Doc,
  Family,
  FileRef,
  Introduction,
  Invitation,
  Lesson,
  MyCourse,
  TeamAcademy,
  QuizResult,
  CourseSession,
  LessonProgress,
  Message,
  OutboxEvent,
  Partner,
  Rating, RatingCheckIn,
  Session,
  Stage,
  Task,
  TeamMember,
  TaskComment,
  TaskItem,
  TaskPatch,
  TaskPriority,
  NewTask,
  User,
  ShareLevel,
  TwoStepSetup,
  TwoStepStatus,
  DeletionRequest,
  Pipeline,
  AccessPreview,
  DealDetail,
  UsageArea,
  UsageEvent, PortalNotification, AdminFamily, AdminPerson, AdminOrg, AdminAuditRow, CommunityPost, CommunityReply, CommunityQueueItem, NewCommunityPost, CommunityStatus,
  CallDay,
  GivingStrategy, GivingArea, GivingReview, GivingComment, DDRequest, DDNew, DDPatch,
} from './types';

// MOCK BACKEND. Data lives in the visitor's browser. Passwords are stored in
// plain text. This is for building and demonstrating only; it must never hold
// a real family's information. The access rules below are the specification
// the database's row-level security has to reproduce (supabase/migrations).

/** A task as kept in the demo store; board fields are filled in when read (older demo data lacks them). */
export type StoredTask = Omit<Task, 'status' | 'priority' | 'notes' | 'position' | 'checklist' | 'commentCount' | 'visibility'> &
  Partial<Pick<Task, 'status' | 'priority' | 'notes' | 'position' | 'visibility'>>;

type StoredTime = Omit<TimeEntry, 'who' | 'item' | 'source' | 'taskTitle' | 'inDraft' | 'editable'> & {
  familyId?: string; internal?: FirmWork; taskId?: string; startedAt?: string; endedAt?: string; source?: TimeSource; overtime?: boolean;
  bookingId?: string; invoiceId?: string; connectionId?: string; updatedAt?: string;
  dealRef?: string; dealName?: string; introId?: string; salesStep?: SalesStep;
};
const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plusDays = (day: string, n: number) => { const d = new Date(`${day}T12:00:00`); d.setDate(d.getDate() + n); return dayOf(d); };
const weekOf = (day: string) => { const d = new Date(`${day}T12:00:00`); return plusDays(day, -((d.getDay() + 6) % 7)); };
const isWeekend = (day: string) => [0, 6].includes(new Date(`${day}T12:00:00`).getDay());
const workingDays = (a: string, b: string) => { let n = 0; for (let d = a; d <= b; d = plusDays(d, 1)) if (!isWeekend(d)) n++; return n; };

type StoredConnection = Omit<StaffConnection, 'familyName' | 'memberName' | 'runnerName'> & { remindedAt?: string };

export interface DB {
  connections?: StoredConnection[];
  forms?: FormDef[];
  expenses?: Expense[];
  /** 0057: staff named to decide the Ops lead's own claims. */
  expenseDeputies?: string[];
  feedback?: (MyFeedback & { userId: string; familyId?: string; status: FeedbackStatus; note: string; handledBy?: string; handledAt?: string })[];
  formSends?: (Omit<FormSend, 'recipients' | 'sentByName' | 'familyName'> & { sentBy: string })[];
  formAnswers?: { sendId: string; userId: string; answers: FormAnswers; status: 'waiting' | 'started' | 'submitted'; updatedAt?: string; submittedAt?: string }[];
  users: User[];
  credentials: Record<string, string>;
  families: Family[];
  partners: Partner[];
  charities: Charity[];
  cohorts: Cohort[];
  answers: Answer[];
  ratings: Rating[];
  ratingHistory?: RatingCheckIn[];
  docs: Doc[];
  folders?: DocFolder[];
  travel?: TravelRequest[];
  specialists?: Specialist[];
  insightMarks?: (InsightMark & { userId: string })[];
  partnerWorkspaces?: Omit<PartnerWorkspace, 'partnerName' | 'leadName'>[];
  partnerPlan?: (Omit<PartnerPlanItem, 'createdByName' | 'mine'> & { partnerId: string; createdBy: string })[];
  partnerDocs?: PartnerDoc[];
  gifts?: (Omit<CharityGift, 'charityName' | 'familyName'> & { familyId: string })[];
  charityUpdates?: Omit<CharityUpdate, 'charityName'>[];
  volunteerSlots?: Omit<VolunteerSlot, 'charityName' | 'taken' | 'mine' | 'volunteers'>[];
  volunteerSignups?: { slotId: string; userId: string; at: string }[];
  ddItems?: DdItem[];
  charityProfiles?: (CharityProfileFields & { charityId: string; updatedAt: string })[];
  charityApproved?: Record<string, string>;
  reportRequests?: Omit<ReportRequest, 'charityName' | 'reportId'>[];
  charityReports?: Omit<CharityReport, 'charityName'>[];
  visits?: (Omit<GivingVisit, 'familyName' | 'charityName' | 'attendees'> & { familyId: string; attendeeIds: string[] })[];
  charityMessages?: { id: string; charityId: string; authorId: string; fromCharity: boolean; body: string; createdAt: string }[];
  featuredInsight?: string;
  specialistRequests?: Omit<SpecialistRequest, 'specialistName' | 'area' | 'familyName' | 'userName'>[];
  docVersions?: DocVersion[];
  messages: Message[];
  tasks: StoredTask[];
  taskItems?: TaskItem[];
  taskComments?: Omit<TaskComment, 'authorName'>[];
  introductions: Introduction[];
  invitations: Invitation[];
  courses: Course[];
  lessons: Lesson[];
  progress: LessonProgress[];
  audit: AuditEvent[];
  usage?: UsageEvent[];
  notifications?: (PortalNotification & { userId: string })[];
  channels?: Omit<Channel, 'muted' | 'unread' | 'lastAt'>[];
  channelPosts?: Omit<ChannelPost, 'authorName' | 'replies' | 'reactions' | 'seenBy'>[];
  channelReplies?: (Omit<ChannelReply, 'authorName' | 'reactions'> & { postId: string })[];
  channelState?: { userId: string; channelId: string; lastReadAt?: string; muted: boolean }[];
  channelReactions?: { postId?: string; replyId?: string; userId: string; emoji: string; at: string }[];
  emailOff?: string[];
  communityOpen?: boolean;
  featureRequests?: (FeatureRequest & { authorId: string; repliedBy?: string })[];
  roadmapVotes?: { itemId: string; userId: string; familyId: string; note?: string; at: string }[];
  community?: { posts: StoredPost[]; replies: StoredReply[]; reports: { id: string; kind: 'post' | 'reply'; targetId: string; reporterId: string; reason: string; at: string; resolved?: boolean }[] };
  academy?: {
    quizKeys: Record<string, number[]>;
    quiz: { userId: string; lessonId: string; familyId: string; score: number; at: string }[];
    notes: { userId: string; lessonId: string; body: string }[];
    views: { userId: string; lessonId: string; familyId: string; seconds: number; at: string }[];
    feedback: { userId: string; lessonId: string; familyId: string; body: string; byId: string; at: string }[];
    comments: { id: string; lessonId: string; familyId: string; userId: string; body: string; at: string }[];
    sessions: CourseSession[];
  };
  badges?: { userId: string; courseId: string; familyId: string; earnedAt: string }[];
  memberProfiles?: Record<string, { about: string; public: boolean } & Partial<ProfileCardFields> & { photo?: string }>;
  cardsSeeded?: boolean;
  cards61Seeded?: boolean;
  hourLines?: (Omit<HourLine, 'logged' | 'billable'> & { familyId: string })[];
  timeEntries?: StoredTime[];
  time?: {
    settings: Omit<TimePolicy, 'people' | 'lockDate' | 'overtimeAllowed'>;
    people: Record<string, Omit<TimePerson, 'userId' | 'name'>>;
    timers: Record<string, Omit<RunningTimer, 'familyName' | 'item' | 'taskTitle'>>;
    weeks: { userId: string; weekStart: string; status: TimesheetWeek['status']; submittedAt: string; note: string }[];
    off: (Omit<TimeOff, 'who' | 'status'> & { status: TimeOff['status'] | 'declined' | 'cancelled' })[];
    invoices: { id: string; familyId: string; periodFrom: string; periodTo: string; status: 'draft' | 'issued'; ref?: string; note: string; createdAt: string; issuedAt?: string;
      currency?: string; amount?: number; dueOn?: string; paidAt?: string; paidRef?: string }[];
    bookings: (BookingDraft & { id: string; userId: string })[];
  };
  events?: (Omit<TeamEvent, 'going' | 'notGoing' | 'familyName'> & { createdBy?: string })[];
  eventReplies?: { eventId: string; userId: string; familyId: string; going: boolean; at: string }[];
  adminLog?: { at: string; actorId: string; action: string; target: string; detail?: string }[];
  outbox: OutboxEvent[];
  givingStrategies?: Omit<GivingStrategy, 'areas'>[];
  givingAreas?: GivingArea[];
  givingReviews?: GivingReview[];
  givingComments?: Omit<GivingComment, 'authorName'>[];
  ddRequests?: DDRequest[];
  finance?: {
    settings: FinanceSettings;
    rates: Rate[];
    quotes: (Omit<Quote, 'familyName' | 'total' | 'toNames' | 'maxDiscount' | 'sentByName' | 'discountOkByName' | 'createdByName'> & { sentBy?: string; createdBy?: string; discountOkBy?: string })[];
    lineRates: Record<string, LineRate & { currency: string }>;
    budgets: (Omit<FamilyBudget, 'familyName' | 'used' | 'quoteTitle'> & { quoteId?: string })[];
    costs: { userId: string; from: string; costHour: number; overtimeHour?: number }[];
    overheads: { month: string; amount: number; note: string }[];
    extras: { id: string; invoiceId: string; lineId?: string; description: string; amount: number }[];
  };
}

interface StoredPost { id: string; authorId: string; familyId?: string; topic: CommunityPost['topic']; audience: CommunityPost['audience']; anonymous: boolean;
  title: string; body: string; status: CommunityStatus | 'withdrawn'; createdAt: string; reviewNote?: string }
interface StoredReply { id: string; postId: string; authorId: string; familyId?: string; anonymous: boolean; body: string; status: CommunityStatus | 'withdrawn'; createdAt: string; reviewNote?: string }

export interface KV {
  get(key: string): string | null;
  set(key: string, value: string | null): void;
}

export const memoryKV = (): KV => {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => (v === null ? m.delete(k) : m.set(k, v)) };
};

export const browserKV = (store: Storage): KV => ({
  get: (k) => store.getItem(k),
  set: (k, v) => (v === null ? store.removeItem(k) : store.setItem(k, v)),
});

const DB_KEY = 'entruvant_mock_db_v7';
const SESSION_KEY = 'entruvant_mock_session_v1';
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const id = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const nowIso = () => new Date().toISOString();
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const addDays = (days: number) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

export class MockBackend implements PortalApi {
  private db: DB;

  constructor(private data: KV, private sess: KV) {
    const raw = data.get(DB_KEY);
    this.db = raw ? (JSON.parse(raw) as DB) : seed();
    this.persist();
  }

  // Demo two-step: switched on per person for this visit; the code is always 123456.
  private twoStep = new Set<string>();
  private pending: Session['pending'];

  // Demo passkeys: nothing is created on the device; the browser prompt is skipped.
  private passkeys = new Map<string, { id: string; name: string; createdAt: string }[]>();

  async twoStepStatus(): Promise<TwoStepStatus> {
    const u = this.me();
    const passkeys = clone(this.passkeys.get(u.id) ?? []);
    const app = this.twoStep.has(u.id);
    return { enabled: app || passkeys.length > 0, required: false, app, passkeys };
  }

  async addPasskey(name: string): Promise<Session> {
    const u = this.me();
    const list = this.passkeys.get(u.id) ?? [];
    list.push({ id: id(), name: name.trim().slice(0, 60) || 'Passkey', createdAt: nowIso() });
    this.passkeys.set(u.id, list);
    this.pending = undefined;
    return { user: clone(u) };
  }

  async verifyWithPasskey(id: string): Promise<Session> {
    const u = this.me();
    if (!(this.passkeys.get(u.id) ?? []).some((p) => p.id === id)) throw new Error('That passkey was not found.');
    this.pending = undefined;
    return { user: clone(u) };
  }

  async removePasskey(id: string): Promise<void> {
    const u = this.me();
    const list = this.passkeys.get(u.id) ?? [];
    if (!list.some((p) => p.id === id)) throw new Error('That passkey was not found.');
    this.passkeys.set(u.id, list.filter((p) => p.id !== id));
  }

  async startTwoStepSetup(): Promise<TwoStepSetup> {
    this.me();
    return { factorId: 'demo', qr: '', secret: 'DEMO CODE 123456' };
  }

  async verifyTwoStep(code: string, factorId?: string): Promise<Session> {
    const u = this.me();
    if (code.replace(/\s/g, '') !== '123456') throw new Error('That code did not work. In the demo, the code is 123456.');
    if (factorId) this.twoStep.add(u.id);
    this.pending = undefined;
    return { user: clone(u) };
  }

  private deletions: DeletionRequest[] = [];

  async exportMyData(): Promise<unknown> {
    const u = this.me();
    const fid = u.familyId;
    const out = {
      exported_at: nowIso(),
      about: 'Demo export: everything in the demo portal that you can see.',
      me: { name: u.name, email: u.email, role: u.role },
      my_answers: fid ? (await this.answers(fid)).filter((a) => a.userId === u.id) : [],
      my_ten_areas_over_time: fid ? (await this.ratingHistory(fid)).filter((r) => r.userId === u.id) : [],
      ...(u.role === 'advisor' ? { my_expenses: (await this.myExpenses()).map(({ receipt, ...e }) => ({ ...e, receipt: receipt?.name })) } : {}),
      documents: fid ? await this.documents(fid) : [],
      messages: fid ? await this.messages(fid) : [],
    };
    this.audit('exported_data', fid);
    this.persist();
    return out;
  }

  async requestDeletion(scope: DeletionRequest['scope'], note: string) {
    const u = this.me();
    this.deletions.unshift({ id: id(), requesterName: u.name, familyId: u.familyId, scope, note, status: 'open', createdAt: nowIso() });
    this.audit('requested_deletion', u.familyId, scope);
    this.persist();
  }

  async deletionRequests(): Promise<DeletionRequest[]> {
    const u = this.me();
    const mine = (d: DeletionRequest) => (u.role === 'advisor'
      ? !!d.familyId && this.db.families.some((f) => f.id === d.familyId && f.advisorId === u.id)
      : d.requesterName === u.name);
    return clone(this.deletions.filter(mine));
  }

  async closeDeletionRequest(rid: string, status: 'done' | 'withdrawn') {
    this.requireRole('advisor');
    const d = (await this.deletionRequests()).find((x) => x.id === rid);
    if (!d) throw new AccessDenied();
    Object.assign(this.deletions.find((x) => x.id === rid)!, { status });
  }

  async requestPasswordReset(_email: string) {
    // The demo sends no email.
  }

  async completePasswordReset(_token: string, _password: string) {
    throw new Error('Password reset works on the live portal only.');
  }

  resetDemo() {
    this.db = seed();
    this.persist();
    this.sess.set(SESSION_KEY, null);
  }

  private persist() {
    try {
      this.data.set(DB_KEY, JSON.stringify(this.db));
    } catch {
      // Browser storage full (large uploads). Keep working in memory for this visit.
    }
  }

  // ---------- access rules ----------

  private me(): User {
    const uid = this.sess.get(SESSION_KEY);
    const u = uid ? this.db.users.find((x) => x.id === uid) : undefined;
    if (!u || u.status !== 'active') throw new AccessDenied('Please sign in.');
    return u;
  }

  private requireRole(...roles: User['role'][]): User {
    const u = this.me();
    if (!roles.includes(u.role)) throw new AccessDenied();
    return u;
  }

  private getFamily(familyId: string): Family {
    const f = this.db.families.find((x) => x.id === familyId);
    if (!f) throw new AccessDenied();
    return f;
  }

  /** Family members of this family, or its assigned advisor. Nobody else. */
  private canReadFamily(u: User, familyId: string): boolean {
    if (u.role === 'family') return u.familyId === familyId;
    if (u.role === 'advisor') return this.db.families.some((f) => f.id === familyId && f.advisorId === u.id);
    return false;
  }

  private requireFamily(familyId: string): User {
    const u = this.me();
    if (!this.canReadFamily(u, familyId)) throw new AccessDenied();
    return u;
  }

  private requireAdvisorOf(familyId: string): User {
    const u = this.requireRole('advisor');
    if (this.getFamily(familyId).advisorId !== u.id) throw new AccessDenied();
    return u;
  }

  /** A document is visible to a family member if published to the family, shared with the family, or theirs. */
  private canSeeDoc(u: User, d: Doc): boolean {
    if (!this.canReadFamily(u, d.familyId)) return false;
    if (u.role === 'advisor') return true;
    if (d.authorId === u.id) return true;
    if (d.status === 'draft') return false;
    return d.audience === 'family' && (!d.forUserId || d.forUserId === u.id || !!d.sharedWithFamily);
  }

  /** Courses unlock when the family reaches the course's stage. Advisors see all. */
  private courseUnlocked(u: User, c: Course): boolean {
    if (u.role === 'advisor') return true;
    if (u.role !== 'family') return false;
    const f = this.getFamily(u.familyId!);
    return stageIndex(c.stage) <= stageIndex(f.stage) && (!c.track || (f.tracks ?? ['family']).includes(c.track));
  }

  private checkFile(f?: FileRef) {
    if (f && f.size > MAX_FILE_BYTES) throw new Error('Files over 2 MB cannot be uploaded in the preview.');
  }

  private audit(action: AuditAction, familyId?: string, target?: string, targetId?: string, actor?: User) {
    const u = actor ?? this.me();
    this.db.audit.push({ id: id(), at: nowIso(), actorId: u.id, actorName: u.name, familyId, action, target, targetId });
  }

  private queue(kind: OutboxEvent['kind'], payload: Record<string, string>) {
    this.db.outbox.push({ id: id(), at: nowIso(), kind, payload, status: 'pending' });
  }

  /** Create a stage's default tasks that do not already exist for this family. */
  private createStageTasks(f: Family, actorId: string, onlyUserId?: string) {
    const members = this.db.users.filter((x) => x.familyId === f.id && x.role === 'family' && x.status === 'active');
    for (const t of STAGE_TASKS[f.stage]) {
      const targets = t.assignTo === 'each' ? members.filter((m) => !onlyUserId || m.id === onlyUserId).map((m) => m.id) : onlyUserId ? [] : [undefined];
      for (const assigneeId of targets) {
        const exists = this.db.tasks.some((x) => x.familyId === f.id && x.templateKey === t.key && x.assigneeId === assigneeId);
        if (!exists) {
          this.db.tasks.push({
            id: id(), familyId: f.id, assigneeId, title: t.title, done: false, createdBy: actorId, stage: f.stage,
            templateKey: t.key, due: t.dueDays ? addDays(t.dueDays) : undefined,
          });
        }
      }
    }
  }

  // ---------- auth ----------

  currentSession(): Session | null {
    try {
      return { user: clone(this.me()), ...(this.pending ? { pending: this.pending } : {}) };
    } catch {
      return null;
    }
  }

  async signIn(email: string, password: string): Promise<Session> {
    const u = this.db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || u.status !== 'active' || this.db.credentials[u.id] !== password) {
      throw new AccessDenied('That email and password do not match an active account.');
    }
    this.sess.set(SESSION_KEY, u.id);
    this.audit('signed_in', u.familyId, undefined, undefined, u);
    this.persist();
    this.pending = this.twoStep.has(u.id) || (this.passkeys.get(u.id)?.length ?? 0) > 0 ? 'two-step' : undefined;
    return this.currentSession()!;
  }

  async signOut() {
    this.pending = undefined;
    this.sess.set(SESSION_KEY, null);
  }

  async lookupInvitation(code: string) {
    const inv = this.db.invitations.find((i) => i.code === code.trim().toUpperCase() && !i.acceptedAt);
    const u = inv && this.db.users.find((x) => x.id === inv.userId);
    return u ? { email: u.email, name: u.name } : null;
  }

  async acceptInvitation(code: string, password: string): Promise<Session> {
    const inv = this.db.invitations.find((i) => i.code === code.trim().toUpperCase() && !i.acceptedAt);
    const u = inv && this.db.users.find((x) => x.id === inv.userId);
    if (!inv || !u) throw new AccessDenied('This invitation is not valid or has already been used.');
    if (password.length < 10) throw new Error('Use at least 10 characters.');
    inv.acceptedAt = nowIso();
    u.status = 'active';
    this.db.credentials[u.id] = password;
    if (u.familyId) {
      const f = this.getFamily(u.familyId);
      this.createStageTasks(f, f.advisorId, u.id);
      this.queue('member.joined', { family: f.name, name: u.name, email: u.email });
    }
    this.sess.set(SESSION_KEY, u.id);
    this.persist();
    return { user: clone(u) };
  }

  // ---------- family ----------

  async myFamily(): Promise<Family> {
    const u = this.requireRole('family');
    return clone(this.getFamily(u.familyId!));
  }

  async familyMembers(familyId: string): Promise<User[]> {
    if (!this.isGivingStaff(this.me(), familyId)) this.requireFamily(familyId);
    return clone(this.db.users.filter((x) => x.role === 'family' && x.familyId === familyId));
  }

  /** Advisor: every answer (and the read is logged). Member: their own, plus what others chose to share. */
  async answers(familyId: string): Promise<Answer[]> {
    const u = this.requireFamily(familyId);
    const all = this.db.answers.filter((a) => a.familyId === familyId);
    if (u.role === 'advisor') {
      this.audit('viewed_answers', familyId);
      this.persist();
      return clone(all.filter((a) => a.sharedWith !== 'me'));
    }
    return clone(all.filter((a) => a.userId === u.id || a.sharedWith === 'family'));
  }

  async answerCounts(familyId: string): Promise<Record<string, number>> {
    this.requireFamily(familyId);
    const out: Record<string, number> = {};
    for (const a of this.db.answers) if (a.familyId === familyId && a.text.trim()) out[a.userId] = (out[a.userId] ?? 0) + 1;
    return out;
  }

  async saveAnswer(questionId: string, text: string, sharedWith: ShareLevel): Promise<Answer> {
    const u = this.requireRole('family');
    let a = this.db.answers.find((x) => x.userId === u.id && x.questionId === questionId);
    if (a) Object.assign(a, { text, sharedWith, updatedAt: nowIso() });
    else {
      a = { id: id(), userId: u.id, familyId: u.familyId!, questionId, text, sharedWith, updatedAt: nowIso() };
      this.db.answers.push(a);
    }
    this.persist();
    return clone(a);
  }

  /** Ratings are private to the person and their advisor. */
  async ratings(familyId: string): Promise<Rating[]> {
    const u = this.requireFamily(familyId);
    const all = this.db.ratings.filter((r) => r.familyId === familyId);
    return clone(u.role === 'advisor' ? all : all.filter((r) => r.userId === u.id));
  }

  async ratingHistory(familyId: string): Promise<RatingCheckIn[]> {
    const u = this.requireFamily(familyId);
    const all = this.history().filter((r) => r.familyId === familyId);
    return clone((u.role === 'advisor' ? all : all.filter((r) => r.userId === u.id)).sort((a, b) => a.day.localeCompare(b.day)));
  }

  /** Check-ins, seeded for the demo with two earlier rounds so the change over a year shows. */
  private history(): RatingCheckIn[] {
    if (!this.db.ratingHistory) {
      const ago = (m: number) => dayOf(new Date(new Date().getFullYear(), new Date().getMonth() - m, 12));
      const past: Record<string, [number, number][]> = { Family: [[4, 7], [5, 8]], Legacy: [[3, 6], [3, 7]], Faith: [[6, 8], [7, 8]], Health: [[5, 7], [5, 7]], Business: [[7, 8], [6, 8]], Giving: [[3, 6], [4, 7]] };
      this.db.ratingHistory = this.db.ratings.flatMap((r) => [
        ...(r.userId === 'u-margaret' && past[r.area] ? past[r.area].map(([n, h], i) => ({ userId: r.userId, familyId: r.familyId, area: r.area, day: ago(12 - i * 6), now: n, hope: h })) : []),
        { userId: r.userId, familyId: r.familyId, area: r.area, day: r.updatedAt.slice(0, 10), now: r.now, hope: r.hope },
      ]);
    }
    return this.db.ratingHistory;
  }

  async saveRating(area: string, now: number, hope: number): Promise<Rating> {
    const u = this.requireRole('family');
    const clamp = (n: number) => Math.max(1, Math.min(10, Math.round(n)));
    let r = this.db.ratings.find((x) => x.userId === u.id && x.area === area);
    if (r) Object.assign(r, { now: clamp(now), hope: clamp(hope), updatedAt: nowIso() });
    else {
      r = { userId: u.id, familyId: u.familyId!, area, now: clamp(now), hope: clamp(hope), updatedAt: nowIso() };
      this.db.ratings.push(r);
    }
    const h = this.history(), day = dayOf(new Date());
    const c = h.find((x) => x.userId === u.id && x.area === area && x.day === day);
    if (c) Object.assign(c, { now: r.now, hope: r.hope });
    else h.push({ userId: u.id, familyId: r.familyId, area, day, now: r.now, hope: r.hope });
    this.persist();
    return clone(r);
  }

  async documents(familyId: string): Promise<Doc[]> {
    const u = this.requireFamily(familyId);
    return clone(this.db.docs.filter((d) => d.familyId === familyId && this.canSeeDoc(u, d)));
  }

  async uploadDocument(title: string, file: FileRef, shareWithFamily: boolean): Promise<Doc> {
    const u = this.requireRole('family');
    this.checkFile(file);
    if (!title.trim()) throw new Error('Give the document a title.');
    const d: Doc = {
      id: id(), familyId: u.familyId!, title: title.trim(), kind: 'submission', status: 'submitted',
      audience: shareWithFamily ? 'family' : 'author', authorId: u.id, body: '', file, createdAt: nowIso(),
    };
    this.db.docs.push(d);
    this.audit('uploaded_document', d.familyId, d.title, d.id);
    this.persist();
    return clone(d);
  }

  async recordDocumentView(docId: string) {
    const u = this.me();
    const d = this.db.docs.find((x) => x.id === docId);
    if (!d || !this.canSeeDoc(u, d)) throw new AccessDenied();
    this.audit('viewed_document', d.familyId, d.title, d.id);
    this.persist();
  }

  private checkTravel(d: TravelDetails) {
    const allowed = ['from_city', 'airport', 'arrive', 'depart', 'cabin', 'seat', 'loyalty', 'transfer', 'room', 'sharing', 'dietary', 'allergy', 'dietary_note', 'access', 'access_note', 'note'];
    const k = Object.keys(d).find((x) => !allowed.includes(x));
    if (k) throw new Error(`Unexpected travel detail: ${k}`);
    if (!d.from_city?.trim()) throw new Error('Say where you are travelling from.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.arrive ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(d.depart ?? '')) throw new Error('Give your arrival and departure dates.');
    if (d.depart < d.arrive) throw new Error('Departure comes after arrival.');
    if (!['economy', 'premium', 'business', 'first', 'own'].includes(d.cabin)) throw new Error('Choose how you would like to fly.');
    if (!['car', 'own', 'unsure'].includes(d.transfer)) throw new Error('Choose how you will get from the airport.');
    if (!['king', 'twin', 'suite', 'accessible'].includes(d.room)) throw new Error('Choose a room.');
  }

  async myTravel(): Promise<TravelRequest[]> {
    const u = this.me();
    return clone((this.db.travel ?? []).filter((t) => t.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async submitTravel(reqId: string | null, trip: string, details: TravelDetails): Promise<string> {
    const u = this.me();
    if (u.role !== 'family' || u.status !== 'active' || !u.familyId) throw new AccessDenied('Only family members send travel preferences.');
    this.checkTravel(details);
    const all = (this.db.travel ??= []);
    let r = reqId ? all.find((t) => t.id === reqId && t.userId === u.id) : undefined;
    if (reqId) {
      if (!r || !['submitted', 'in_hand'].includes(r.status)) throw new Error('This request has been booked. Message us to change it.');
      Object.assign(r, { details, trip: trip.trim() || r.trip, status: 'submitted', updatedAt: nowIso() });
    } else {
      r = { id: id(), familyId: u.familyId, userId: u.id, trip: trip.trim() || 'Cornerstone', details, status: 'submitted', opsNote: '', createdAt: nowIso(), updatedAt: nowIso() };
      all.push(r);
    }
    for (const s of this.db.users.filter((x) => x.role === 'advisor' && x.teamRole === 'ops' && x.status === 'active'))
      this.notify(s.id, u.id, 'request', `${u.name} ${reqId ? 'changed' : 'sent'} travel preferences: ${r.trip}`, u.familyId, '/family/travel', '/advisor/travel');
    this.persist();
    return r.id;
  }

  async travelRequests(): Promise<TravelRequest[]> {
    const u = this.me();
    if (u.role !== 'advisor' || u.teamRole !== 'ops') throw new AccessDenied('Travel requests go to Ops.');
    return clone((this.db.travel ?? []).map((t) => {
      const p = this.db.users.find((x) => x.id === t.userId);
      return { ...t, userName: p?.name, userEmail: p?.email, familyName: this.db.families.find((f) => f.id === t.familyId)?.name };
    }).sort((a, b) => Number(b.status === 'submitted') - Number(a.status === 'submitted') || b.updatedAt.localeCompare(a.updatedAt)));
  }

  async setTravelStatus(reqId: string, status: TravelStatus, note: string) {
    const u = this.me();
    if (u.role !== 'advisor' || u.teamRole !== 'ops') throw new AccessDenied('Travel requests go to Ops.');
    const r = (this.db.travel ?? []).find((t) => t.id === reqId);
    if (!r) throw new Error('No such request.');
    Object.assign(r, { status, opsNote: note, updatedAt: nowIso() });
    if (status === 'in_hand' || status === 'booked')
      this.notify(r.userId, u.id, 'request', `${status === 'booked' ? 'Your travel is booked: ' : 'We are arranging your travel: '}${r.trip}`, r.familyId, '/family/travel', '/advisor/travel');
    this.persist();
  }

  /** The demonstration directory. Firm names are invented. */
  private specialistList(): Specialist[] {
    return (this.db.specialists ??= DEMO_SPECIALISTS.map((x) => ({ ...x })));
  }

  private isOps(u: User) { return u.role === 'advisor' && u.teamRole === 'ops' && u.status === 'active'; }

  async specialists(): Promise<Specialist[]> {
    const u = this.me();
    if (u.role !== 'family' && u.role !== 'advisor') return [];
    return clone(this.specialistList().filter((x) => u.role === 'advisor' || listing(x).shown).sort((a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name)));
  }

  async saveSpecialist(x: Omit<Specialist, 'id'> & { id?: string }): Promise<string> {
    const u = this.me();
    if (!this.isOps(u)) throw new AccessDenied('Only Operations edits the specialist list.');
    if (!x.name.trim()) throw new Error('Give the firm a name.');
    if (x.website && !/^https:\/\/\S+$/.test(x.website)) throw new Error('The website must start with https://');
    if (x.checkedOn && x.checkedOn > new Date().toISOString().slice(0, 10)) throw new Error('The check date cannot be in the future.');
    const list = this.specialistList();
    const row: Specialist = { ...x, id: x.id ?? id(), name: x.name.trim(), commercial: x.commercial === null ? null : x.commercial.trim(), checkedOn: x.checkedOn || undefined, askedFor: x.askedFor.filter(Boolean).slice(0, 8) };
    const i = list.findIndex((s) => s.id === x.id);
    if (x.id && i < 0) throw new Error('No such specialist.');
    if (i >= 0) list[i] = row; else list.push(row);
    this.persist();
    return row.id;
  }

  async requestSpecialist(specialistId: string, need: string, shareJourney: boolean, commercialSeen: string): Promise<string> {
    const u = this.me();
    if (u.role !== 'family' || u.status !== 'active' || !u.familyId) throw new AccessDenied('Only family members ask for introductions.');
    const sp = this.specialistList().find((x) => x.id === specialistId && listing(x).shown);
    if (!sp) throw new Error('This specialist is not available.');
    if (sp.commercial && commercialSeen !== sp.commercial) throw new Error('Please read how Entruvant works with this firm first.');
    if (!need.trim()) throw new Error('Say briefly what you need.');
    const all = (this.db.specialistRequests ??= []);
    if (all.some((r) => r.specialistId === specialistId && r.userId === u.id && r.status === 'requested')) throw new Error('You have already asked for this introduction. We will be in touch.');
    const r = { id: id(), specialistId, familyId: u.familyId, userId: u.id, need: need.trim(), shareJourney, commercialSeen: sp.commercial ?? '', status: 'requested' as const, opsNote: '', createdAt: nowIso(), updatedAt: nowIso() };
    all.push(r);
    const ops = this.db.users.filter((x) => this.isOps(x));
    for (const s of ops) this.notify(s.id, u.id, 'request', `${u.name} asked for an introduction`, u.familyId, '/family/specialists', '/advisor/specialists');
    const adv = this.getFamily(u.familyId).advisorId;
    if (!ops.some((o) => o.id === adv)) this.notify(adv, u.id, 'request', `${u.name} asked for an introduction`, u.familyId, '/family/specialists', '/advisor/specialists');
    this.persist();
    return r.id;
  }

  async specialistRequests(): Promise<SpecialistRequest[]> {
    const u = this.me();
    const list = this.specialistList();
    return clone((this.db.specialistRequests ?? [])
      .filter((r) => (u.role === 'family' && r.userId === u.id) || (u.role === 'advisor' && (this.isOps(u) || this.getFamily(r.familyId).advisorId === u.id)))
      .map((r) => {
        const sp = list.find((x) => x.id === r.specialistId);
        return { ...r, specialistName: sp?.name ?? '', area: sp?.area ?? 'other', familyName: this.getFamily(r.familyId).name, userName: this.db.users.find((x) => x.id === r.userId)?.name ?? '' };
      })
      .sort((a, b) => Number(b.status === 'requested') - Number(a.status === 'requested') || b.updatedAt.localeCompare(a.updatedAt)));
  }

  async setSpecialistRequest(reqId: string, status: SpecialistRequestStatus, note: string) {
    const u = this.me();
    if (!this.isOps(u)) throw new AccessDenied('Only Operations makes introductions.');
    const r = (this.db.specialistRequests ?? []).find((x) => x.id === reqId);
    if (!r) throw new Error('No such request.');
    Object.assign(r, { status, opsNote: note, updatedAt: nowIso() });
    if (status === 'introduced' || status === 'declined')
      this.notify(r.userId, u.id, 'request', status === 'introduced' ? 'Your introduction has been made' : 'An update on your introduction', r.familyId, '/family/specialists', '/advisor/specialists');
    this.persist();
  }

  private partnerEditor(u: User) { return u.role === 'advisor' && u.status === 'active' && (u.teamRole === 'ops' || u.teamRole === 'sales'); }

  /** Which partnership the caller may read: their own as a partner, any as staff. */
  private partnerScope(pid?: string | null): string {
    const u = this.me();
    if (u.role === 'partner' && u.status === 'active' && u.partnerId) {
      if (pid && pid !== u.partnerId) throw new AccessDenied('Not your partnership.');
      return u.partnerId;
    }
    if (u.role === 'advisor' && u.status === 'active' && pid && this.db.partners.some((p) => p.id === pid)) return pid;
    throw new AccessDenied('Not available.');
  }

  private partnerSeed() {
    if (!this.db.partnerWorkspaces) {
      this.db.partnerWorkspaces = [{
        partnerId: 'p-harbour', leadId: 'u-heath', updatedAt: nowIso(),
        opportunity: 'Harbour Forum members lead companies and families, and many face a transition they have not planned for. Together we offer them a faith-led path to prepare the next generation: a Legacy Snapshot for any member who asks, and a cohort that walks the Entruvant Journey together.',
        agreement: [
          { heading: 'Purpose', text: 'To bring the Entruvant Journey to Harbour Forum members and their families.' },
          { heading: 'Term', text: 'Twelve months from signing, reviewed together at six months.' },
          { heading: 'What Harbour Forum does', text: 'Introduces the cohort to members, hosts one gathering, and names a contact.' },
          { heading: 'What Entruvant does', text: 'Runs the cohort, reports progress to Harbour Forum as counts only, and never shares what a family says.' },
          { heading: 'Confidentiality', text: 'Harbour Forum sees which families it introduced and their stage. Nothing a family writes, answers or uploads is shared.' },
        ],
      }];
      this.db.partnerPlan = [
        { id: 'pp1', partnerId: 'p-harbour', title: 'Announce the Spring cohort to members', owner: 'partner', due: '2027-01-20', createdBy: 'u-heath', createdAt: nowIso() },
        { id: 'pp2', partnerId: 'p-harbour', title: 'Send the co-branded invitation', owner: 'entruvant', due: '2027-01-15', doneAt: nowIso(), createdBy: 'u-heath', createdAt: nowIso() },
        { id: 'pp3', partnerId: 'p-harbour', title: 'Confirm the venue for the cohort gathering', owner: 'partner', due: '2027-02-10', createdBy: 'u-heath', createdAt: nowIso() },
      ];
      this.db.partnerDocs = [{
        id: 'pd1', partnerId: 'p-harbour', title: 'An invitation to the Family Legacy Cohort', kind: 'invitation', published: true, createdAt: nowIso(), updatedAt: nowIso(),
        body: 'Dear members,\n\nEvery family will hand over what it has built. Not every family is ready to receive it.\n\nThis spring, Harbour Forum and Entruvant invite you and your family to walk the Entruvant Journey together, as a cohort of up to forty families.\n\nIt begins with a Legacy Snapshot: fifteen questions, about one hour, complimentary.\n\nWith every blessing,\nCEF and Entruvant',
      }];
    }
  }

  async partnerWorkspace(pid?: string): Promise<PartnerWorkspace> {
    const p = this.partnerScope(pid);
    this.partnerSeed();
    const w = this.db.partnerWorkspaces!.find((x) => x.partnerId === p);
    return clone({ partnerId: p, partnerName: this.db.partners.find((x) => x.id === p)!.name, opportunity: w?.opportunity ?? '', agreement: w?.agreement ?? [],
      leadId: w?.leadId, leadName: w?.leadId ? this.db.users.find((x) => x.id === w.leadId)?.name : undefined, updatedAt: w?.updatedAt });
  }

  async savePartnerWorkspace(pid: string, opportunity: string, agreement: PartnerWorkspace['agreement'], leadId: string | null) {
    if (!this.partnerEditor(this.me())) throw new AccessDenied('Sales and Operations edit partnerships.');
    if (!this.db.partners.some((p) => p.id === pid)) throw new Error('No such partner.');
    if (agreement.length > 12 || agreement.some((a) => !a.heading.trim() || a.heading.length > 120 || a.text.length > 1500)) throw new Error('Each part of the agreement outline needs a heading (and at most 1,500 characters of text).');
    if (leadId && !this.db.users.some((x) => x.id === leadId && x.role === 'advisor' && x.status === 'active')) throw new Error('The lead must be on the team.');
    this.partnerSeed();
    const all = this.db.partnerWorkspaces!;
    const row = { partnerId: pid, opportunity, agreement, leadId: leadId ?? undefined, updatedAt: nowIso() };
    const i = all.findIndex((x) => x.partnerId === pid);
    if (i >= 0) all[i] = row; else all.push(row);
    this.persist();
  }

  async partnerPlan(pid?: string): Promise<PartnerPlanItem[]> {
    const p = this.partnerScope(pid);
    this.partnerSeed();
    const me = this.me();
    return clone(this.db.partnerPlan!.filter((x) => x.partnerId === p)
      .map(({ partnerId: _, createdBy, ...x }) => ({ ...x, createdByName: this.db.users.find((u) => u.id === createdBy)?.name ?? 'Entruvant', mine: createdBy === me.id }))
      .sort((a, b) => Number(!!a.doneAt) - Number(!!b.doneAt) || (a.due ?? '9999').localeCompare(b.due ?? '9999')));
  }

  async savePartnerPlanItem(itemId: string | null, pid: string | null, title: string, owner: PartnerPlanItem['owner'], due: string | null): Promise<string> {
    const u = this.me();
    this.partnerSeed();
    const all = this.db.partnerPlan!;
    if (!title.trim()) throw new Error('Give the item a title.');
    if (!itemId) {
      const p = this.partnerScope(pid);
      if (u.role !== 'partner' && !this.partnerEditor(u)) throw new AccessDenied('Sales and Operations edit partnerships.');
      const row = { id: id(), partnerId: p, title: title.trim(), owner, due: due || undefined, createdBy: u.id, createdAt: nowIso() };
      all.push(row);
      if (u.role === 'partner') {
        const lead = this.db.partnerWorkspaces!.find((w) => w.partnerId === p)?.leadId ?? this.db.users.find((x) => x.teamRole === 'sales')?.id;
        this.notify(lead, u.id, 'task', `${this.db.partners.find((x) => x.id === p)!.name} added to the joint plan`, undefined, '/partner/plan', `/advisor/partners/${p}`);
      }
      this.persist();
      return row.id;
    }
    const r = all.find((x) => x.id === itemId);
    if (!r) throw new Error('No such item.');
    this.partnerScope(r.partnerId);
    if (!(this.partnerEditor(u) || (u.role === 'partner' && r.createdBy === u.id))) throw new AccessDenied('You can change only the items you added.');
    Object.assign(r, { title: title.trim(), owner, due: due || undefined });
    this.persist();
    return r.id;
  }

  async setPartnerPlanDone(itemId: string, done: boolean) {
    const u = this.me();
    this.partnerSeed();
    const r = this.db.partnerPlan!.find((x) => x.id === itemId);
    if (!r) throw new Error('No such item.');
    this.partnerScope(r.partnerId);
    if (u.role !== 'partner' && !this.partnerEditor(u)) throw new AccessDenied('Sales and Operations edit partnerships.');
    r.doneAt = done ? (r.doneAt ?? nowIso()) : undefined;
    this.persist();
  }

  async deletePartnerPlanItem(itemId: string) {
    const u = this.me();
    this.partnerSeed();
    const r = this.db.partnerPlan!.find((x) => x.id === itemId);
    if (!r) throw new Error('No such item.');
    this.partnerScope(r.partnerId);
    if (!(this.partnerEditor(u) || (u.role === 'partner' && r.createdBy === u.id))) throw new AccessDenied('You can remove only the items you added.');
    this.db.partnerPlan = this.db.partnerPlan!.filter((x) => x.id !== itemId);
    this.persist();
  }

  async partnerImpact(pid?: string): Promise<PartnerImpact> {
    const p = this.partnerScope(pid);
    const fams = this.db.families.filter((f) => f.partnerId === p);
    const ids = new Set(fams.map((f) => f.id));
    const open = this.me().role === 'advisor' || fams.length >= 3;
    const inStage: PartnerImpact['inStage'] = {};
    for (const f of fams) inStage[f.stage] = (inStage[f.stage] ?? 0) + 1;
    return {
      introductions: this.db.introductions.filter((i) => i.partnerId === p).length, families: fams.length, inStage,
      members: open ? this.db.users.filter((x) => x.role === 'family' && x.status === 'active' && x.familyId && ids.has(x.familyId)).length : null,
      lessons: open ? this.db.progress.filter((x) => ids.has(x.familyId)).length : null,
      badges: open ? (this.db.badges ?? []).filter((x) => ids.has(x.familyId)).length : null,
    };
  }

  async partnerDocs(pid?: string): Promise<PartnerDoc[]> {
    const p = this.partnerScope(pid);
    this.partnerSeed();
    const staff = this.me().role === 'advisor';
    return clone(this.db.partnerDocs!.filter((d) => d.partnerId === p && (d.published || staff)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }

  async savePartnerDoc(docId: string | null, pid: string, title: string, kind: PartnerDocKind, body: string, published: boolean): Promise<string> {
    if (!this.partnerEditor(this.me())) throw new AccessDenied('Sales and Operations write partner documents.');
    if (!title.trim()) throw new Error('Give the document a title.');
    this.partnerSeed();
    const all = this.db.partnerDocs!;
    if (!docId) {
      if (!this.db.partners.some((p) => p.id === pid)) throw new Error('No such partner.');
      const d: PartnerDoc = { id: id(), partnerId: pid, title: title.trim(), kind, body, published, createdAt: nowIso(), updatedAt: nowIso() };
      all.push(d);
      this.persist();
      return d.id;
    }
    const d = all.find((x) => x.id === docId);
    if (!d) throw new Error('No such document.');
    Object.assign(d, { title: title.trim(), kind, body, published, updatedAt: nowIso() });
    this.persist();
    return d.id;
  }

  async deletePartnerDoc(docId: string) {
    if (!this.partnerEditor(this.me())) throw new AccessDenied('Sales and Operations write partner documents.');
    this.partnerSeed();
    this.db.partnerDocs = this.db.partnerDocs!.filter((d) => d.id !== docId);
    this.persist();
  }

  async staffPartners(): Promise<StaffPartner[]> {
    const u = this.me();
    if (u.role !== 'advisor' || u.status !== 'active') throw new AccessDenied('For the team.');
    this.partnerSeed();
    return this.db.partners.map((p) => {
      const lead = this.db.partnerWorkspaces!.find((w) => w.partnerId === p.id)?.leadId;
      return { id: p.id, name: p.name, families: this.db.families.filter((f) => f.partnerId === p.id).length,
        openItems: this.db.partnerPlan!.filter((x) => x.partnerId === p.id && !x.doneAt).length, leadName: lead ? this.db.users.find((x) => x.id === lead)?.name : undefined };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }

  private charitySeed() {
    if (this.db.gifts) return;
    const day = (n: number, h = 18) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d.toISOString(); };
    this.db.gifts = [
      { id: 'g1', charityId: 'c-eastside', familyId: 'f-avery', kind: 'pledge', purpose: 'Winter beds', giftDate: '2027-01-10', status: 'pledged', named: false, updatedAt: nowIso() },
      { id: 'g2', charityId: 'c-eastside', familyId: 'f-okafor', kind: 'gift', purpose: 'Evening meals', giftDate: '2026-11-28', status: 'received', named: true, updatedAt: nowIso() },
    ];
    this.db.charityUpdates = [{ id: 'cu1', charityId: 'c-eastside', title: 'Forty beds open this winter', body: 'Thanks to the families who give with us, the shelter opened forty beds on the first cold night of December. Every bed was taken by midnight.\n\nWe will write again in January.', createdAt: nowIso() }];
    this.db.volunteerSlots = [
      { id: 'vs1', charityId: 'c-eastside', title: 'Serve the evening meal', startsAt: day(5), endsAt: day(5, 21), place: 'Main hall, Eastside', spots: 4, details: 'Arrive fifteen minutes early. Aprons provided.' },
      { id: 'vs2', charityId: 'c-eastside', title: 'Sort winter coats', startsAt: day(12, 10), endsAt: day(12, 13), place: 'Donations room', spots: 6, details: '' },
    ];
    this.db.volunteerSignups = [];
    this.db.ddItems = [{ id: 'dd1', charityId: 'c-eastside', item: 'registration', title: 'Charity registration', link: 'https://example.org/registration', note: '', status: 'reviewed', reviewNote: '', updatedAt: nowIso() }];
  }

  private givingTeam(u: User) { return u.role === 'advisor' && u.status === 'active' && (u.teamRole === 'ops' || u.teamRole === 'giving'); }
  private givingStaffOf(u: User, familyId: string) {
    const f = this.db.families.find((x) => x.id === familyId);
    return u.role === 'advisor' && u.status === 'active' && !!f && (f.advisorId === u.id || f.givingAdvisorId === u.id);
  }
  private givesTo(familyId: string | undefined, charityId: string) { return !!familyId && (this.db.gifts ?? []).some((g) => g.familyId === familyId && g.charityId === charityId); }
  private charityName(id: string) { return this.db.charities.find((c) => c.id === id)?.name ?? ''; }

  async giftList(): Promise<CharityGift[]> {
    const u = this.me();
    this.charitySeed();
    return clone(this.db.gifts!.filter((g) =>
      (u.role === 'charity' && g.charityId === u.charityId) || (u.role === 'family' && g.familyId === u.familyId) || (u.role === 'advisor' && (this.givingTeam(u) || this.givingStaffOf(u, g.familyId))))
      .map((g) => ({ ...g, charityName: this.charityName(g.charityId), familyId: u.role === 'charity' ? undefined : g.familyId,
        familyName: u.role !== 'charity' || g.named ? this.getFamily(g.familyId).name : undefined }))
      .sort((a, b) => (b.giftDate ?? '9999').localeCompare(a.giftDate ?? '9999')));
  }

  async recordGift(gid: string | null, charityId: string, familyId: string, kind: CharityGift['kind'], purpose: string, giftDate: string | null): Promise<string> {
    const u = this.me();
    this.charitySeed();
    if (!gid) {
      if (!(this.givingTeam(u) || this.givingStaffOf(u, familyId))) throw new AccessDenied('Giving staff record gifts.');
      if (!this.db.charities.some((c) => c.id === charityId)) throw new Error('No such charity.');
      const g = { id: id(), charityId, familyId, kind, purpose, giftDate: giftDate || undefined, status: 'pledged' as const, named: false, updatedAt: nowIso() };
      this.db.gifts!.push(g);
      this.notifyCharity(charityId, u.id, 'document', 'A family has made a gift or pledge through Entruvant', '/charity');
      this.persist();
      return g.id;
    }
    const g = this.db.gifts!.find((x) => x.id === gid);
    if (!g) throw new Error('No such gift.');
    if (!(this.givingTeam(u) || this.givingStaffOf(u, g.familyId))) throw new AccessDenied('Giving staff record gifts.');
    Object.assign(g, { kind, purpose, giftDate: giftDate || undefined, updatedAt: nowIso() });
    this.persist();
    return g.id;
  }

  async setGiftNamed(gid: string, named: boolean) {
    const u = this.me();
    this.charitySeed();
    const g = this.db.gifts!.find((x) => x.id === gid);
    if (!g || u.role !== 'family' || g.familyId !== u.familyId) throw new AccessDenied('Only the family decides whether it is named.');
    g.named = named; g.updatedAt = nowIso();
    this.persist();
  }

  async setGiftStatus(gid: string, status: CharityGift['status']) {
    const u = this.me();
    this.charitySeed();
    const g = this.db.gifts!.find((x) => x.id === gid);
    if (!g) throw new Error('No such gift.');
    if (!((u.role === 'charity' && u.charityId === g.charityId && (status === 'received' || status === 'thanked')) || this.givingTeam(u) || this.givingStaffOf(u, g.familyId))) throw new AccessDenied('Not allowed.');
    const was = g.status;
    g.status = status; g.updatedAt = nowIso();
    if (status === 'thanked' && was !== 'thanked')
      for (const m of this.db.users.filter((x) => x.familyId === g.familyId && x.role === 'family' && x.status === 'active'))
        this.notify(m.id, u.id, 'document', 'A charity you give to has said thank you', g.familyId, '/family/giving/charities', '/advisor/giving');
    this.persist();
  }

  async charityUpdates(): Promise<CharityUpdate[]> {
    const u = this.me();
    this.charitySeed();
    return clone(this.db.charityUpdates!.filter((x) => (u.role === 'charity' && x.charityId === u.charityId) || (u.role === 'family' && this.givesTo(u.familyId, x.charityId)) || u.role === 'advisor')
      .map((x) => ({ ...x, charityName: this.charityName(x.charityId) })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async postCharityUpdate(title: string, body: string): Promise<string> {
    const u = this.me();
    if (u.role !== 'charity' || !u.charityId) throw new AccessDenied('Only the charity posts its updates.');
    if (!title.trim() || !body.trim()) throw new Error('Give the update a title and some words.');
    this.charitySeed();
    const x = { id: id(), charityId: u.charityId, title: title.trim(), body: body.trim(), createdAt: nowIso() };
    this.db.charityUpdates!.push(x);
    for (const m of this.db.users.filter((p) => p.role === 'family' && p.status === 'active' && this.givesTo(p.familyId, u.charityId!)))
      this.notify(m.id, u.id, 'document', 'An update from a charity you give to', m.familyId, '/family/giving/charities', '/advisor/giving');
    this.persist();
    return x.id;
  }

  async deleteCharityUpdate(uid: string) {
    const u = this.me();
    this.charitySeed();
    const x = this.db.charityUpdates!.find((c) => c.id === uid);
    if (!x || u.role !== 'charity' || x.charityId !== u.charityId) throw new AccessDenied('Not allowed.');
    this.db.charityUpdates = this.db.charityUpdates!.filter((c) => c.id !== uid);
    this.persist();
  }

  async volunteerRota(): Promise<VolunteerSlot[]> {
    const u = this.me();
    this.charitySeed();
    const now = nowIso();
    const signups = this.db.volunteerSignups!;
    return clone(this.db.volunteerSlots!.filter((s) => (u.role === 'charity' && s.charityId === u.charityId) || (u.role === 'family' && this.givesTo(u.familyId, s.charityId) && s.endsAt > now) || u.role === 'advisor')
      .map((s) => {
        const who = signups.filter((v) => v.slotId === s.id);
        return { ...s, charityName: this.charityName(s.charityId), taken: who.length, mine: who.some((v) => v.userId === u.id),
          volunteers: u.role === 'charity' ? who.map((v) => this.db.users.find((x) => x.id === v.userId)?.name ?? '') : undefined };
      }).sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
  }

  async saveVolunteerSlot(sid: string | null, x: { title: string; startsAt: string; endsAt: string; place: string; spots: number; details: string }): Promise<string> {
    const u = this.me();
    if (u.role !== 'charity' || !u.charityId) throw new AccessDenied('Only the charity runs its rota.');
    if (!x.title.trim()) throw new Error('Give the slot a title.');
    if (!(x.endsAt > x.startsAt)) throw new Error('A slot ends after it starts.');
    if (!(x.spots >= 1 && x.spots <= 200)) throw new Error('Between 1 and 200 places.');
    this.charitySeed();
    const all = this.db.volunteerSlots!;
    if (!sid) { const s = { id: id(), charityId: u.charityId, ...x, title: x.title.trim() }; all.push(s); this.persist(); return s.id; }
    const s = all.find((v) => v.id === sid && v.charityId === u.charityId);
    if (!s) throw new Error('No such slot.');
    Object.assign(s, x);
    this.persist();
    return s.id;
  }

  async deleteVolunteerSlot(sid: string) {
    const u = this.me();
    this.charitySeed();
    if (u.role !== 'charity' || !this.db.volunteerSlots!.some((s) => s.id === sid && s.charityId === u.charityId)) throw new AccessDenied('Not allowed.');
    this.db.volunteerSlots = this.db.volunteerSlots!.filter((s) => s.id !== sid);
    this.persist();
  }

  async volunteer(slotId: string, on: boolean) {
    const u = this.me();
    this.charitySeed();
    const s = this.db.volunteerSlots!.find((x) => x.id === slotId);
    if (!s || u.role !== 'family' || !this.givesTo(u.familyId, s.charityId)) throw new AccessDenied('This slot is not open to you.');
    const all = this.db.volunteerSignups!;
    if (!on) { this.db.volunteerSignups = all.filter((v) => !(v.slotId === slotId && v.userId === u.id)); this.persist(); return; }
    if (s.endsAt <= nowIso()) throw new Error('This slot has passed.');
    if (all.some((v) => v.slotId === slotId && v.userId === u.id)) return;
    if (all.filter((v) => v.slotId === slotId).length >= s.spots) throw new Error('This slot is full.');
    all.push({ slotId, userId: u.id, at: nowIso() });
    this.persist();
  }

  async ddItems(charityId?: string): Promise<DdItem[]> {
    const u = this.me();
    this.charitySeed();
    const c = u.role === 'charity' ? u.charityId : this.givingTeam(u) ? charityId : undefined;
    if (!c) throw new AccessDenied('Due diligence documents are for the charity and the Giving team.');
    return clone(this.db.ddItems!.filter((d) => d.charityId === c));
  }

  async saveDdItem(iid: string | null, item: DdItemKind, title: string, file: FileRef | null, link: string, note: string, expiresOn: string | null = null): Promise<string> {
    const u = this.me();
    if (u.role !== 'charity' || !u.charityId) throw new AccessDenied('Only the charity provides its documents.');
    if (!title.trim()) throw new Error('Give the document a title.');
    if (link && !/^https:\/\/\S+$/.test(link)) throw new Error('A link must start with https://');
    this.charitySeed();
    const all = this.db.ddItems!;
    let d = iid ? all.find((x) => x.id === iid && x.charityId === u.charityId) : undefined;
    if (iid && !d) throw new Error('No such document.');
    if (!(file || link || d?.file)) throw new Error('Attach a file or give a link.');
    if (!d) { d = { id: id(), charityId: u.charityId, item, title: title.trim(), file: file ?? undefined, link, note, status: 'provided', reviewNote: '', updatedAt: nowIso(), expiresOn: expiresOn || undefined }; all.push(d); }
    else Object.assign(d, { item, title: title.trim(), file: file ?? d.file, link, note, status: 'provided', updatedAt: nowIso(), expiresOn: expiresOn || undefined });
    this.notifyGivingTeam(u.id, 'document', `${this.charityName(u.charityId)} provided a due diligence document`, `/advisor/charities/${u.charityId}`);
    this.persist();
    return d.id;
  }

  async reviewDdItem(iid: string, status: DdItem['status'], note: string) {
    if (!this.givingTeam(this.me())) throw new AccessDenied('The Giving team reviews documents.');
    this.charitySeed();
    const d = this.db.ddItems!.find((x) => x.id === iid);
    if (!d) throw new Error('No such document.');
    Object.assign(d, { status, reviewNote: note, updatedAt: nowIso() });
    if (status !== 'provided') this.notifyCharity(d.charityId, this.me().id, 'document', status === 'questions' ? 'The Giving team has a question about a document' : 'The Giving team has reviewed a document', '/charity/documents');
    this.persist();
  }

  async staffCharities(): Promise<StaffCharity[]> {
    const u = this.me();
    if (u.role !== 'advisor' || u.status !== 'active') throw new AccessDenied('For the team.');
    this.charitySeed();
    return this.db.charities.map((c) => {
      const gs = this.db.gifts!.filter((g) => g.charityId === c.id);
      return { id: c.id, name: c.name, gifts: gs.length, families: new Set(gs.map((g) => g.familyId)).size, toReview: this.db.ddItems!.filter((d) => d.charityId === c.id && d.status === 'provided').length,
        approved: !!this.db.charityApproved?.[c.id], awaitingReply: !!(this.db.charityMessages ?? []).filter((m) => m.charityId === c.id).slice(-1)[0]?.fromCharity };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }

  private notifyCharity(charityId: string, actorId: string, kind: PortalNotification['kind'], title: string, link: string) {
    for (const m of this.db.users.filter((x) => x.role === 'charity' && x.charityId === charityId && x.status === 'active' && x.id !== actorId))
      (this.db.notifications ??= []).push({ id: id(), userId: m.id, kind, title: title.slice(0, 200), link, at: nowIso(), read: false });
  }

  private notifyGivingTeam(actorId: string, kind: PortalNotification['kind'], title: string, link: string) {
    for (const m of this.db.users.filter((x) => this.givingTeam(x))) this.notify(m.id, actorId, kind, title, undefined, '/family', link);
  }

  async charityProfile(charityId?: string): Promise<CharityProfile> {
    const u = this.me();
    this.charitySeed();
    const c = u.role === 'charity' ? u.charityId : charityId;
    const inner = (u.role === 'charity' && u.charityId === c) || (u.role === 'advisor' && u.status === 'active');
    if (!c || !(inner || (u.role === 'family' && this.givesTo(u.familyId, c)))) throw new AccessDenied('Not allowed.');
    const ch = this.db.charities.find((x) => x.id === c);
    if (!ch) throw new Error('No such charity.');
    const p = (this.db.charityProfiles ?? []).find((x) => x.charityId === c);
    const at = this.db.charityApproved?.[c];
    return { charityId: c, name: ch.name, mission: p?.mission ?? '', registration: p?.registration ?? '', website: p?.website ?? '', causes: p?.causes ?? '', regions: p?.regions ?? '',
      contactName: inner ? p?.contactName ?? '' : '', contactEmail: inner ? p?.contactEmail ?? '' : '', approved: !!at, approvedAt: at, updatedAt: p?.updatedAt };
  }

  async saveCharityProfile(charityId: string | null, f: CharityProfileFields) {
    const u = this.me();
    const c = u.role === 'charity' ? u.charityId : this.givingTeam(u) ? charityId ?? undefined : undefined;
    if (!c) throw new AccessDenied('The charity and the Giving team edit the profile.');
    if (f.website && !/^https:\/\/\S+$/.test(f.website)) throw new Error('The website must start with https://');
    if (f.contactEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.contactEmail)) throw new Error('Check the contact email.');
    const list = (this.db.charityProfiles ??= []);
    const row = { charityId: c, mission: f.mission.trim(), registration: f.registration.trim(), website: f.website.trim(), causes: f.causes.trim(), regions: f.regions.trim(),
      contactName: f.contactName.trim(), contactEmail: f.contactEmail.trim().toLowerCase(), updatedAt: nowIso() };
    const i = list.findIndex((x) => x.charityId === c);
    if (i >= 0) list[i] = row; else list.push(row);
    this.persist();
  }

  async approveCharity(charityId: string, on: boolean) {
    const u = this.me();
    if (!this.givingTeam(u)) throw new AccessDenied('The Giving team approves charities.');
    const m = (this.db.charityApproved ??= {});
    if (on) m[charityId] ??= nowIso(); else delete m[charityId];
    this.notifyCharity(charityId, u.id, 'document', on ? 'Entruvant has approved your due diligence' : 'Entruvant has paused your approval', '/charity/documents');
    this.persist();
  }

  async requestCharityReport(charityId: string, title: string, dueOn: string, note: string): Promise<string> {
    const u = this.me();
    this.charitySeed();
    if (!this.givingTeam(u)) throw new AccessDenied('The Giving team asks for reports.');
    if (!title.trim()) throw new Error('Give the request a title.');
    if (!dueOn || dueOn < new Date().toISOString().slice(0, 10)) throw new Error('Choose a due date from today on.');
    const r = { id: id(), charityId, title: title.trim(), note, dueOn, createdAt: nowIso() };
    (this.db.reportRequests ??= []).push(r);
    this.notifyCharity(charityId, u.id, 'due', 'Entruvant has asked for an impact report', '/charity/reports');
    this.persist();
    return r.id;
  }

  async deleteReportRequest(rid: string) {
    if (!this.givingTeam(this.me())) throw new AccessDenied('The Giving team manages report requests.');
    if ((this.db.charityReports ?? []).some((r) => r.requestId === rid)) throw new Error('That request has a report already.');
    this.db.reportRequests = (this.db.reportRequests ?? []).filter((r) => r.id !== rid);
    this.persist();
  }

  async reportRequests(charityId?: string): Promise<ReportRequest[]> {
    const u = this.me();
    const own = u.role === 'charity' ? u.charityId : undefined;
    if (!own && !this.givingTeam(u)) throw new AccessDenied('Report requests are for the charity and the Giving team.');
    return (this.db.reportRequests ?? []).filter((r) => (own ? r.charityId === own : !charityId || r.charityId === charityId))
      .map((r) => ({ ...r, charityName: this.charityName(r.charityId), reportId: (this.db.charityReports ?? []).find((x) => x.requestId === r.id)?.id }))
      .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  }

  async postCharityReport(requestId: string | null, title: string, period: string, summary: string, outcomes: ReportOutcome[], link: string): Promise<string> {
    const u = this.me();
    this.charitySeed();
    if (u.role !== 'charity' || !u.charityId) throw new AccessDenied('Only the charity writes its reports.');
    const c = u.charityId;
    if (requestId && !(this.db.reportRequests ?? []).some((r) => r.id === requestId && r.charityId === c)) throw new Error('No such request.');
    if (requestId && (this.db.charityReports ?? []).some((r) => r.requestId === requestId)) throw new Error('That request has a report already.');
    if (!title.trim() || !summary.trim()) throw new Error('Give the report a title and a summary.');
    if (outcomes.length > 8) throw new Error('Up to eight outcomes.');
    for (const o of outcomes) {
      if (!o.label.trim() || !o.value.trim()) throw new Error('Each outcome needs a label and a value.');
      if (/[£$€]/.test(o.label + o.value)) throw new Error('Report outcomes, not amounts of money.');
    }
    if (link && !/^https:\/\/\S+$/.test(link)) throw new Error('A link must start with https://');
    const r = { id: id(), charityId: c, requestId: requestId ?? undefined, title: title.trim(), period: period.trim(), summary: summary.trim(), outcomes, link, createdAt: nowIso() };
    (this.db.charityReports ??= []).push(r);
    for (const m of this.db.users.filter((x) => x.role === 'family' && x.status === 'active' && this.givesTo(x.familyId, c)))
      this.notify(m.id, u.id, 'document', 'An impact report from a charity you give to', m.familyId, '/family/giving/charities', '/advisor/giving');
    this.notifyGivingTeam(u.id, 'document', `${this.charityName(c)} sent an impact report`, `/advisor/charities/${c}`);
    this.persist();
    return r.id;
  }

  async charityReports(): Promise<CharityReport[]> {
    const u = this.me();
    this.charitySeed();
    return (this.db.charityReports ?? []).filter((r) => (u.role === 'charity' && r.charityId === u.charityId) || (u.role === 'family' && this.givesTo(u.familyId, r.charityId)) || (u.role === 'advisor' && u.status === 'active'))
      .map((r) => ({ ...r, charityName: this.charityName(r.charityId) })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  private visitFamilyNotify(v: { familyId: string; attendeeIds: string[]; charityId: string }, actor: string, t: string) {
    for (const a of v.attendeeIds) this.notify(a, actor, 'task', t, v.familyId, '/family/giving/charities', '/advisor/giving');
    this.notify(this.getFamily(v.familyId).advisorId, actor, 'task', t, v.familyId, '/family/giving/charities', `/advisor/charities/${v.charityId}`);
  }

  async requestVisit(r: VisitRequest): Promise<string> {
    const u = this.me();
    this.charitySeed();
    if (u.role !== 'family' || !u.familyId || !this.givesTo(u.familyId, r.charityId)) throw new AccessDenied('You can ask to give in person to charities your family gives to.');
    if (!r.consent) throw new Error('Please confirm the charity will learn your name and who is coming.');
    if (r.dates.length < 1 || r.dates.length > 3) throw new Error('Give one to three dates.');
    if (r.dates.some((d) => d < new Date().toISOString().slice(0, 10))) throw new Error('Choose dates from today on.');
    if (r.attendeeIds.length < 1 || r.attendeeIds.some((a) => !this.db.users.some((x) => x.id === a && x.familyId === u.familyId && x.role === 'family' && x.status === 'active'))) throw new Error('Choose people from your own family.');
    const v = { id: id(), familyId: u.familyId, charityId: r.charityId, kind: r.kind, dates: [...r.dates].sort(), attendeeIds: r.attendeeIds, needs: r.needs, photosOk: r.photosOk,
      status: 'requested' as const, place: '', arrival: '', charityNote: '', teamNote: '', sentToCharity: false, createdAt: nowIso() };
    (this.db.visits ??= []).push(v);
    this.notifyGivingTeam(u.id, 'task', `${u.name} asked to give in person`, `/advisor/charities/${r.charityId}`);
    this.notify(this.getFamily(u.familyId).advisorId, u.id, 'task', `${u.name} asked to give in person`, u.familyId, '/family/giving/charities', `/advisor/charities/${r.charityId}`);
    this.persist();
    return v.id;
  }

  async visits(): Promise<GivingVisit[]> {
    const u = this.me();
    this.charitySeed();
    const gt = this.givingTeam(u);
    return clone((this.db.visits ?? []).filter((v) => (u.role === 'charity' && v.charityId === u.charityId && v.sentToCharity) || (u.role === 'family' && v.familyId === u.familyId)
      || (u.role === 'advisor' && u.status === 'active' && (gt || this.getFamily(v.familyId).advisorId === u.id)))
      .map(({ attendeeIds, ...v }) => ({ ...v, familyId: u.role === 'charity' ? undefined : v.familyId, familyName: this.getFamily(v.familyId).name, charityName: this.charityName(v.charityId),
        attendees: attendeeIds.map((a) => this.db.users.find((x) => x.id === a)?.name ?? '').sort(), teamNote: u.role === 'charity' ? '' : v.teamNote })));
  }

  private visit(vid: string) {
    const v = (this.db.visits ?? []).find((x) => x.id === vid);
    if (!v) throw new Error('No such visit.');
    return v;
  }

  async sendVisitToCharity(vid: string, note: string) {
    const u = this.me();
    if (!this.givingTeam(u)) throw new AccessDenied('The Giving team arranges visits.');
    const v = this.visit(vid);
    if (v.status !== 'requested') throw new Error('Only a new request can be sent to the charity.');
    Object.assign(v, { status: 'proposed', sentToCharity: true, teamNote: note });
    this.notifyCharity(v.charityId, u.id, 'task', 'A family would like to give in person', '/charity/visits');
    this.visitFamilyNotify(v, u.id, 'Your request to give in person has gone to the charity');
    this.persist();
  }

  async respondVisit(vid: string, accept: boolean, startsAt: string | null, place: string, arrival: string, note: string) {
    const u = this.me();
    const v = this.visit(vid);
    if (u.role !== 'charity' || v.charityId !== u.charityId || !v.sentToCharity) throw new AccessDenied('No such visit.');
    if (v.status !== 'proposed' && v.status !== 'confirmed') throw new Error('This visit can no longer be changed.');
    if (accept && (!startsAt || startsAt < nowIso())) throw new Error('Choose a time in the future.');
    Object.assign(v, { status: accept ? 'confirmed' : 'declined', startsAt: accept ? startsAt : undefined, place, arrival, charityNote: note });
    this.notifyGivingTeam(u.id, 'task', `${this.charityName(v.charityId)} ${accept ? 'confirmed an in-person visit' : 'cannot host an in-person visit'}`, `/advisor/charities/${v.charityId}`);
    this.visitFamilyNotify(v, u.id, accept ? 'Your visit to a charity is confirmed' : 'Your visit to a charity could not be arranged');
    this.persist();
  }

  async cancelVisit(vid: string) {
    const u = this.me();
    const v = this.visit(vid);
    if (!((u.role === 'family' && u.familyId === v.familyId) || this.givingTeam(u))) throw new AccessDenied('No such visit.');
    if (!['requested', 'proposed', 'confirmed'].includes(v.status)) throw new Error('This visit can no longer be cancelled.');
    v.status = 'cancelled';
    if (v.sentToCharity) this.notifyCharity(v.charityId, u.id, 'task', 'An in-person visit has been cancelled', '/charity/visits');
    this.notifyGivingTeam(u.id, 'task', 'An in-person visit has been cancelled', `/advisor/charities/${v.charityId}`);
    this.visitFamilyNotify(v, u.id, 'An in-person visit to a charity has been cancelled');
    this.persist();
  }

  async completeVisit(vid: string) {
    const u = this.me();
    const v = this.visit(vid);
    if (!((u.role === 'charity' && u.charityId === v.charityId) || this.givingTeam(u))) throw new AccessDenied('No such visit.');
    if (v.status !== 'confirmed' || (v.startsAt ?? '') > nowIso()) throw new Error('Only a confirmed visit that has happened can be marked done.');
    v.status = 'done';
    this.persist();
  }

  private threadCharity(charityId?: string | null) {
    const u = this.me();
    const c = u.role === 'charity' ? u.charityId : this.givingTeam(u) ? charityId ?? undefined : undefined;
    if (!c) throw new AccessDenied('Messages are between the charity and the Giving team.');
    return { u, c };
  }

  async charityMessages(charityId?: string): Promise<CharityMessage[]> {
    const { u, c } = this.threadCharity(charityId);
    return (this.db.charityMessages ?? []).filter((m) => m.charityId === c).map((m) => ({
      id: m.id, body: m.body, createdAt: m.createdAt, author: this.db.users.find((x) => x.id === m.authorId)?.name ?? 'Entruvant', fromCharity: m.fromCharity, mine: m.authorId === u.id }));
  }

  async postCharityMessage(charityId: string | null, body: string): Promise<string> {
    const { u, c } = this.threadCharity(charityId);
    if (!body.trim()) throw new Error('Write a message first.');
    const m = { id: id(), charityId: c, authorId: u.id, fromCharity: u.role === 'charity', body: body.trim(), createdAt: nowIso() };
    (this.db.charityMessages ??= []).push(m);
    if (m.fromCharity) this.notifyGivingTeam(u.id, 'message', `New message from ${this.charityName(c)}`, `/advisor/charities/${c}`);
    else this.notifyCharity(c, u.id, 'message', 'New message from Entruvant', '/charity/messages');
    this.persist();
    return m.id;
  }

  private insightUser(): User {
    const u = this.me();
    if (u.status !== 'active' || (u.role !== 'family' && u.role !== 'advisor')) throw new AccessDenied('Insights are for families and the team.');
    return u;
  }

  async insightMarks(): Promise<InsightMark[]> {
    const u = this.insightUser();
    return clone((this.db.insightMarks ?? []).filter((m) => m.userId === u.id).map(({ userId: _, ...m }) => m));
  }

  async markInsight(slug: string, read?: boolean, saved?: boolean) {
    const u = this.insightUser();
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) throw new Error('Unknown article.');
    const all = (this.db.insightMarks ??= []);
    let m = all.find((x) => x.userId === u.id && x.slug === slug);
    if (!m) { m = { userId: u.id, slug }; all.push(m); }
    if (read !== undefined) m.readAt = read ? (m.readAt ?? nowIso()) : undefined;
    if (saved !== undefined) m.savedAt = saved ? (m.savedAt ?? nowIso()) : undefined;
    this.persist();
  }

  async insightCounts(): Promise<InsightCount[]> {
    const u = this.me();
    if (u.role !== 'advisor' || u.status !== 'active') throw new AccessDenied('Reading counts are for the team.');
    const fam = new Set(this.db.users.filter((x) => x.role === 'family').map((x) => x.id));
    const by = new Map<string, InsightCount>();
    for (const m of (this.db.insightMarks ?? []).filter((x) => fam.has(x.userId))) {
      const c = by.get(m.slug) ?? { slug: m.slug, readers: 0, saves: 0 };
      if (m.readAt) c.readers++;
      if (m.savedAt) c.saves++;
      by.set(m.slug, c);
    }
    return [...by.values()];
  }

  async featuredInsight(): Promise<string> {
    this.me();
    return this.db.featuredInsight ?? '';
  }

  async setFeaturedInsight(slug: string) {
    if (!this.isOps(this.me())) throw new AccessDenied('Operations chooses the featured article.');
    this.db.featuredInsight = slug;
    this.persist();
  }

  /** Every family starts with four folders; seeded documents are filed by type the first time. */
  private familyFolders(familyId: string): DocFolder[] {
    const all = (this.db.folders ??= []);
    if (!all.some((f) => f.familyId === familyId)) {
      const made = ['Your journey', 'Giving', 'Agreements and legal', 'Family records'].map((name, ord) => ({ id: id(), familyId, name, ord }));
      all.push(...made);
      const byKind: Partial<Record<Doc['kind'], string>> = { snapshot: made[0].id, discovery: made[0].id, blueprint: made[0].id, giving: made[1].id, agreement: made[2].id };
      for (const d of this.db.docs.filter((d) => d.familyId === familyId && !d.folderId && byKind[d.kind])) d.folderId = byKind[d.kind];
    }
    return all.filter((f) => f.familyId === familyId);
  }

  private folderFor(familyId: string, folderId: string | null | undefined): string | undefined {
    if (!folderId) return undefined;
    if (!this.familyFolders(familyId).some((f) => f.id === folderId)) throw new Error('A document is filed in its own family’s folders.');
    return folderId;
  }

  async documentFolders(familyId: string): Promise<DocFolder[]> {
    const u = this.me();
    if (!this.canReadFamily(u, familyId)) throw new AccessDenied();
    const folders = this.familyFolders(familyId);
    this.persist();
    const sorted = [...folders].sort((a, b) => a.ord - b.ord || a.name.localeCompare(b.name));
    if (u.role === 'advisor') return clone(sorted);
    const seen = new Set(this.db.docs.filter((d) => d.familyId === familyId && d.folderId && this.canSeeDoc(u, d)).map((d) => d.folderId));
    return clone(sorted.filter((f) => seen.has(f.id) || folders.some((c) => c.parentId === f.id && seen.has(c.id))));
  }

  async documentHistory(docId: string): Promise<DocVersion[]> {
    const u = this.me();
    const d = this.db.docs.find((x) => x.id === docId);
    if (!d || !this.canSeeDoc(u, d)) throw new AccessDenied();
    return clone((this.db.docVersions ?? []).filter((v) => v.documentId === docId).sort((a, b) => b.version - a.version));
  }

  async saveFolder(f: { id?: string; familyId: string; parentId?: string; name: string }): Promise<DocFolder> {
    this.requireAdvisorOf(f.familyId);
    const name = f.name.trim();
    if (!name || name.length > 60) throw new Error('Give the folder a name of up to 60 characters.');
    const folders = this.familyFolders(f.familyId);
    if (f.parentId) {
      const p = folders.find((x) => x.id === f.parentId);
      if (!p) throw new Error('A folder belongs to one family.');
      if (p.parentId) throw new Error('Folders go one level deep.');
      if (p.id === f.id) throw new Error('A folder cannot hold itself.');
    }
    if (folders.some((x) => x.id !== f.id && (x.parentId ?? '') === (f.parentId ?? '') && x.name.toLowerCase() === name.toLowerCase()))
      throw new Error('There is already a folder with that name here.');
    let out = f.id ? folders.find((x) => x.id === f.id) : undefined;
    if (f.id && !out) throw new Error('No such folder.');
    if (out) Object.assign(out, { name, parentId: f.parentId });
    else { out = { id: id(), familyId: f.familyId, parentId: f.parentId, name, ord: Math.max(-1, ...folders.map((x) => x.ord)) + 1 }; this.db.folders!.push(out); }
    this.persist();
    return clone(out);
  }

  async deleteFolder(folderId: string) {
    const f = (this.db.folders ?? []).find((x) => x.id === folderId);
    if (!f) throw new Error('No such folder.');
    this.requireAdvisorOf(f.familyId);
    if (this.db.docs.some((d) => d.folderId === folderId) || this.db.folders!.some((x) => x.parentId === folderId)) throw new Error('Move what is in this folder first.');
    this.db.folders = this.db.folders!.filter((x) => x.id !== folderId);
    this.persist();
  }

  async fileDocument(docId: string, folderId: string | null) {
    const d = this.db.docs.find((x) => x.id === docId);
    if (!d) throw new AccessDenied();
    this.requireAdvisorOf(d.familyId);
    d.folderId = this.folderFor(d.familyId, folderId);
    this.persist();
  }

  async shareMyDocument(docId: string, share: boolean) {
    const u = this.me();
    const d = this.db.docs.find((x) => x.id === docId);
    if (!d || d.forUserId !== u.id || u.familyId !== d.familyId) throw new AccessDenied('Only the person a document is for can share it.');
    if (d.status !== 'published') throw new Error('This document is not ready yet.');
    if (!!d.sharedWithFamily === share) return;
    d.sharedWithFamily = share;
    this.audit(share ? 'shared_document' : 'unshared_document', d.familyId, d.title, d.id);
    if (share) {
      const staff = `/advisor/families/${d.familyId}?tab=documents`;
      for (const x of this.db.users.filter((x) => x.familyId === d.familyId && x.role === 'family' && x.status === 'active'))
        this.notify(x.id, u.id, 'document', `${u.name} shared a document with the family: ${d.title}`, d.familyId, '/family/documents', staff);
      this.notify(this.getFamily(d.familyId).advisorId, u.id, 'document', `${u.name} shared a document with their family: ${d.title}`, d.familyId, '/family/documents', staff);
    }
    this.persist();
  }

  /** A member reads the family thread and their own private thread. The advisor reads all of them. */
  private requireThread(familyId: string, privateTo?: string): User {
    const u = this.requireFamily(familyId);
    if (!privateTo) return u;
    if (u.role === 'family' && privateTo !== u.id) throw new AccessDenied();
    const target = this.db.users.find((x) => x.id === privateTo);
    if (!target || target.familyId !== familyId) throw new AccessDenied();
    return u;
  }

  async messages(familyId: string, privateTo?: string): Promise<Message[]> {
    this.requireThread(familyId, privateTo);
    return clone(
      this.db.messages
        .filter((m) => m.familyId === familyId && (m.privateTo ?? undefined) === (privateTo ?? undefined))
        .sort((a, b) => a.at.localeCompare(b.at)),
    );
  }

  async sendMessage(familyId: string, body: string, privateTo?: string): Promise<Message> {
    const u = this.requireThread(familyId, privateTo);
    if (!body.trim()) throw new Error('Write a message first.');
    const m: Message = { id: id(), familyId, privateTo, fromUserId: u.id, body: body.trim(), at: nowIso() };
    this.db.messages.push(m);
    const what = `${privateTo ? 'New private message from ' : 'New message in the family thread from '}${u.name}`;
    const staff = `/advisor/families/${familyId}?tab=messages`;
    this.notify(this.getFamily(familyId).advisorId, u.id, 'message', what, familyId, '/family/messages', staff);
    for (const x of this.db.users.filter((x) => x.familyId === familyId && x.role === 'family' && (!privateTo || x.id === privateTo)))
      this.notify(x.id, u.id, 'message', what, familyId, '/family/messages', staff);
    this.persist();
    return clone(m);
  }

  private viewTask(t: StoredTask): Task {
    const items = (this.db.taskItems ?? []).filter((i) => i.taskId === t.id).sort((a, b) => a.position - b.position);
    return clone({
      ...t, visibility: t.visibility ?? 'family', status: t.status ?? (t.done ? 'done' : 'todo'), priority: t.priority ?? 'normal', notes: t.notes ?? '',
      position: t.position ?? 0, checklist: items, commentCount: (this.db.taskComments ?? []).filter((c) => c.taskId === t.id).length,
    });
  }

  /** Same rules as the database (migration 0013): who sees a task. */
  private canSeeTask(u: User, t: StoredTask): boolean {
    if (u.role === 'advisor') {
      if (t.familyId && this.getFamily(t.familyId).advisorId === u.id) return true;
      return !t.familyId || t.assigneeId === u.id || t.createdBy === u.id;
    }
    // Families see a task only once they reach its stage (each stage is paid for before it begins).
    return u.role === 'family' && (t.visibility ?? 'family') === 'family' && !!t.familyId && u.familyId === t.familyId
      && (!t.stage || stageIndex(t.stage) <= stageIndex(this.getFamily(t.familyId).stage));
  }

  /** Same rules as the database: advisors manage; members work their own and whole-family tasks. */
  private taskFor(taskId: string, need: 'read' | 'work' | 'edit') {
    const t = this.db.tasks.find((x) => x.id === taskId);
    const u = this.me();
    if (!t || !this.canSeeTask(u, t)) throw new AccessDenied();
    const advisor = u.role === 'advisor';
    if (need === 'work' && !advisor && t.assigneeId && t.assigneeId !== u.id) throw new AccessDenied('This task belongs to someone else.');
    if (need === 'edit' && !advisor && t.createdBy !== u.id) throw new AccessDenied('Only your advisor can change this task.');
    return { t, u };
  }

  async tasks(familyId: string): Promise<Task[]> {
    const u = this.requireFamily(familyId);
    return this.db.tasks.filter((t) => t.familyId === familyId && this.canSeeTask(u, t)).map((t) => this.viewTask(t));
  }

  async setTaskDone(taskId: string, done: boolean): Promise<Task> {
    return this.updateTask(taskId, { status: done ? 'done' : 'todo' });
  }

  async updateTask(taskId: string, patch: TaskPatch): Promise<Task> {
    const editing = (['title', 'due', 'assigneeId', 'priority', 'notes'] as const).some((k) => patch[k] !== undefined);
    const { t } = this.taskFor(taskId, editing ? 'edit' : 'work');
    if (patch.title !== undefined && !patch.title.trim()) throw new Error('Give the task a title.');
    Object.assign(t, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)));
    if (patch.title) t.title = patch.title.trim();
    if (patch.due === '') t.due = undefined;
    if (patch.assigneeId === '') t.assigneeId = undefined;
    if (patch.status) {
      const was = t.done;
      t.done = patch.status === 'done';
      t.doneAt = t.done ? (was ? t.doneAt : nowIso()) : undefined;
    }
    this.persist();
    return this.viewTask(t);
  }

  async addTaskItem(taskId: string, title: string): Promise<TaskItem> {
    const { u } = this.taskFor(taskId, 'edit');
    if (!title.trim()) throw new Error('Write the item first.');
    const i: TaskItem = { id: id(), taskId, title: title.trim(), done: false, position: Date.now(), createdBy: u.id };
    (this.db.taskItems ??= []).push(i);
    this.persist();
    return clone(i);
  }

  async setTaskItemDone(itemId: string, done: boolean) {
    const i = (this.db.taskItems ?? []).find((x) => x.id === itemId);
    if (!i) throw new AccessDenied();
    this.taskFor(i.taskId, 'work');
    i.done = done;
    this.persist();
  }

  async deleteTaskItem(itemId: string) {
    const i = (this.db.taskItems ?? []).find((x) => x.id === itemId);
    if (!i) throw new AccessDenied();
    const { u } = this.taskFor(i.taskId, 'read');
    if (u.role !== 'advisor' && i.createdBy !== u.id) throw new AccessDenied('Only the person who added this item, or your advisor, can remove it.');
    this.db.taskItems = this.db.taskItems!.filter((x) => x.id !== itemId);
    this.persist();
  }

  async taskComments(taskId: string): Promise<TaskComment[]> {
    this.taskFor(taskId, 'read');
    return (this.db.taskComments ?? []).filter((c) => c.taskId === taskId).sort((a, b) => a.at.localeCompare(b.at))
      .map((c) => ({ ...c, authorName: this.db.users.find((x) => x.id === c.authorId)?.name ?? 'Someone' }));
  }

  async addTaskComment(taskId: string, body: string): Promise<TaskComment> {
    const { u } = this.taskFor(taskId, 'read');
    if (!body.trim()) throw new Error('Write a comment first.');
    const c = { id: id(), taskId, authorId: u.id, body: body.trim(), at: nowIso() };
    (this.db.taskComments ??= []).push(c);
    const t = this.db.tasks.find((x) => x.id === taskId)!;
    // Everyone on the task, whoever set it, and the family's advisor when a family member writes (as the database does).
    const family = !t.assigneeId && t.familyId && t.visibility !== 'team'
      ? this.db.users.filter((x) => x.role === 'family' && x.familyId === t.familyId && x.status === 'active').map((x) => x.id) : [];
    const adv = u.role === 'family' && t.familyId && t.visibility !== 'team' ? this.db.families.find((f) => f.id === t.familyId)?.advisorId : undefined;
    for (const to of new Set([t.assigneeId, ...family, t.createdBy, adv]))
      if (to && to !== u.id) this.notify(to, u.id, 'comment', `${u.name} commented on: ${t.title}`, t.familyId, '/family/tasks', '/advisor/tasks');
    this.persist();
    return { ...c, authorName: u.name };
  }

  async team(): Promise<TeamMember[]> {
    this.requireRole('advisor');
    return this.db.users.filter((u) => u.role === 'advisor').map((u) => ({
      id: u.id, name: u.name, email: u.email, teamRole: u.teamRole, status: u.status, twoStep: u.status === 'active',
      lastSignIn: this.db.audit.filter((e) => e.actorId === u.id && e.action === 'signed_in').map((e) => e.at).sort().pop(),
    }));
  }

  // ---------- B2 Giving (same rules as the database) ----------

  /** The family's advisor or its Giving advisor. */
  private isGivingStaff(u: User, familyId: string): boolean {
    if (u.role !== 'advisor') return false;
    const f = this.db.families.find((x) => x.id === familyId);
    return !!f && (f.advisorId === u.id || f.givingAdvisorId === u.id);
  }

  private strategyRow(sid: string) {
    const g = (this.db.givingStrategies ?? []).find((x) => x.id === sid);
    if (!g) throw new AccessDenied();
    const u = this.me();
    const staff = this.isGivingStaff(u, g.familyId);
    const member = u.role === 'family' && u.familyId === g.familyId;
    if (!staff && !(member && g.status !== 'draft')) throw new AccessDenied();
    return { g, u, staff };
  }

  private draftFor(sid: string) {
    const r = this.strategyRow(sid);
    if (!r.staff) throw new AccessDenied();
    if (r.g.status !== 'draft') throw new AccessDenied('Only a draft can be changed.');
    return r;
  }

  private viewStrategy(g: Omit<GivingStrategy, 'areas'>): GivingStrategy {
    const areas = (this.db.givingAreas ?? []).filter((a) => a.strategyId === g.id).sort((a, b) => a.position - b.position);
    return clone({ ...g, areas });
  }

  async givingFamilies(): Promise<Family[]> {
    const u = this.requireRole('advisor');
    return clone(this.db.families.filter((f) => f.advisorId === u.id || f.givingAdvisorId === u.id).sort((a, b) => a.name.localeCompare(b.name)));
  }

  async setGivingAdvisor(familyId: string, userId: string | null) {
    this.requireAdvisorOf(familyId);
    if (userId && !this.db.users.some((x) => x.id === userId && x.role === 'advisor')) throw new Error('The Giving advisor must be on the Entruvant team.');
    this.getFamily(familyId).givingAdvisorId = userId ?? undefined;
    this.persist();
  }

  async setTracks(familyId: string, tracks: NonNullable<Family['tracks']>) {
    this.requireAdvisorOf(familyId);
    const ok = [...new Set(tracks)].filter((t) => ['family', 'business', 'giving'].includes(t));
    if (!ok.length) throw new Error('A family walks at least one track.');
    this.getFamily(familyId).tracks = ok;
    this.persist();
  }

  async givingStrategies(familyId: string): Promise<GivingStrategy[]> {
    const u = this.me();
    const staff = this.isGivingStaff(u, familyId);
    const member = u.role === 'family' && u.familyId === familyId;
    if (!staff && !member) throw new AccessDenied();
    return (this.db.givingStrategies ?? []).filter((g) => g.familyId === familyId && (staff || g.status !== 'draft'))
      .sort((a, b) => b.version - a.version).map((g) => this.viewStrategy(g));
  }

  async saveGivingStrategy(x: { id?: string; familyId: string; title: string; purpose: string; principles: string }): Promise<GivingStrategy> {
    if (!x.title.trim()) throw new Error('Give the strategy a title.');
    if (x.id) {
      const { g } = this.draftFor(x.id);
      Object.assign(g, { title: x.title.trim(), purpose: x.purpose, principles: x.principles });
      this.persist();
      return this.viewStrategy(g);
    }
    const u = this.me();
    if (!this.isGivingStaff(u, x.familyId)) throw new AccessDenied();
    const all = (this.db.givingStrategies ??= []);
    if (all.some((g) => g.familyId === x.familyId)) throw new Error('This family already has a strategy. Start a new draft from it instead.');
    const g = { id: id(), familyId: x.familyId, version: 1, status: 'draft' as const, title: x.title.trim(), purpose: x.purpose, principles: x.principles, createdBy: u.id, createdAt: nowIso() };
    all.push(g);
    this.persist();
    return this.viewStrategy(g);
  }

  async saveGivingArea(a: Partial<GivingArea> & Pick<GivingArea, 'strategyId' | 'name'>): Promise<GivingArea> {
    this.draftFor(a.strategyId);
    if (!a.name.trim()) throw new Error('Give the focus area a name.');
    if (a.percent !== undefined && (a.percent < 0 || a.percent > 100)) throw new Error('A share must be between 0 and 100 percent.');
    const areas = (this.db.givingAreas ??= []);
    const clean = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined)) as Partial<GivingArea>;
    if (a.id) {
      const cur = areas.find((x) => x.id === a.id && x.strategyId === a.strategyId);
      if (!cur) throw new AccessDenied();
      Object.assign(cur, clean, { name: a.name.trim() });
      this.persist();
      return clone(cur);
    }
    const n: GivingArea = { id: id(), strategyId: a.strategyId, name: a.name.trim(), percent: 0, description: '', champions: '', organisations: '', success: '', nextStep: '', position: Date.now() % 1e9, ...clean };
    n.name = a.name.trim();
    areas.push(n);
    this.persist();
    return clone(n);
  }

  async deleteGivingArea(areaId: string) {
    const a = (this.db.givingAreas ?? []).find((x) => x.id === areaId);
    if (!a) throw new AccessDenied();
    this.draftFor(a.strategyId);
    this.db.givingAreas = this.db.givingAreas!.filter((x) => x.id !== areaId);
    this.persist();
  }

  async shareGivingStrategy(strategyId: string) {
    const { g } = this.draftFor(strategyId);
    const areas = (this.db.givingAreas ?? []).filter((a) => a.strategyId === strategyId);
    if (!areas.length) throw new Error('Add at least one focus area first.');
    const total = areas.reduce((n, a) => n + a.percent, 0);
    if (total !== 100) throw new Error(`The split adds up to ${total} percent. It must add up to 100.`);
    g.status = 'shared';
    g.sharedAt = nowIso();
    this.audit('shared_giving_strategy', g.familyId, `${g.title} (draft ${g.version})`, g.id);
    this.persist();
  }

  async finaliseGivingStrategy(strategyId: string) {
    const { g, staff } = this.strategyRow(strategyId);
    if (!staff) throw new AccessDenied();
    if (g.status !== 'shared') throw new Error('Only a shared draft can be made final.');
    g.status = 'final';
    g.finalisedAt = nowIso();
    this.persist();
  }

  async newGivingDraft(strategyId: string): Promise<string> {
    const { g, u, staff } = this.strategyRow(strategyId);
    if (!staff) throw new AccessDenied();
    const all = this.db.givingStrategies!;
    if (all.some((x) => x.familyId === g.familyId && x.status === 'draft')) throw new Error('This family already has a draft in progress.');
    const version = Math.max(...all.filter((x) => x.familyId === g.familyId).map((x) => x.version)) + 1;
    const n = { id: id(), familyId: g.familyId, version, status: 'draft' as const, title: g.title, purpose: g.purpose, principles: g.principles, createdBy: u.id, createdAt: nowIso() };
    all.push(n);
    for (const a of (this.db.givingAreas ?? []).filter((x) => x.strategyId === strategyId)) this.db.givingAreas!.push({ ...a, id: id(), strategyId: n.id });
    this.persist();
    return n.id;
  }

  async givingReviews(strategyId: string): Promise<GivingReview[]> {
    this.strategyRow(strategyId);
    return clone((this.db.givingReviews ?? []).filter((r) => r.strategyId === strategyId));
  }

  async reviewGivingStrategy(strategyId: string, decision: GivingReview['decision']) {
    const { g, u, staff } = this.strategyRow(strategyId);
    if (staff || u.role !== 'family') throw new AccessDenied();
    if (g.status !== 'shared') throw new Error('This draft is no longer open for review.');
    const rs = (this.db.givingReviews ??= []).filter((r) => !(r.strategyId === strategyId && r.userId === u.id));
    rs.push({ strategyId, userId: u.id, decision, at: nowIso() });
    this.db.givingReviews = rs;
    this.persist();
  }

  async givingComments(strategyId: string): Promise<GivingComment[]> {
    this.strategyRow(strategyId);
    return (this.db.givingComments ?? []).filter((c) => c.strategyId === strategyId).sort((a, b) => a.at.localeCompare(b.at))
      .map((c) => ({ ...clone(c), authorName: this.db.users.find((x) => x.id === c.authorId)?.name ?? 'Someone' }));
  }

  async addGivingComment(strategyId: string, body: string, split?: Record<string, number>): Promise<GivingComment> {
    const { u } = this.strategyRow(strategyId);
    if (!body.trim()) throw new Error('Write a comment first.');
    const c = { id: id(), strategyId, authorId: u.id, body: body.trim(), split, at: nowIso() };
    (this.db.givingComments ??= []).push(c);
    this.persist();
    return { ...clone(c), authorName: u.name };
  }

  private canSeeDD(u: User, r: DDRequest) {
    return r.requestedBy === u.id || this.isGivingStaff(u, r.familyId) || (r.shareWith === 'family' && u.role === 'family' && u.familyId === r.familyId);
  }

  async ddRequests(familyId?: string): Promise<DDRequest[]> {
    const u = this.me();
    return clone((this.db.ddRequests ?? []).filter((r) => this.canSeeDD(u, r) && (!familyId || r.familyId === familyId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async requestDueDiligence(x: DDNew): Promise<DDRequest> {
    const u = this.requireRole('family');
    if (!x.organisation.trim()) throw new Error('Name the organisation.');
    if (!x.areas.length) throw new Error('Choose at least one area to look into.');
    const r: DDRequest = {
      ...x, organisation: x.organisation.trim(), id: id(), familyId: u.familyId!, requestedBy: u.id, stage: 'requested',
      findings: [], view: '', createdAt: nowIso(), updatedAt: nowIso(),
    };
    (this.db.ddRequests ??= []).push(r);
    this.audit('requested_due_diligence', u.familyId, r.organisation, r.id);
    this.persist();
    return clone(r);
  }

  async updateDueDiligence(ddId: string, patch: DDPatch): Promise<DDRequest> {
    const u = this.me();
    const r = (this.db.ddRequests ?? []).find((x) => x.id === ddId);
    if (!r || !(r.requestedBy === u.id || this.isGivingStaff(u, r.familyId))) throw new AccessDenied();
    if (!this.isGivingStaff(u, r.familyId)) {
      if (patch.due !== undefined || patch.findings !== undefined || patch.view !== undefined) throw new Error('Ask Lawrence to change the request.');
      if (patch.stage !== undefined && patch.stage !== r.stage && !(patch.stage === 'withdrawn' && ['requested', 'scoping'].includes(r.stage))) {
        throw new Error('You can withdraw a request until research starts.');
      }
    }
    const was = r.stage;
    Object.assign(r, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)), { updatedAt: nowIso() });
    if (patch.due === '') r.due = undefined;
    if (r.stage !== was) this.audit('updated_due_diligence', r.familyId, `${r.organisation}: ${r.stage.replace('_', ' ')}`, r.id);
    this.persist();
    return clone(r);
  }

  async allMessages(): Promise<Message[]> {
    const u = this.requireRole('advisor');
    const mine = new Set(this.db.families.filter((f) => f.advisorId === u.id).map((f) => f.id));
    return clone(this.db.messages.filter((m) => mine.has(m.familyId)).sort((a, b) => b.at.localeCompare(a.at)));
  }

  async allTasks(): Promise<Task[]> {
    const u = this.requireRole('advisor');
    return this.db.tasks.filter((t) => this.canSeeTask(u, t)).map((t) => this.viewTask(t));
  }

  async addOwnTask(title: string, due?: string): Promise<Task> {
    const u = this.requireRole('family');
    if (!title.trim()) throw new Error('Give the task a title.');
    const f = this.getFamily(u.familyId!);
    const t: StoredTask = { id: id(), familyId: f.id, assigneeId: u.id, title: title.trim(), due: due || undefined, done: false, createdBy: u.id, stage: f.stage, position: Date.now() };
    this.db.tasks.push(t);
    this.notifyTask(t, u);
    this.persist();
    return this.viewTask(t);
  }

  /** Names of people you share a family with (or your advisor). */
  async userName(userId: string): Promise<string> {
    const me = this.me();
    const u = this.db.users.find((x) => x.id === userId);
    if (!u) return 'Unknown';
    if (u.id === me.id) return u.name;
    if (u.role === 'advisor' && me.role === 'advisor') return u.name; // the team sees each other's names
    const sharesFamily =
      (u.familyId && this.canReadFamily(me, u.familyId)) ||
      (u.familyId && this.isGivingStaff(me, u.familyId)) ||
      (u.role === 'advisor' && me.familyId && [this.getFamily(me.familyId).advisorId, this.getFamily(me.familyId).givingAdvisorId].includes(u.id));
    if (!sharesFamily) throw new AccessDenied();
    return u.name;
  }

  async logUsage(area: UsageArea): Promise<void> {
    let u: User;
    try { u = this.me(); } catch { return; }
    if (u.role !== 'family' || !u.familyId) return;
    const list = (this.db.usage ??= []);
    if (area !== 'sign_in' && list.some((e) => e.userId === u.id && e.area === area && Date.now() - Date.parse(e.at) < 600000)) return;
    list.push({ id: id(), userId: u.id, familyId: u.familyId, area, at: nowIso() });
    this.persist();
  }

  async usage(familyId?: string): Promise<UsageEvent[]> {
    const u = this.requireRole('family', 'advisor');
    const list = this.db.usage ?? [];
    const mine = u.role === 'family' ? list.filter((e) => e.userId === u.id)
      : list.filter((e) => e.familyId === familyId && this.getFamily(e.familyId).advisorId === u.id);
    return clone([...mine].sort((a, b) => b.at.localeCompare(a.at)));
  }

  /** Mirrors the database triggers in migration 0016: one notification to one active person, never the actor. */
  private notify(uid: string | undefined, actorId: string, kind: PortalNotification['kind'], title: string, familyId: string | undefined, familyLink: string, staffLink: string) {
    if (!uid || uid === actorId) return;
    const u = this.db.users.find((x) => x.id === uid && x.status === 'active');
    if (!u || (u.role !== 'family' && u.role !== 'advisor')) return;
    (this.db.notifications ??= []).push({ id: id(), userId: uid, kind, title: title.slice(0, 200), link: u.role === 'family' ? familyLink : staffLink, familyId, at: nowIso(), read: false });
  }

  private seedNotifications() {
    if (this.db.notifications) return;
    this.db.notifications = [];
    const ago = (m: number) => new Date(Date.now() - m * 60000).toISOString();
    const fam = this.db.families[0];
    const adv = this.db.users.find((x) => x.id === fam?.advisorId);
    const member = this.db.users.find((x) => x.familyId === fam?.id && x.status === 'active');
    if (!fam || !adv || !member) return;
    const staff = `/advisor/families/${fam.id}?tab=messages`;
    const add = (userId: string, kind: PortalNotification['kind'], title: string, link: string, m: number, read = false) =>
      this.db.notifications!.push({ id: id(), userId, kind, title, link, familyId: fam.id, at: ago(m), read });
    add(member.id, 'document', `${adv.name} published a document: Your Legacy Snapshot`, '/family/documents', 35);
    add(member.id, 'task', `${adv.name} gave you a task: Book your first Discovery conversation`, '/family/tasks', 180);
    add(member.id, 'due', 'Due tomorrow: Read your Legacy Snapshot before Thursday', '/family/tasks', 60 * 3);
    add(member.id, 'message', `New message in the family thread from ${adv.name}`, '/family/messages', 60 * 26, true);
    add(adv.id, 'message', `New message in the family thread from ${member.name}`, staff, 12);
    add(adv.id, 'comment', `${member.name} commented on: Upload anything your advisor asked for`, '/advisor/tasks', 95);
    add(adv.id, 'task', 'Heath Stone gave you a task: Prepare the Harbour Forum cohort deck', '/advisor/tasks', 60 * 5, true);
  }

  async notifications(): Promise<PortalNotification[]> {
    let u: User;
    try { u = this.me(); } catch { return []; }
    this.seedNotifications();
    return clone((this.db.notifications ?? []).filter((n) => n.userId === u.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60)
      .map(({ userId: _u, ...n }) => n));
  }

  async markNotificationsRead(ids?: string[]): Promise<void> {
    const u = this.me();
    for (const n of this.db.notifications ?? []) if (n.userId === u.id && (!ids || ids.includes(n.id))) n.read = true;
    this.persist();
  }

  async markNotificationsUnread(ids: string[]): Promise<void> {
    const u = this.me();
    for (const n of this.db.notifications ?? []) if (n.userId === u.id && ids.includes(n.id) && !n.cleared) n.read = false;
    this.persist();
  }

  async clearNotifications(ids?: string[], on = true): Promise<void> {
    const u = this.me();
    for (const n of this.db.notifications ?? []) {
      if (n.userId !== u.id) continue;
      if (on && !n.cleared && (!ids || ids.includes(n.id))) { n.cleared = true; n.read = true; }
      if (!on && n.cleared && ids?.includes(n.id)) n.cleared = false;
    }
    this.persist();
  }

  // ---------- Staff channels (0059): the team only
  private staffOnly(what: string): User {
    const u = this.me();
    if (u.role !== 'advisor' || u.status !== 'active') throw new Error(`Only the Entruvant team can ${what}`);
    return u;
  }

  private seedChannels() {
    if (this.db.channels) return;
    const ch = (name: string, about: string, position: number, opsOnly = false) => ({ id: `ch-${name}`, name, about, opsOnly, archived: false, position });
    this.db.channels = [
      ch('announcements', 'News for the whole team. Only Operations posts here.', 0, true),
      ch('general', 'Anything for everyone at Entruvant.', 1),
      ch('sales', 'New conversations, introductions and what is coming in.', 2),
      ch('delivery', 'The work with families: sessions, documents and what is next.', 3),
      ch('giving', 'Charities, visits and the giving work.', 4),
    ];
    this.db.channelPosts = []; this.db.channelReplies = []; this.db.channelState = [];
    const by = (email: string) => this.db.users.find((x) => x.email === email)?.id;
    const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
    const post = (channelId: string, author: string | undefined, title: string, body: string, h: number, pinned = false) => {
      const pid = id();
      this.db.channelPosts!.push({ id: pid, channelId, authorId: author, title, body, pinned, at: ago(h) });
      return pid;
    };
    const ops = by('akash@entruvant.com'), heath = by('heath@entruvant.com'), bob = by('bob@entruvant.com'), lawrence = by('lawrence@entruvant.com');
    post('ch-announcements', ops, 'Welcome to channels', 'This is where team news lives. Announcements is for news from Operations; the other channels are open to everyone. Mute any channel you do not need from its header.', 30, true);
    post('ch-announcements', ops, 'Office closed over the holidays', 'We close at noon on the 23rd and reopen on the 2nd. Families have been told in their portal.', 5);
    const g = post('ch-general', bob, '', 'Thank you all for the help with the cohort deck. It went down well.', 20);
    this.db.channelReplies!.push({ id: id(), postId: g, authorId: lawrence, body: 'Good to hear. Happy to help with the next one.', at: ago(18) });
    post('ch-sales', heath, 'Two new introductions this week', 'Both came through partners. Details are on the Pipeline page.', 8);
    post('ch-giving', lawrence, '', 'Visit dates for the January shelter rota are in the calendar.', 3);
    // A few reactions, and colleagues who have opened Announcements and General.
    const welcome = this.db.channelPosts![0].id;
    this.db.channelReactions = [
      { postId: welcome, userId: heath!, emoji: '👍', at: ago(29) }, { postId: welcome, userId: lawrence!, emoji: '👍', at: ago(28) },
      { postId: welcome, userId: bob!, emoji: '🎉', at: ago(27) }, { postId: g, userId: heath!, emoji: '❤️', at: ago(19) },
    ];
    for (const u of [heath, lawrence, bob]) this.db.channelState!.push({ userId: u!, channelId: 'ch-announcements', lastReadAt: ago(26), muted: false });
    this.db.channelState!.push({ userId: heath!, channelId: 'ch-general', lastReadAt: ago(17), muted: false });
  }

  private reactionsOf(uid: string, t: { postId?: string; replyId?: string }) {
    const xs = (this.db.channelReactions ??= []).filter((x) => (t.postId ? x.postId === t.postId : x.replyId === t.replyId)).sort((a, b) => a.at.localeCompare(b.at));
    const order = [...new Set(xs.map((x) => x.emoji))];
    return order.map((emoji) => {
      const of = xs.filter((x) => x.emoji === emoji);
      return { emoji, n: of.length, mine: of.some((x) => x.userId === uid), names: of.map((x) => this.nameOf(x.userId)) };
    });
  }

  async channelReact(target: { postId?: string; replyId?: string }, emoji: string): Promise<boolean> {
    const u = this.staffOnly('react in channels');
    this.seedChannels();
    if (!target.postId === !target.replyId) throw new Error('React to a post or a reply');
    if (!(REACTIONS as readonly string[]).includes(emoji)) throw new Error('Choose one of the reactions');
    const pid = target.postId ?? this.db.channelReplies!.find((r) => r.id === target.replyId)?.postId;
    const p = this.db.channelPosts!.find((x) => x.id === pid);
    if (!p || this.db.channels!.find((c) => c.id === p.channelId)?.archived) throw new Error('That post is not open');
    const all = (this.db.channelReactions ??= []);
    const i = all.findIndex((x) => x.userId === u.id && x.emoji === emoji && (target.postId ? x.postId === target.postId : x.replyId === target.replyId));
    if (i >= 0) all.splice(i, 1); else all.push({ ...target, userId: u.id, emoji, at: nowIso() });
    this.persist();
    return i < 0;
  }

  private channelUnread(uid: string, channelId: string) {
    const seen = this.db.channelState!.find((s) => s.userId === uid && s.channelId === channelId)?.lastReadAt ?? '';
    return this.db.channelPosts!.filter((p) => p.channelId === channelId && p.authorId !== uid && p.at > seen).length;
  }

  async channels(): Promise<Channel[]> {
    let u: User;
    try { u = this.me(); } catch { return []; }
    if (u.role !== 'advisor' || u.status !== 'active') return [];
    this.seedChannels();
    return clone(this.db.channels!.map((c) => {
      const st = this.db.channelState!.find((s) => s.userId === u.id && s.channelId === c.id);
      const last = this.db.channelPosts!.filter((p) => p.channelId === c.id).map((p) => p.at).sort().pop();
      return { ...c, muted: !!st?.muted, unread: this.channelUnread(u.id, c.id), lastAt: last };
    }).sort((a, b) => Number(a.archived) - Number(b.archived) || a.position - b.position || a.name.localeCompare(b.name)));
  }

  async channelFeed(channelId: string): Promise<ChannelPost[]> {
    const me = this.staffOnly('read channels');
    this.seedChannels();
    const name = (uid?: string) => this.db.users.find((x) => x.id === uid)?.name ?? 'Entruvant';
    return clone(this.db.channelPosts!.filter((p) => p.channelId === channelId)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at.localeCompare(a.at))
      .map((p) => ({
        ...p, authorName: name(p.authorId),
        reactions: this.reactionsOf(me.id, { postId: p.id }),
        seenBy: this.db.channelState!.filter((s) => s.channelId === p.channelId && s.userId !== p.authorId && (s.lastReadAt ?? '') >= p.at
            && this.db.users.some((x) => x.id === s.userId && x.role === 'advisor' && x.status === 'active'))
          .sort((a, b) => (a.lastReadAt ?? '').localeCompare(b.lastReadAt ?? '')).map((s) => ({ id: s.userId, name: name(s.userId) })),
        replies: this.db.channelReplies!.filter((r) => r.postId === p.id).sort((a, b) => a.at.localeCompare(b.at))
          .map(({ postId: _p, ...r }) => ({ ...r, authorName: name(r.authorId), reactions: this.reactionsOf(me.id, { replyId: r.id }) })),
      })));
  }

  async channelPost(channelId: string, title: string, body: string): Promise<string> {
    const u = this.staffOnly('post in channels');
    this.seedChannels();
    const c = this.db.channels!.find((x) => x.id === channelId);
    if (!c || c.archived) throw new Error('That channel is closed');
    if (c.opsOnly && !this.isOps(u)) throw new Error(`Only Operations posts in #${c.name}`);
    if (!body.trim() || body.length > 5000 || title.length > 120) throw new Error('Write a post of up to 5,000 characters');
    const pid = id();
    this.db.channelPosts!.push({ id: pid, channelId, authorId: u.id, title: title.trim(), body: body.trim(), pinned: false, at: nowIso() });
    this.markSeen(u.id, channelId);
    for (const s of this.db.users.filter((x) => x.role === 'advisor' && x.status === 'active')) {
      if (this.db.channelState!.some((st) => st.userId === s.id && st.channelId === channelId && st.muted)) continue;
      this.notify(s.id, u.id, 'channel', `New post in #${c.name}`, undefined, '/family', `/advisor/channels/${c.name}`);
    }
    this.persist();
    return pid;
  }

  async channelReply(postId: string, body: string): Promise<string> {
    const u = this.staffOnly('reply in channels');
    this.seedChannels();
    const p = this.db.channelPosts!.find((x) => x.id === postId);
    const c = this.db.channels!.find((x) => x.id === p?.channelId);
    if (!p || !c || c.archived) throw new Error('That post is not open for replies');
    if (!body.trim() || body.length > 2000) throw new Error('Write a reply of up to 2,000 characters');
    const rid = id();
    const before = new Set([p.authorId, ...this.db.channelReplies!.filter((r) => r.postId === postId).map((r) => r.authorId)]);
    this.db.channelReplies!.push({ id: rid, postId, authorId: u.id, body: body.trim(), at: nowIso() });
    for (const x of before) this.notify(x, u.id, 'channel', `New reply in #${c.name}`, undefined, '/family', `/advisor/channels/${c.name}`);
    this.persist();
    return rid;
  }

  async channelEditPost(postId: string, title: string, body: string): Promise<void> {
    const u = this.staffOnly('edit posts');
    this.seedChannels();
    const p = this.db.channelPosts!.find((x) => x.id === postId && x.authorId === u.id);
    if (!p) throw new Error('You can only edit your own posts');
    if (!body.trim() || body.length > 5000 || title.length > 120) throw new Error('Write a post of up to 5,000 characters');
    Object.assign(p, { title: title.trim(), body: body.trim(), editedAt: nowIso() });
    this.persist();
  }

  async channelDelete(target: { postId?: string; replyId?: string }): Promise<void> {
    const u = this.staffOnly('delete posts');
    this.seedChannels();
    const ok = (a?: string) => a === u.id || this.isOps(u);
    if (target.postId) {
      const p = this.db.channelPosts!.find((x) => x.id === target.postId);
      if (!p || !ok(p.authorId)) throw new Error('You can only delete your own');
      this.db.channelPosts = this.db.channelPosts!.filter((x) => x.id !== p.id);
      const gone = new Set(this.db.channelReplies!.filter((r) => r.postId === p.id).map((r) => r.id));
      this.db.channelReplies = this.db.channelReplies!.filter((r) => r.postId !== p.id);
      this.db.channelReactions = (this.db.channelReactions ?? []).filter((x) => x.postId !== p.id && !gone.has(x.replyId ?? ''));
    } else {
      const r = this.db.channelReplies!.find((x) => x.id === target.replyId);
      if (!r || !ok(r.authorId)) throw new Error('You can only delete your own');
      this.db.channelReplies = this.db.channelReplies!.filter((x) => x.id !== r.id);
      this.db.channelReactions = (this.db.channelReactions ?? []).filter((x) => x.replyId !== r.id);
    }
    this.persist();
  }

  async channelPin(postId: string, on: boolean): Promise<void> {
    const u = this.staffOnly('pin posts');
    if (!this.isOps(u)) throw new Error('Only Operations pins posts');
    this.seedChannels();
    const p = this.db.channelPosts!.find((x) => x.id === postId);
    if (p) p.pinned = on;
    this.persist();
  }

  private markSeen(uid: string, channelId: string, muted?: boolean) {
    let st = this.db.channelState!.find((s) => s.userId === uid && s.channelId === channelId);
    if (!st) { st = { userId: uid, channelId, muted: false }; this.db.channelState!.push(st); }
    if (muted === undefined) st.lastReadAt = nowIso(); else st.muted = muted;
  }

  async channelSeen(channelId: string, muted?: boolean): Promise<void> {
    const u = this.staffOnly('use channels');
    this.seedChannels();
    this.markSeen(u.id, channelId, muted);
    this.persist();
  }

  async channelSave(c: { id?: string; name: string; about: string; opsOnly: boolean; archived?: boolean }): Promise<string> {
    const u = this.staffOnly('manage channels');
    if (!this.isOps(u)) throw new Error('Only Operations manages channels');
    this.seedChannels();
    const name = c.name.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(name)) throw new Error('Use 2 to 40 lower-case letters, numbers or hyphens');
    if (this.db.channels!.some((x) => x.name === name && x.id !== c.id)) throw new Error(`#${name} already exists`);
    if (c.about.length > 200) throw new Error('Keep the description under 200 characters');
    if (c.id) {
      const x = this.db.channels!.find((y) => y.id === c.id);
      if (!x) throw new Error('No such channel');
      Object.assign(x, { name, about: c.about.trim(), opsOnly: c.opsOnly, archived: !!c.archived });
      this.persist();
      return x.id;
    }
    const cid = id();
    this.db.channels!.push({ id: cid, name, about: c.about.trim(), opsOnly: c.opsOnly, archived: false, position: Math.max(0, ...this.db.channels!.map((x) => x.position)) + 1 });
    this.persist();
    return cid;
  }

  async emailAlerts(): Promise<boolean> {
    return !(this.db.emailOff ?? []).includes(this.me().id);
  }

  async setEmailAlerts(on: boolean): Promise<void> {
    const me = this.me().id;
    this.db.emailOff = (this.db.emailOff ?? []).filter((x) => x !== me).concat(on ? [] : [me]);
    this.persist();
  }

  // ---------- Community (mirrors migration 0018) ----------

  private comm() {
    if (!this.db.community) {
      const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
      this.db.community = {
        posts: [
          { id: 'cp1', authorId: 'u-bob', topic: 'general', audience: 'community', anonymous: false, title: 'Welcome to the Entruvant community',
            body: 'A place for families on the same road to share what they are learning. Every post is read by our team before others see it, and you can post without your name.', status: 'approved', createdAt: ago(6) },
          { id: 'cp2', authorId: 'u-peter', familyId: 'f-okafor', topic: 'next_generation', audience: 'community', anonymous: true, title: 'When did you first talk to your children about money?',
            body: 'Ours are 14 and 17. We have never sat down properly. How did you start?', status: 'approved', createdAt: ago(3) },
          { id: 'cp3', authorId: 'u-margaret', familyId: 'f-avery', topic: 'family', audience: 'family', anonymous: false, title: 'Our Cornerstone weekend: dates',
            body: 'Can everyone hold the first weekend of May?', status: 'approved', createdAt: ago(1) },
        ],
        replies: [
          { id: 'cr1', postId: 'cp2', authorId: 'u-margaret', familyId: 'f-avery', anonymous: false, body: 'We started with what we were grateful for, not the numbers. The numbers came a year later.', status: 'approved', createdAt: ago(2) },
          { id: 'cr2', postId: 'cp2', authorId: 'u-david', familyId: 'f-avery', anonymous: true, body: 'Our first try went badly. Worth trying again with someone from Entruvant in the room.', status: 'held', createdAt: ago(0.2) },
        ],
        reports: [],
      };
      this.db.communityOpen ??= true; // the preview opens it so the demo has something to show; live starts closed
    }
    return this.db.community;
  }

  private communityMember(u: User) {
    return u.role === 'advisor' || (u.role === 'family' && (this.db.communityOpen ?? true));
  }

  private sees(u: User, p: StoredPost) {
    if (!this.communityMember(u) || p.status === 'withdrawn') return false;
    if (p.authorId === u.id) return true;
    if (u.role === 'advisor') return p.audience === 'community' || this.db.families.some((f) => f.id === p.familyId && f.advisorId === u.id);
    return p.status === 'approved' && (p.audience === 'community' || p.familyId === u.familyId);
  }

  private label(u: User, authorId: string, anonymous: boolean) {
    const a = this.db.users.find((x) => x.id === authorId);
    if (!a) return 'Someone';
    if (a.role === 'advisor') return `${a.name}, Entruvant`;
    if (anonymous && u.role !== 'advisor' && authorId !== u.id) return 'A member of the community';
    return anonymous ? `${a.name} (posted anonymously)` : a.name;
  }

  private tellStaff(actor: User, title: string) {
    for (const s of this.db.users.filter((x) => x.role === 'advisor')) this.notify(s.id, actor.id, 'community', title, undefined, '/family/community', '/advisor/community');
  }

  async communityOpen(): Promise<boolean> {
    this.comm();
    return this.db.communityOpen ?? true;
  }

  // ---------- Hours (mirrors 0025: families see their plan only; advisers their families; Ops invoices)
  private hrs() {
    if (!this.db.hourLines) {
      this.db.hourLines = standardPlan(1, ['family', 'business', 'giving']).map((l, i) => ({ ...l, id: `hl${i + 1}`, position: i + 1, familyId: 'f-avery' }));
      const d = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
      const e = (line: number, who: string, ago: number, hours: number, note = '', billable = true, inv?: string) =>
        ({ id: id(), familyId: 'f-avery', lineId: `hl${line}`, userId: who, workedOn: d(ago), hours, billable, note, invoicedAt: inv ? new Date(Date.now() - 40 * 864e5).toISOString() : undefined, invoiceRef: inv });
      this.db.timeEntries = [
        e(1, 'u-heath', 70, 1.5, 'First conversation with Margaret and David', true, 'INV-2026-014'),
        e(2, 'u-bob', 60, 0.75, '', true, 'INV-2026-014'), e(3, 'u-bob', 58, 2.5, ''), e(4, 'u-bob', 55, 2, ''), e(5, 'u-bob', 50, 1, 'Presented on a video call'),
        e(6, 'u-bob', 12, 3.25, 'Margaret, first half'), e(7, 'u-bob', 8, 1.5, ''),
        { id: id(), familyId: 'f-avery', userId: 'u-akash', workedOn: d(9), hours: 0.5, billable: false, note: 'Portal set-up and invitations' },
      ];
    }
    return { lines: this.db.hourLines, entries: this.db.timeEntries! };
  }

  private hoursCan(u: User, familyId: string) {
    return u.role === 'advisor' && (u.teamRole === 'ops' || this.db.families.some((f) => f.id === familyId && f.advisorId === u.id));
  }

  async myHoursPlan(): Promise<PlanLine[]> {
    const u = this.me();
    if (u.role !== 'family') return [];
    return this.hrs().lines.filter((l) => l.familyId === u.familyId).sort((a, b) => a.position - b.position)
      .map(({ stage, item, allocated, allocatedMax, perYear, note }) => ({ stage, item, allocated, allocatedMax, perYear, note }));
  }

  async hourLines(familyId: string): Promise<HourLine[]> {
    const u = this.me();
    if (!this.hoursCan(u, familyId)) return [];
    const { lines, entries } = this.hrs();
    const sum = (lid: string, billable?: boolean) => entries.filter((t) => t.lineId === lid && (billable === undefined || t.billable === billable)).reduce((n, t) => n + t.hours, 0);
    return lines.filter((l) => l.familyId === familyId).sort((a, b) => a.position - b.position)
      .map(({ familyId: _f, ...l }) => ({ ...l, logged: sum(l.id), billable: sum(l.id, true) }));
  }

  async saveHourLine(lid: string | null, familyId: string, l: PlanLine & { position?: number }) {
    const u = this.me();
    if (!this.hoursCan(u, familyId)) throw new AccessDenied('Not a family you look after.');
    const { lines } = this.hrs();
    const v = { stage: l.stage, item: l.item.trim(), allocated: l.allocated, allocatedMax: l.allocatedMax, perYear: l.perYear, note: l.note };
    if (!lid) lines.push({ ...v, id: id(), familyId, position: l.position ?? Math.max(0, ...lines.filter((x) => x.familyId === familyId).map((x) => x.position)) + 1 });
    else {
      const x = lines.find((y) => y.id === lid && y.familyId === familyId);
      if (!x) throw new Error('No such line.');
      Object.assign(x, v);
    }
    this.persist();
  }

  async deleteHourLine(lid: string) {
    const u = this.me();
    const { lines, entries } = this.hrs();
    const x = lines.find((y) => y.id === lid);
    if (!x || !this.hoursCan(u, x.familyId)) throw new AccessDenied('No such line, or not a family you look after.');
    this.db.hourLines = lines.filter((y) => y.id !== lid);
    for (const t of entries) if (t.lineId === lid) t.lineId = undefined;
    this.persist();
  }

  async applyStandardHours(familyId: string, children: number) {
    const u = this.me();
    if (!this.hoursCan(u, familyId)) throw new AccessDenied('Not a family you look after.');
    const { lines } = this.hrs();
    if (lines.some((l) => l.familyId === familyId)) throw new Error('This family already has a plan.');
    standardPlan(children).forEach((l, i) => lines.push({ ...l, id: id(), familyId, position: i + 1 }));
    this.persist();
  }

  async logTime(t: NewTime) {
    const u = this.me();
    if (!this.hoursCan(u, t.familyId)) throw new AccessDenied('Not a family you look after.');
    if (!(t.hours > 0 && t.hours <= 24)) throw new Error('Hours are more than 0 and at most 24.');
    const { lines, entries } = this.hrs();
    if (t.lineId && !lines.some((l) => l.id === t.lineId && l.familyId === t.familyId)) throw new Error('That line is not in this family\'s plan.');
    this.timeCheck(u, u.id, t.familyId, undefined, t.workedOn, t.hours, t.note, undefined, undefined, undefined, false);
    this.budgetGuard(u, t.familyId, t.lineId || undefined, t.billable, t.hours);
    entries.push({ id: id(), familyId: t.familyId, lineId: t.lineId || undefined, userId: u.id, workedOn: t.workedOn, hours: t.hours, billable: t.billable, note: t.note.trim(), source: 'manual' });
    this.persist();
  }

  async deleteTime(tid: string) {
    const u = this.me();
    const { entries } = this.hrs();
    const t = entries.find((x) => x.id === tid);
    if (!t || !this.timeEditable(u, t)) throw new AccessDenied('You can remove only your own entries that are not invoiced, locked or submitted.');
    this.db.timeEntries = entries.filter((x) => x.id !== tid);
    this.persist();
  }

  async timeEntries(familyId: string): Promise<TimeEntry[]> {
    const u = this.me();
    if (!this.hoursCan(u, familyId)) return [];
    const { lines, entries } = this.hrs();
    return entries.filter((t) => t.familyId === familyId).sort((a, b) => b.workedOn.localeCompare(a.workedOn))
      .map((t) => ({ id: t.id, lineId: t.lineId, userId: t.userId, workedOn: t.workedOn, hours: t.hours, billable: t.billable, note: t.note, invoicedAt: t.invoicedAt, invoiceRef: t.invoiceRef,
        item: lines.find((l) => l.id === t.lineId)?.item, who: this.db.users.find((x) => x.id === t.userId)?.name ?? '', source: t.source ?? 'manual',
        taskTitle: t.taskId ? this.db.tasks.find((k) => k.id === t.taskId)?.title : undefined, inDraft: !!t.invoiceId && !t.invoicedAt, editable: this.timeEditable(u, t) }));
  }

  async hoursSummary(): Promise<HoursSummaryRow[]> {
    const u = this.me();
    if (u.role !== 'advisor' || u.teamRole !== 'ops') return [];
    const { lines, entries } = this.hrs();
    return [...this.db.families].sort((a, b) => a.name.localeCompare(b.name)).map((f) => {
      const ls = lines.filter((l) => l.familyId === f.id), es = entries.filter((t) => t.familyId === f.id);
      return { familyId: f.id, familyName: f.name, stage: f.stage,
        allocated: ls.reduce((n, l) => n + l.allocated, 0), allocatedMax: ls.reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0),
        logged: es.reduce((n, t) => n + t.hours, 0), unbilled: es.filter((t) => t.billable && !t.invoicedAt).reduce((n, t) => n + t.hours, 0),
        lastWorked: es.map((t) => t.workedOn).sort().pop() };
    });
  }

  async markInvoiced(familyId: string, upto: string, ref: string) {
    const u = this.me();
    if (u.role !== 'advisor' || u.teamRole !== 'ops') throw new AccessDenied('Only the Ops lead invoices.');
    if (!ref.trim()) throw new Error('Give the invoice number.');
    let n = 0;
    for (const t of this.hrs().entries) if (t.familyId === familyId && t.billable && !t.invoicedAt && !t.invoiceId && t.workedOn <= upto) { t.invoicedAt = nowIso(); t.invoiceRef = ref.trim(); n += t.hours; }
    this.persist();
    return n;
  }

  // ---------- Time tracking (mirrors 0051: everyone their own; the Ops lead everyone's; families never)
  private tt() {
    const { entries } = this.hrs();
    if (!this.db.time) {
      const today = dayOf(new Date()), wk = weekOf(today);
      this.db.time = {
        settings: { lockMode: 'weekly', lockGraceDays: 3, maxHoursDay: 12, allowWeekends: true, requireNote: false, weekHours: 37.5, leaveDays: 25, utilisationTarget: 70 },
        people: { 'u-bob': { tracks: true, overtime: true }, 'u-lawrence': { weekHours: 22.5, tracks: true, overtime: false } },
        timers: {}, weeks: [], off: [], invoices: [], bookings: [],
      };
      // Six weeks of demo time for the team, so the reports have something to show.
      const avery = this.db.hourLines ?? [];
      const ln = (item: string) => avery.find((l) => l.item === item)?.id;
      const fam = (fid: string, lid?: string) => ({ familyId: fid, lineId: lid, billable: true });
      const firm = (k: FirmWork) => ({ internal: k, billable: false } as { internal: FirmWork; billable: boolean; dealRef?: string; dealName?: string; introId?: string; salesStep?: SalesStep });
      // Heath's sales time by prospect, so time-to-convert has a story: the Avery deal (won) took the longest; Okafor and Lindqvist are open.
      const steps: SalesStep[] = ['research', 'outreach', 'meeting', 'meeting', 'proposal', 'follow_up', 'admin'];
      const prospect = (d: number) => d > 28 ? { dealRef: 'The Avery family', dealName: 'The Avery family: journey', salesStep: steps[d % 7] }
        : d > 14 ? { dealRef: 'The Okafor family', dealName: 'The Okafor family: journey', salesStep: steps[(d + 2) % 7] }
        : d % 2 ? { introId: 'i1', salesStep: steps[d % 3] } : {};
      const plan: Record<string, ((d: number) => [ReturnType<typeof fam> | ReturnType<typeof firm>, number, string][])> = {
        'u-bob': (d) => [...(d % 3 === 0 ? [[fam('f-avery', ln(d % 2 ? 'Writing your Family Discovery Report' : 'Reading your Family Discovery')), 1.5, ''] as [ReturnType<typeof fam>, number, string]] : []), [fam('f-okafor'), 1 + (d % 2) * 0.5, ''], [firm('training'), 2, 'Course preparation'], [firm('admin'), 1.5, 'Notes and follow-ups']],
        'u-heath': (d) => [[{ ...firm('sales'), ...prospect(d) }, 3 + (d % 4) * 0.5, 'Introductions'], [fam('f-okafor'), 1.5, ''], [firm('partners'), d % 3 ? 1 : 2, '']],
        'u-akash': (d) => [[firm('admin'), 3, 'Portal and operations'], ...(d % 7 === 0 ? [[fam('f-avery'), 0.5, ''] as [ReturnType<typeof fam>, number, string]] : []), [firm('other'), 2 + (d % 2), 'Finance and compliance']],
        'u-lawrence': (d) => [...(d % 4 === 0 ? [[fam('f-avery'), 1.5, ''] as [ReturnType<typeof fam>, number, string]] : []), [firm('giving'), 3, 'Charity due diligence']],
      };
      for (let back = 41; back >= 1; back--) {
        const day = plusDays(today, -back);
        if (isWeekend(day)) continue;
        for (const [uid, f] of Object.entries(plan)) {
          if (uid === 'u-heath' && back >= 22 && back <= 24) continue; // a short holiday
          for (const [t, h, note] of f(back)) {
            if ('familyId' in t && !this.db.families.some((x) => x.id === t.familyId)) continue;
            entries.push({ id: id(), ...t, userId: uid, workedOn: day, hours: h, note, source: back % 3 ? 'timesheet' : 'timer', overtime: false });
          }
        }
      }
      const s = this.db.time;
      s.weeks.push({ userId: 'u-bob', weekStart: plusDays(wk, -7), status: 'submitted', submittedAt: nowIso(), note: '' });
      s.weeks.push({ userId: 'u-heath', weekStart: plusDays(wk, -14), status: 'approved', submittedAt: nowIso(), note: '' });
      s.off.push({ id: id(), userId: 'u-heath', kind: 'holiday', starts: plusDays(today, -24), ends: plusDays(today, -22), halfDay: false, days: workingDays(plusDays(today, -24), plusDays(today, -22)), note: '', status: 'approved' });
      s.off.push({ id: id(), userId: 'u-bob', kind: 'holiday', starts: plusDays(wk, 21), ends: plusDays(wk, 25), halfDay: false, days: 5, note: 'Family wedding', status: 'requested' });
      s.off.push({ id: id(), userId: 'u-lawrence', kind: 'training', starts: plusDays(wk, 9), ends: plusDays(wk, 9), halfDay: false, days: 1, note: 'Philanthropy course', status: 'approved' });
      s.bookings.push({ id: id(), userId: 'u-bob', familyId: 'f-avery', lineId: ln('Presenting your Family Discovery Report'), starts: plusDays(wk, 7), ends: plusDays(wk, 18), hoursDay: 3, note: 'Discovery report and presentation' });
      s.bookings.push({ id: id(), userId: 'u-heath', internal: 'sales', starts: today, ends: plusDays(today, 60), hoursDay: 3, note: 'Introductions pipeline' });
      s.bookings.push({ id: id(), userId: 'u-lawrence', familyId: 'f-avery', starts: plusDays(wk, 14), ends: plusDays(wk, 40), hoursDay: 2, note: 'Giving strategy draft' });
      s.bookings.push({ id: id(), userId: 'u-akash', internal: 'admin', starts: today, ends: plusDays(today, 90), hoursDay: 2.5, note: 'Operations' });
      this.persist();
    }
    return { ...this.db.time, entries };
  }

  private staff(): User {
    const u = this.me();
    if (u.role !== 'advisor') throw new AccessDenied('Time is logged by the Entruvant team.');
    return u;
  }
  private lockDate(): string | undefined {
    const s = this.tt().settings, today = dayOf(new Date());
    const rolling = s.lockMode === 'weekly' ? plusDays(weekOf(plusDays(today, -s.lockGraceDays)), 0)
      : s.lockMode === 'monthly' ? (() => { const d = new Date(`${plusDays(today, -s.lockGraceDays)}T12:00:00`); return dayOf(new Date(d.getFullYear(), d.getMonth(), 1)); })() : undefined;
    return [rolling, s.lockedBefore].filter(Boolean).sort().pop();
  }
  private timeEditable(u: User, t: StoredTime) {
    if (u.role !== 'advisor' || t.invoicedAt || t.invoiceId) return false;
    if (this.isOps(u)) return true;
    if (t.userId !== u.id) return false;
    const lock = this.lockDate();
    if (lock && t.workedOn < lock) return false;
    return !this.tt().weeks.some((w) => w.userId === t.userId && w.weekStart === weekOf(t.workedOn) && w.status !== 'returned');
  }
  private timeCheck(u: User, who: string, fid: string | undefined, internal: FirmWork | undefined, day: string, hrs: number, note: string, s0?: string, e0?: string, skip?: string, ot = false) {
    const { settings: s, people, weeks, entries } = this.tt();
    if (who !== u.id && !this.isOps(u)) throw new AccessDenied('You log your own time.');
    if (fid && !this.hoursCan(u, fid)) throw new AccessDenied('Not a family you look after.');
    if (!fid && !internal) throw new Error('Choose a family, or the kind of work for the firm.');
    if (!(hrs > 0 && hrs <= 24)) throw new Error('Hours must be more than 0 and at most 24.');
    if (day > plusDays(dayOf(new Date()), 7)) throw new Error('Time cannot be logged more than a week ahead.');
    const lock = this.lockDate();
    if (!this.isOps(u) && lock && day < lock) throw new Error(`Time before ${lock} is locked. Ask the Ops lead.`);
    if (!this.isOps(u) && weeks.some((w) => w.userId === who && w.weekStart === weekOf(day) && w.status !== 'returned')) throw new Error('That week\'s timesheet is submitted. Ask the Ops lead to return it.');
    if (!s.allowWeekends && isWeekend(day)) throw new Error('Time is not logged at weekends under the current policy.');
    if (s.requireNote && !note.trim()) throw new Error('Add a note saying what the time was for.');
    if (ot && !this.isOps(u) && !people[who]?.overtime) throw new Error('Overtime is not switched on for you. Ask the Ops lead.');
    if (!ot && entries.filter((t) => t.userId === who && t.workedOn === day && !t.overtime && t.id !== skip).reduce((n, t) => n + t.hours, 0) + hrs > s.maxHoursDay)
      throw new Error(`That would be more than ${s.maxHoursDay} hours on one day. Mark the extra as overtime if it is.`);
    if (s0 && e0 && entries.some((t) => t.userId === who && t.id !== skip && t.startedAt && t.endedAt && t.startedAt < e0 && s0 < t.endedAt)) throw new Error('That overlaps time you have already logged.');
  }

  async saveTime(tid: string | null, x: TimeDraft) {
    const u = this.staff();
    const { entries } = this.tt();
    let fid = x.familyId || undefined, internal = fid ? undefined : x.internal, lineId = x.lineId || undefined, bill = x.billable, day = x.workedOn || dayOf(new Date()), hrs = x.hours ?? 0;
    if (internal) { bill = false; lineId = undefined; }
    const sales = internal === 'sales' ? { dealRef: x.dealRef || undefined, dealName: x.dealRef ? x.dealName || undefined : undefined, introId: x.introId || undefined, salesStep: x.salesStep || undefined }
      : { dealRef: undefined, dealName: undefined, introId: undefined, salesStep: undefined };
    if (sales.introId && !this.db.introductions.some((i) => i.id === sales.introId)) throw new Error('That introduction is not in the portal.');
    if (x.startedAt && x.endedAt) { hrs = Math.round(((Date.parse(x.endedAt) - Date.parse(x.startedAt)) / 36e5) * 100) / 100; day = x.workedOn || dayOf(new Date(x.startedAt)); }
    let who = x.userId || u.id;
    const old = tid ? entries.find((t) => t.id === tid) : undefined;
    if (tid) { if (!old || !this.timeEditable(u, old)) throw new Error('This entry cannot be changed: it is invoiced, locked, in a submitted week, or not yours.'); who = old.userId; }
    this.timeCheck(u, who, fid, internal, day, hrs, x.note ?? '', x.startedAt, x.endedAt, tid ?? undefined, !!x.overtime);
    if (lineId && !this.hrs().lines.some((l) => l.id === lineId && l.familyId === fid)) throw new Error('That line is not in this family\'s plan.');
    this.budgetGuard(u, fid, lineId, bill, hrs, old ? { hours: old.hours, lineId: old.lineId, billable: old.billable } : undefined);
    const v = { familyId: fid, internal, lineId, taskId: x.taskId, workedOn: day, hours: hrs, billable: bill, note: (x.note ?? '').trim(), startedAt: x.startedAt, endedAt: x.endedAt, overtime: !!x.overtime, ...sales, updatedAt: nowIso() };
    if (old) { Object.assign(old, v); this.persist(); return old.id; }
    const nid = id();
    entries.push({ id: nid, userId: who, ...v, source: x.source ?? 'manual', connectionId: x.connectionId, bookingId: x.bookingId });
    this.persist();
    return nid;
  }

  async myTime(from: string, to: string, who?: string): Promise<MyTimeEntry[]> {
    const u = this.staff();
    const uid = who && this.isOps(u) ? who : u.id;
    const { entries } = this.tt(), lines = this.hrs().lines;
    return entries.filter((t) => t.userId === uid && t.workedOn >= from && t.workedOn <= to)
      .sort((a, b) => a.workedOn.localeCompare(b.workedOn) || (a.startedAt ?? '~').localeCompare(b.startedAt ?? '~'))
      .map((t) => ({ id: t.id, familyId: t.familyId, familyName: this.db.families.find((f) => f.id === t.familyId)?.name, internal: t.internal, lineId: t.lineId,
        item: lines.find((l) => l.id === t.lineId)?.item, taskId: t.taskId, taskTitle: t.taskId ? this.db.tasks.find((k) => k.id === t.taskId)?.title : undefined,
        workedOn: t.workedOn, hours: t.hours, billable: t.billable, note: t.note, startedAt: t.startedAt, endedAt: t.endedAt, source: t.source ?? 'manual',
        invoiced: !!(t.invoicedAt || t.invoiceId), editable: this.timeEditable(u, t), overtime: !!t.overtime,
        dealRef: t.dealRef, dealName: t.dealName, introId: t.introId, introName: this.db.introductions.find((i) => i.id === t.introId)?.familyName, salesStep: t.salesStep }));
  }

  async setDayHours(day: string, t: TimeTarget, hours: number) {
    const u = this.staff();
    const { entries } = this.tt();
    const same = (e: StoredTime) => e.userId === u.id && e.workedOn === day && (e.familyId ?? null) === (t.familyId ?? null) && (e.internal ?? null) === (t.familyId ? null : t.internal ?? null) && (e.lineId ?? null) === (t.lineId ?? null);
    const other = entries.filter((e) => same(e) && e.source !== 'timesheet').reduce((n, e) => n + e.hours, 0);
    if (hours < other) throw new Error(`There are already ${other} hours from the timer or the day view. Change those there.`);
    const own = entries.find((e) => same(e) && e.source === 'timesheet');
    if (hours - other <= 0) { if (own) await this.deleteTime(own.id); return; }
    await this.saveTime(own?.id ?? null, { ...t, workedOn: day, hours: Math.round((hours - other) * 100) / 100, billable: !!t.familyId, note: own?.note ?? '', source: 'timesheet' });
  }

  async myTimer(): Promise<RunningTimer | null> {
    const u = this.me();
    if (u.role !== 'advisor') return null;
    const t = this.tt().timers[u.id];
    if (!t) return null;
    return { ...t, familyName: this.db.families.find((f) => f.id === t.familyId)?.name, item: this.hrs().lines.find((l) => l.id === t.lineId)?.item,
      taskTitle: t.taskId ? this.db.tasks.find((k) => k.id === t.taskId)?.title : undefined, introName: this.db.introductions.find((i) => i.id === t.introId)?.familyName };
  }

  async startTimer(x: TimeTarget & { taskId?: string; billable?: boolean; note?: string }) {
    const u = this.staff();
    let fid = x.familyId, internal = x.internal;
    if (x.taskId && !fid && !internal) { fid = this.db.tasks.find((k) => k.id === x.taskId)?.familyId; if (!fid) internal = 'admin'; }
    if (!fid && !internal) throw new Error('Choose a family, or the kind of work for the firm.');
    if (fid && !this.hoursCan(u, fid)) throw new AccessDenied('Not a family you look after.');
    if (this.tt().timers[u.id]) await this.stopTimer();
    this.tt().timers[u.id] = { familyId: fid, internal: fid ? undefined : internal, lineId: x.lineId, taskId: x.taskId, billable: !!fid && (x.billable ?? true), note: (x.note ?? '').trim(), startedAt: nowIso(),
      ...(!fid && internal === 'sales' ? { dealRef: x.dealRef || undefined, dealName: x.dealRef ? x.dealName : undefined, introId: x.introId || undefined, salesStep: x.salesStep || undefined } : {}) };
    this.persist();
  }

  async stopTimer(note?: string) {
    const u = this.staff();
    const t = this.tt().timers[u.id];
    if (!t) throw new Error('No timer is running.');
    const s = Date.parse(t.startedAt);
    const e = Math.max(s + 6e4, Math.min(Date.now(), s + 12 * 36e5));
    delete this.tt().timers[u.id];
    await this.saveTime(null, { familyId: t.familyId, internal: t.internal, lineId: t.lineId, taskId: t.taskId, billable: t.billable,
      dealRef: t.dealRef, dealName: t.dealName, introId: t.introId, salesStep: t.salesStep, note: note?.trim() || t.note,
      startedAt: t.startedAt, endedAt: new Date(e).toISOString(), workedOn: dayOf(new Date(s)), source: 'timer' });
    return Math.round(((e - s) / 36e5) * 100) / 100;
  }

  async discardTimer() { const u = this.staff(); delete this.tt().timers[u.id]; this.persist(); }

  async workLog(day: string): Promise<WorkLog> {
    const u = this.staff();
    const { bookings, entries } = this.tt();
    const conns = (this.db.connections ?? []).filter((c) => {
      const f = this.db.families.find((x) => x.id === c.familyId);
      return (c.runnerId ?? f?.advisorId) === u.id && dayOf(new Date(c.startsAt)) === day && ['scheduled', 'held'].includes(c.status);
    });
    return {
      connections: conns.map((c) => ({ id: c.id, familyId: c.familyId, familyName: this.db.families.find((f) => f.id === c.familyId)?.name ?? '',
        who: this.db.users.find((x) => x.id === c.memberId)?.name ?? '', startsAt: c.startsAt, minutes: c.minutes, status: c.status,
        logged: entries.some((t) => t.connectionId === c.id && t.userId === u.id) })),
      messages: 0, messageFamilies: [],
      tasksDone: this.db.tasks.filter((k) => k.assigneeId === u.id && k.doneAt && dayOf(new Date(k.doneAt)) === day)
        .map((k) => ({ id: k.id, title: k.title, familyName: this.db.families.find((f) => f.id === k.familyId)?.name })),
      bookings: isWeekend(day) ? [] : bookings.filter((b) => b.userId === u.id && b.starts <= day && b.ends >= day).map((b) => ({
        id: b.id, familyId: b.familyId, familyName: this.db.families.find((f) => f.id === b.familyId)?.name, internal: b.internal, lineId: b.lineId,
        item: this.hrs().lines.find((l) => l.id === b.lineId)?.item, hours: b.hoursDay, note: b.note, logged: entries.some((t) => t.bookingId === b.id && t.workedOn === day) })),
      documents: [],
    };
  }

  async submitWeek(ws: string) {
    const u = this.staff();
    if (weekOf(ws) !== ws) throw new Error('A week starts on a Monday.');
    if (ws > weekOf(dayOf(new Date()))) throw new Error('That week has not started.');
    const { weeks } = this.tt();
    const w = weeks.find((x) => x.userId === u.id && x.weekStart === ws);
    if (w && w.status !== 'returned') throw new Error('That week is already submitted.');
    if (w) Object.assign(w, { status: 'submitted', submittedAt: nowIso(), note: '' });
    else weeks.push({ userId: u.id, weekStart: ws, status: 'submitted', submittedAt: nowIso(), note: '' });
    this.persist();
  }

  async decideWeek(who: string, ws: string, approve: boolean, note = '') {
    const u = this.me();
    if (!this.isOps(u)) throw new AccessDenied('Only the Ops lead approves timesheets.');
    if (!approve && !note.trim()) throw new Error('Say why it is returned.');
    const w = this.tt().weeks.find((x) => x.userId === who && x.weekStart === ws && x.status === 'submitted');
    if (!w) throw new Error('That week is not waiting for approval.');
    w.status = approve ? 'approved' : 'returned'; w.note = note.trim();
    this.persist();
  }

  async timesheetWeeks(from: string, to: string): Promise<TimesheetWeek[]> {
    const u = this.staff();
    const { weeks, entries } = this.tt();
    return weeks.filter((w) => (w.userId === u.id || this.isOps(u)) && w.weekStart >= weekOf(from) && w.weekStart <= to)
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart))
      .map((w) => ({ ...w, who: this.db.users.find((x) => x.id === w.userId)?.name ?? '',
        hours: entries.filter((t) => t.userId === w.userId && t.workedOn >= w.weekStart && t.workedOn <= plusDays(w.weekStart, 6)).reduce((n, t) => n + t.hours, 0) }));
  }

  async requestTimeOff(r: { kind: TimeOffKind; starts: string; ends: string; halfDay: boolean; note: string }) {
    const u = this.staff();
    const b = r.ends || r.starts;
    if (b < r.starts) throw new Error('The last day is before the first.');
    let d = workingDays(r.starts, b);
    if (r.halfDay) { if (r.starts !== b) throw new Error('A half day is a single day.'); d = 0.5; }
    if (d === 0) throw new Error('Those days are a weekend.');
    const { off } = this.tt();
    if (off.some((o) => o.userId === u.id && ['requested', 'approved'].includes(o.status) && o.starts <= b && r.starts <= o.ends)) throw new Error('You already have time off on those days.');
    const nid = id();
    off.push({ id: nid, userId: u.id, kind: r.kind, starts: r.starts, ends: b, halfDay: r.halfDay, days: d, note: r.note.trim(), status: r.kind === 'sick' || this.isOps(u) ? 'approved' : 'requested' });
    this.persist();
    return nid;
  }

  async decideTimeOff(oid: string, approve: boolean) {
    if (!this.isOps(this.me())) throw new AccessDenied('Only the Ops lead approves time off.');
    const o = this.tt().off.find((x) => x.id === oid && x.status === 'requested');
    if (!o) throw new Error('That request is not waiting.');
    o.status = approve ? 'approved' : 'declined';
    this.persist();
  }

  async cancelTimeOff(oid: string) {
    const u = this.staff();
    const o = this.tt().off.find((x) => x.id === oid && ['requested', 'approved'].includes(x.status) && ((x.userId === u.id && x.starts > dayOf(new Date())) || this.isOps(u)));
    if (!o) throw new Error('Only your own time off that has not started can be cancelled.');
    o.status = 'cancelled';
    this.persist();
  }

  async timeOff(from: string, to: string): Promise<TimeOff[]> {
    const u = this.staff(), ops = this.isOps(u);
    return this.tt().off.filter((o) => (o.status === 'approved' || (o.status === 'requested' && (o.userId === u.id || ops))) && o.ends >= from && o.starts <= to)
      .sort((a, b) => a.starts.localeCompare(b.starts))
      .map((o) => ({ ...o, status: o.status as TimeOff['status'], who: this.db.users.find((x) => x.id === o.userId)?.name ?? '',
        kind: o.userId === u.id || ops || o.kind !== 'sick' ? o.kind : 'other', note: o.userId === u.id || ops ? o.note : '' }));
  }

  async leaveBalance(who?: string): Promise<LeaveBalance | null> {
    const u = this.me();
    const uid = who ?? u.id;
    if (u.role !== 'advisor' || (uid !== u.id && !this.isOps(u))) return null;
    const { settings, people, off } = this.tt(), yr = String(new Date().getFullYear());
    const mine = off.filter((o) => o.userId === uid && o.kind === 'holiday' && o.starts.startsWith(yr));
    return { allowance: people[uid]?.leaveDays ?? settings.leaveDays, used: mine.filter((o) => o.status === 'approved').reduce((n, o) => n + o.days, 0),
      requested: mine.filter((o) => o.status === 'requested').reduce((n, o) => n + o.days, 0) };
  }

  private trackers(u: User) {
    const { settings, people } = this.tt();
    return this.db.users.filter((p) => p.role === 'advisor' && p.status === 'active' && (people[p.id]?.tracks ?? true) && (p.id === u.id || this.isOps(u)))
      .sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ p, wh: people[p.id]?.weekHours ?? settings.weekHours }));
  }
  private offDays(uid: string, a: string, b: string) {
    return this.tt().off.filter((o) => o.userId === uid && o.status === 'approved' && o.ends >= a && o.starts <= b)
      .reduce((n, o) => n + (o.halfDay ? 0.5 : workingDays(o.starts > a ? o.starts : a, o.ends < b ? o.ends : b)), 0);
  }

  async utilisation(from: string, to: string): Promise<UtilisationRow[]> {
    const u = this.staff();
    const { entries } = this.tt();
    return this.trackers(u).map(({ p, wh }) => {
      const od = this.offDays(p.id, from, to), es = entries.filter((t) => t.userId === p.id && t.workedOn >= from && t.workedOn <= to);
      const sum = (f: (t: StoredTime) => boolean) => es.filter(f).reduce((n, t) => n + t.hours, 0);
      return { userId: p.id, who: p.name, teamRole: p.teamRole, capacity: Math.round((wh / 5) * (workingDays(from, to) - od) * 10) / 10, timeOff: Math.round((wh / 5) * od * 10) / 10,
        worked: sum(() => true), billable: sum((t) => t.billable), familyHours: sum((t) => !!t.familyId), firmHours: sum((t) => !t.familyId) };
    });
  }

  async utilisationForecast(months: number): Promise<ForecastRow[]> {
    const u = this.staff();
    const { bookings } = this.tt();
    const now = new Date(), out: ForecastRow[] = [];
    for (let i = 0; i < Math.min(Math.max(months, 1), 12); i++) {
      const m = dayOf(new Date(now.getFullYear(), now.getMonth() + i, 1)), e = dayOf(new Date(now.getFullYear(), now.getMonth() + i + 1, 0));
      for (const { p, wh } of this.trackers(u)) {
        const booked = bookings.filter((b) => b.userId === p.id && b.ends >= m && b.starts <= e).reduce((n, b) => n + b.hoursDay * workingDays(b.starts > m ? b.starts : m, b.ends < e ? b.ends : e), 0);
        const conns = (this.db.connections ?? []).filter((c) => { const f = this.db.families.find((x) => x.id === c.familyId); return (c.runnerId ?? f?.advisorId) === p.id && c.status === 'scheduled' && c.startsAt.slice(0, 10) >= m && c.startsAt.slice(0, 10) <= e; })
          .reduce((n, c) => n + c.minutes / 60, 0);
        out.push({ month: m, userId: p.id, who: p.name, capacity: Math.round((wh / 5) * (workingDays(m, e) - this.offDays(p.id, m, e)) * 10) / 10, booked, connections: conns });
      }
    }
    return out;
  }

  async timePolicy(): Promise<TimePolicy | null> {
    const u = this.me();
    if (u.role !== 'advisor') return null;
    const { settings, people } = this.tt();
    return { ...settings, lockDate: this.lockDate(), overtimeAllowed: this.isOps(u) || !!people[u.id]?.overtime,
      people: this.isOps(u) ? this.db.users.filter((p) => p.role === 'advisor' && p.status === 'active').sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({ userId: p.id, name: p.name, weekHours: people[p.id]?.weekHours, leaveDays: people[p.id]?.leaveDays, tracks: people[p.id]?.tracks ?? true, overtime: !!people[p.id]?.overtime })) : undefined };
  }

  async saveTimePolicy(p: Omit<TimePolicy, 'people' | 'lockDate' | 'overtimeAllowed'>) {
    if (!this.isOps(this.me())) throw new AccessDenied('Only the Ops lead sets the time policy.');
    if (!(p.maxHoursDay >= 1 && p.maxHoursDay <= 24)) throw new Error('The daily maximum is between 1 and 24 hours.');
    this.tt().settings = { ...p, lockedBefore: p.lockedBefore || undefined };
    this.persist();
  }

  async saveTimePerson(who: string, p: Omit<TimePerson, 'userId' | 'name'>) {
    if (!this.isOps(this.me())) throw new AccessDenied('Only the Ops lead sets this.');
    this.tt().people[who] = { ...p };
    this.persist();
  }

  private opsOnly() { if (!this.isOps(this.me())) throw new AccessDenied('Only the Ops lead invoices.'); }
  private timeApproved(uid: string, day: string) { return this.tt().weeks.some((w) => w.userId === uid && w.weekStart === weekOf(day) && w.status === 'approved'); }

  async createInvoiceDraft(fid: string, from: string, to: string) {
    this.opsOnly();
    if (to < from) throw new Error('The end is before the start.');
    const { entries, invoices } = this.tt();
    const onlyOk = this.fin().settings.invoiceApprovedTimeOnly;
    const take = entries.filter((t) => t.familyId === fid && t.billable && !t.invoicedAt && !t.invoiceId && t.workedOn >= from && t.workedOn <= to && (!onlyOk || this.timeApproved(t.userId, t.workedOn)));
    if (!take.length) throw new Error(onlyOk ? 'There is no approved billable time to invoice in that period.' : 'There is no billable time to invoice in that period.');
    const nid = id();
    invoices.push({ id: nid, familyId: fid, periodFrom: from, periodTo: to, status: 'draft', note: '', createdAt: nowIso(), currency: this.fin().settings.currency });
    for (const t of take) t.invoiceId = nid;
    this.persist();
    return nid;
  }

  async invoiceEntry(iid: string, tid: string, include: boolean) {
    this.opsOnly();
    const { entries, invoices } = this.tt();
    const i = invoices.find((x) => x.id === iid && x.status === 'draft');
    if (!i) throw new Error('That is not a draft.');
    const t = entries.find((x) => x.id === tid && x.familyId === i.familyId && x.billable && !x.invoicedAt && (x.invoiceId === iid || (include && !x.invoiceId)));
    if (!t) throw new Error('That entry cannot be changed on this draft.');
    if (include && this.fin().settings.invoiceApprovedTimeOnly && !this.timeApproved(t.userId, t.workedOn)) throw new Error('That time is not in an approved timesheet week.');
    t.invoiceId = include ? iid : undefined;
    this.persist();
  }

  async issueInvoice(iid: string, ref: string, note: string) {
    this.opsOnly();
    if (!ref.trim()) throw new Error('Give the invoice number from the accounts system.');
    const { entries, invoices } = this.tt();
    const i = invoices.find((x) => x.id === iid && x.status === 'draft');
    if (!i) throw new Error('That is not a draft.');
    const due = new Date(Date.now() + this.fin().settings.paymentDays * 864e5).toISOString().slice(0, 10);
    Object.assign(i, { status: 'issued', ref: ref.trim(), note: note.trim(), issuedAt: nowIso(), amount: this.invoiceAmount(iid), dueOn: due });
    for (const t of entries) if (t.invoiceId === iid) { t.invoicedAt = nowIso(); t.invoiceRef = ref.trim(); }
    this.persist();
  }

  async deleteInvoiceDraft(iid: string) {
    this.opsOnly();
    const s = this.tt();
    if (!s.invoices.some((x) => x.id === iid && x.status === 'draft')) throw new Error('That is not a draft.');
    for (const t of s.entries) if (t.invoiceId === iid && !t.invoicedAt) t.invoiceId = undefined;
    this.db.time!.invoices = s.invoices.filter((x) => x.id !== iid);
    this.persist();
  }

  async invoices(fid?: string): Promise<InvoiceRow[]> {
    if (!this.isOps(this.me())) return [];
    const { entries, invoices } = this.tt();
    return invoices.filter((i) => !fid || i.familyId === fid).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((i) => {
      const es = entries.filter((t) => t.invoiceId === i.id);
      return { ...i, familyName: this.db.families.find((f) => f.id === i.familyId)?.name ?? '', hours: es.reduce((n, t) => n + t.hours, 0), entries: es.length,
        currency: i.currency ?? this.fin().settings.currency, amount: i.amount ?? this.invoiceAmount(i.id) };
    });
  }

  async invoiceLines(iid: string): Promise<InvoiceLine[]> {
    if (!this.isOps(this.me())) return [];
    const { entries, invoices } = this.tt(), lines = this.hrs().lines;
    const i = invoices.find((x) => x.id === iid);
    if (!i) return [];
    return entries.filter((t) => t.familyId === i.familyId && (t.invoiceId === iid || (i.status === 'draft' && !t.invoiceId && t.billable && !t.invoicedAt && t.workedOn >= i.periodFrom && t.workedOn <= i.periodTo)))
      .sort((a, b) => a.workedOn.localeCompare(b.workedOn))
      .map((t) => { const l = lines.find((x) => x.id === t.lineId); return { id: t.id, included: t.invoiceId === iid, workedOn: t.workedOn, who: this.db.users.find((x) => x.id === t.userId)?.name ?? '', stage: l?.stage, item: l?.item, hours: t.hours, note: t.note }; });
  }

  async saveBooking(bid: string | null, b: BookingDraft) {
    const u = this.staff();
    const who = b.userId || u.id;
    if (who !== u.id && !this.isOps(u)) throw new AccessDenied('You book your own time; the Ops lead books for others.');
    if (b.familyId && !(this.hoursCan(u, b.familyId) || this.isOps(u))) throw new AccessDenied('Not a family you look after.');
    if (!(b.hoursDay > 0 && b.hoursDay <= 12)) throw new Error('Hours a day are more than 0 and at most 12.');
    const ends = b.ends || b.starts;
    if (ends < b.starts) throw new Error('The end is before the start.');
    const v = { userId: who, familyId: b.familyId || undefined, internal: b.familyId ? undefined : b.internal ?? 'other', lineId: b.lineId || undefined, starts: b.starts, ends, hoursDay: b.hoursDay, note: b.note.trim() };
    const { bookings } = this.tt();
    if (bid) {
      const x = bookings.find((y) => y.id === bid && (y.userId === u.id || this.isOps(u)));
      if (!x) throw new Error('No such booking, or not yours.');
      Object.assign(x, v); this.persist(); return bid;
    }
    const nid = id();
    bookings.push({ id: nid, ...v });
    this.persist();
    return nid;
  }

  async deleteBooking(bid: string) {
    const u = this.staff();
    const s = this.tt();
    if (!s.bookings.some((y) => y.id === bid && (y.userId === u.id || this.isOps(u)))) throw new Error('No such booking, or not yours.');
    this.db.time!.bookings = s.bookings.filter((y) => y.id !== bid);
    this.persist();
  }

  async bookings(from: string, to: string): Promise<Booking[]> {
    const u = this.staff();
    return this.tt().bookings.filter((b) => b.ends >= from && b.starts <= to).sort((a, b) => a.starts.localeCompare(b.starts)).map((b) => ({
      ...b, id: b.id, userId: b.userId, who: this.db.users.find((x) => x.id === b.userId)?.name ?? '', familyName: this.db.families.find((f) => f.id === b.familyId)?.name,
      item: this.hrs().lines.find((l) => l.id === b.lineId)?.item, mine: b.userId === u.id || this.isOps(u) }));
  }

  async hoursBudgets(): Promise<HoursBudget[]> {
    if (!this.isOps(this.me())) return [];
    const { entries } = this.tt(), lines = this.hrs().lines, yr = String(new Date().getFullYear());
    return [...this.db.families].sort((a, b) => a.name.localeCompare(b.name)).map((f) => {
      const ls = lines.filter((l) => l.familyId === f.id), es = entries.filter((t) => t.familyId === f.id);
      const perYear = (t: StoredTime) => !!ls.find((l) => l.id === t.lineId)?.perYear;
      return { familyId: f.id, familyName: f.name, stage: f.stage,
        allocated: ls.filter((l) => !l.perYear).reduce((n, l) => n + l.allocated, 0), allocatedMax: ls.filter((l) => !l.perYear).reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0),
        yearly: ls.filter((l) => l.perYear).reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0),
        used: es.filter((t) => !perYear(t)).reduce((n, t) => n + t.hours, 0), usedThisYear: es.filter((t) => perYear(t) && t.workedOn.startsWith(yr)).reduce((n, t) => n + t.hours, 0),
        unbilled: es.filter((t) => t.billable && !t.invoicedAt && !t.invoiceId).reduce((n, t) => n + t.hours, 0), inDraft: es.filter((t) => t.invoiceId && !t.invoicedAt).reduce((n, t) => n + t.hours, 0) };
    });
  }

  async salesTime(from: string, to: string): Promise<SalesTimeRow[]> {
    const u = this.staff();
    const m = new Map<string, SalesTimeRow>();
    for (const t of this.tt().entries) {
      if (t.internal !== 'sales' || t.workedOn < from || t.workedOn > to || (t.userId !== u.id && !this.isOps(u))) continue;
      const k = `${t.dealRef ?? ''}|${t.introId ?? ''}`;
      const intro = this.db.introductions.find((i) => i.id === t.introId);
      const r = m.get(k) ?? { dealRef: t.dealRef, dealName: t.dealName, introId: t.introId, introName: intro?.familyName, introStatus: intro?.status, hours: 0, steps: {}, people: [], firstDay: t.workedOn, lastDay: t.workedOn, entries: 0 };
      const step = t.salesStep ?? 'other', who = this.db.users.find((x) => x.id === t.userId)?.name ?? '';
      r.hours = Math.round((r.hours + t.hours) * 100) / 100; r.steps[step] = Math.round(((r.steps[step] ?? 0) + t.hours) * 100) / 100; r.entries++;
      if (!r.people.includes(who)) r.people.push(who);
      if (t.workedOn < r.firstDay) r.firstDay = t.workedOn; if (t.workedOn > r.lastDay) r.lastDay = t.workedOn;
      if (t.dealName) r.dealName = t.dealName;
      m.set(k, r);
    }
    return [...m.values()].sort((a, b) => b.lastDay.localeCompare(a.lastDay));
  }

  async timeByPerson(from: string, to: string): Promise<TimeByPerson[]> {
    const u = this.staff();
    const m = new Map<string, TimeByPerson>();
    for (const t of this.tt().entries) {
      if (t.workedOn < from || t.workedOn > to || (t.userId !== u.id && !this.isOps(u))) continue;
      const k = `${t.userId}|${t.familyId ?? ''}|${t.internal ?? ''}`;
      const r = m.get(k) ?? { userId: t.userId, who: this.db.users.find((x) => x.id === t.userId)?.name ?? '', familyId: t.familyId, familyName: this.db.families.find((f) => f.id === t.familyId)?.name, internal: t.internal, worked: 0, billable: 0, overtime: 0 };
      r.worked += t.hours; if (t.billable) r.billable += t.hours; if (t.overtime) r.overtime += t.hours;
      m.set(k, r);
    }
    return [...m.values()].sort((a, b) => a.who.localeCompare(b.who) || (a.familyName ?? '~').localeCompare(b.familyName ?? '~'));
  }

  // ---------- Calendar (mirrors 0024: families never see planning notes, other families only as a count)
  private cal() {
    if (!this.db.events) {
      const shown = new Set(['Windrider Summit', 'Redeeming Money', 'Abide Gathering', 'The Gathering', 'Journey of Generosity retreat']);
      this.db.events = PLAN_EVENTS.map((e, i) => ({ ...e, id: `ev${i + 1}`, published: shown.has(e.title) }));
      const at = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
      this.db.events.push(
        { id: 'ev-dinner', kind: 'entruvant', title: 'A private dinner for Entruvant families', starts: '2027-03-11', place: 'Vancouver, a private room', dateStatus: 'confirmed',
          summary: 'An evening for eight families walking the journey: no presentation, a good table and honest conversation. Hosted by Lawrence and Bob.', replyBy: '2027-02-15',
          published: true, access: 'Invitation', cost: 'Hosted by Entruvant', lead: 'Lawrence', notes: 'Eight families maximum. Seat the Averys with the Okafors.' },
        { id: 'ev-lau1', kind: 'family', title: 'Discovery session with Bob', starts: at(9), place: 'Video call', dateStatus: 'confirmed', familyId: 'f-avery',
          summary: 'Your Full Discovery conversation, about three hours.', published: true, access: '', cost: '', lead: 'Bob', notes: '' },
        { id: 'ev-lau2', kind: 'family', title: "Grace's graduation", starts: '2027-05-28', place: 'Toronto', dateStatus: 'confirmed', familyId: 'f-avery',
          summary: '', published: true, access: '', cost: '', lead: '', notes: '', createdBy: 'u-margaret' },
      );
      const t = this.db.events.find((e) => e.title === 'The Gathering');
      this.db.eventReplies = [
        { eventId: 'ev-dinner', userId: 'u-david', familyId: 'f-avery', going: true, at: nowIso() },
        ...(t ? [{ eventId: t.id, userId: 'u-peter', familyId: 'f-okafor', going: true, at: nowIso() }] : []),
      ];
    }
    return { events: this.db.events, replies: this.db.eventReplies! };
  }

  private teamCan(u: User, e: { kind: string; familyId?: string }) {
    return u.role === 'advisor' && (e.kind !== 'family' || u.teamRole === 'ops' || this.db.families.some((f) => f.id === e.familyId && f.advisorId === u.id));
  }

  async myCalendar(): Promise<CalendarEvent[]> {
    const u = this.me();
    if (u.role !== 'family') return [];
    const { events, replies } = this.cal();
    return events.filter((e) => (e.kind !== 'family' && e.published) || (e.kind === 'family' && e.familyId === u.familyId))
      .sort((a, b) => a.starts.localeCompare(b.starts))
      .map((e) => ({
        id: e.id, kind: e.kind, title: e.title, starts: e.starts, ends: e.ends, place: e.place, dateStatus: e.dateStatus, summary: e.summary, replyBy: e.replyBy,
        mine: e.createdBy === u.id,
        familiesGoing: new Set(replies.filter((r) => r.eventId === e.id && r.going).map((r) => r.familyId)).size,
        replies: replies.filter((r) => r.eventId === e.id && r.familyId === u.familyId)
          .map((r) => ({ userId: r.userId, name: this.db.users.find((x) => x.id === r.userId)?.name ?? '', going: r.going })),
      }));
  }

  async replyEvent(eventId: string, going: boolean | null) {
    const u = this.me();
    if (!(await this.myCalendar()).some((e) => e.id === eventId)) throw new Error('No such event.');
    const c = this.cal();
    this.db.eventReplies = c.replies.filter((r) => !(r.eventId === eventId && r.userId === u.id));
    if (going !== null) this.db.eventReplies.push({ eventId, userId: u.id, familyId: u.familyId!, going, at: nowIso() });
    this.persist();
  }

  async addFamilyEvent(title: string, starts: string, ends?: string, place = '', note = '') {
    const u = this.me();
    if (u.role !== 'family') throw new AccessDenied('Only family members add family dates here.');
    this.cal().events.push({ id: id(), kind: 'family', title: title.trim(), starts, ends: ends || undefined, place: place.trim(), dateStatus: 'confirmed',
      summary: note.trim(), familyId: u.familyId, published: true, access: '', cost: '', lead: '', notes: '', createdBy: u.id });
    this.persist();
  }

  async deleteEvent(eventId: string) {
    const u = this.me();
    const c = this.cal();
    const e = c.events.find((x) => x.id === eventId);
    const ok = !!e && (u.role === 'advisor' ? this.teamCan(u, e) : e.kind === 'family' && e.createdBy === u.id && e.familyId === u.familyId);
    if (!ok) throw new AccessDenied('You can remove only dates you added.');
    this.db.events = c.events.filter((x) => x.id !== eventId);
    this.db.eventReplies = c.replies.filter((r) => r.eventId !== eventId);
    this.persist();
  }

  async teamDashboard(): Promise<TeamDashboard> {
    const u = this.me();
    if (u.role !== 'advisor' || u.status !== 'active') throw new AccessDenied('The dashboard is for the team.');
    const now = Date.now(), DAY = 864e5, week = now - 7 * DAY, today = new Date().toISOString().slice(0, 10);
    const t = (x?: string) => (x ? new Date(x).getTime() : 0);
    const fams = this.db.families.filter((f) => !f.name.startsWith('TEST '));
    const ids = new Set(fams.map((f) => f.id));
    const ours = <T extends { familyId?: string }>(xs: T[] | undefined) => (xs ?? []).filter((x) => x.familyId && ids.has(x.familyId));
    const days = (f: Family) => Math.max(0, Math.floor((now - t(f.createdAt)) / DAY));
    const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.ceil(xs.length / 2) - 1] : null);
    const stages = STAGE_ORDER.map((stage) => {
      const fs = fams.filter((f) => f.stage === stage);
      return { stage, families: fs.length, medianDays: median(fs.map(days)), alertDays: STAGE_ALERT_DAYS[stage] };
    });
    const needsAttention = fams.filter((f) => STAGE_ALERT_DAYS[f.stage] !== null && days(f) > STAGE_ALERT_DAYS[f.stage]!)
      .map((f) => { const named = this.isOps(u) || this.canReadFamily(u, f.id); return { familyId: named ? f.id : null, name: named ? f.name : null, stage: f.stage, days: days(f) }; })
      .sort((a, b) => b.days - a.days);
    const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
    const next = new Date(month); next.setMonth(month.getMonth() + 1);
    const conns = ours(this.conns());
    const inMonth = conns.filter((c) => t(c.startsAt) >= month.getTime() && t(c.startsAt) < next.getTime());
    const latest = new Map<string, string>();
    for (const g of [...ours(this.db.givingStrategies)].sort((a, b) => a.version - b.version)) latest.set(g.familyId, g.status);
    const gs = [...latest.values()];
    const hrs = ours(this.db.timeEntries);
    return clone({
      asOf: new Date().toISOString(),
      families: fams.length,
      newThisWeek: fams.filter((f) => t(f.createdAt) >= week).length,
      movedThisWeek: 0,
      lastWeek: { newFamilies: fams.filter((f) => t(f.createdAt) >= week - 7 * DAY && t(f.createdAt) < week).length, moved: 0,
        lessons: ours(this.db.progress).filter((p) => t(p.completedAt) >= week - 7 * DAY && t(p.completedAt) < week).length },
      weeks: Array.from({ length: 8 }, (_, k) => {
        const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7) - (7 - k) * 7);
        const a = mon.getTime(), b = a + 7 * DAY, inW = (x?: string) => t(x) >= a && t(x) < b;
        return { week: mon.toISOString().slice(0, 10), lessons: ours(this.db.progress).filter((p) => inW(p.completedAt)).length,
          answering: new Set(ours(this.db.answers).filter((x) => inW(x.updatedAt)).map((x) => x.userId)).size, moves: 0,
          held: conns.filter((c) => c.status === 'held' && inW(c.startsAt)).length, newFamilies: fams.filter((f) => inW(f.createdAt)).length };
      }),
      stages,
      needsAttention,
      tasksOverdue: ours(this.db.tasks).filter((x) => !x.done && x.due && x.due < today).length,
      connections: {
        thisMonth: inMonth.filter((c) => c.status !== 'cancelled').length,
        held: inMonth.filter((c) => c.status === 'held' && t(c.startsAt) < now).length,
        missed: inMonth.filter((c) => c.status === 'missed' && t(c.startsAt) < now).length,
        toRecord: conns.filter((c) => c.status === 'scheduled' && t(c.startsAt) < now - DAY).length,
      },
      lessonsThisWeek: ours(this.db.progress).filter((p) => t(p.completedAt) >= week).length,
      membersAnsweringThisWeek: new Set(ours(this.db.answers).filter((a) => t(a.updatedAt) >= week).map((a) => a.userId)).size,
      giving: {
        strategiesDraft: gs.filter((x) => x === 'draft').length,
        strategiesShared: gs.filter((x) => x === 'shared').length,
        strategiesFinal: gs.filter((x) => x === 'final').length,
        dueDiligenceOpen: ours(this.db.ddRequests).filter((d) => d.stage !== 'report_ready' && d.stage !== 'withdrawn').length,
      },
      introductions: {
        received: this.db.introductions.filter((i) => i.status === 'received').length,
        contacted: this.db.introductions.filter((i) => i.status === 'contacted').length,
        joinedLast90Days: this.db.introductions.filter((i) => i.status === 'joined' && t(i.createdAt) >= now - 90 * DAY).length,
      },
      specialistRequestsWaiting: (this.db.specialistRequests ?? []).filter((r) => r.status === 'requested').length,
      hours: this.isOps(u) ? {
        loggedThisWeek: hrs.filter((h) => t(h.workedOn) >= now - 7 * DAY).reduce((a, h) => a + h.hours, 0),
        billableNotInvoiced: hrs.filter((h) => h.billable && !h.invoicedAt).reduce((a, h) => a + h.hours, 0),
      } : null,
    });
  }

  async teamEvents(): Promise<TeamEvent[]> {
    const u = this.me();
    if (u.role !== 'advisor') throw new AccessDenied();
    const { events, replies } = this.cal();
    return events.filter((e) => this.teamCan(u, e)).sort((a, b) => a.starts.localeCompare(b.starts)).map(({ createdBy: _c, ...e }) => ({
      ...e, familyName: e.familyId ? this.db.families.find((f) => f.id === e.familyId)?.name : undefined,
      going: replies.filter((r) => r.eventId === e.id && r.going).length, notGoing: replies.filter((r) => r.eventId === e.id && !r.going).length,
    }));
  }

  async eventReplies(eventId: string): Promise<EventReplyRow[]> {
    const u = this.me();
    const { events, replies } = this.cal();
    const e = events.find((x) => x.id === eventId);
    if (!e || !this.teamCan(u, e)) return [];
    return replies.filter((r) => r.eventId === eventId).map((r) => ({
      familyName: this.db.families.find((f) => f.id === r.familyId)?.name ?? '', name: this.db.users.find((x) => x.id === r.userId)?.name ?? '', going: r.going, updatedAt: r.at,
    })).sort((a, b) => a.familyName.localeCompare(b.familyName) || a.name.localeCompare(b.name));
  }

  async saveEvent(eid: string | null, d: EventDraft) {
    const u = this.me();
    if (u.role !== 'advisor') throw new AccessDenied('Only the Entruvant team edits the calendar.');
    if (d.kind === 'family' && !this.teamCan(u, d)) throw new AccessDenied('Not a family you look after.');
    const c = this.cal();
    const base = { kind: d.kind, title: d.title.trim(), starts: d.starts, ends: d.ends || undefined, place: d.place ?? '', dateStatus: d.dateStatus ?? 'confirmed' as const,
      summary: d.summary ?? '', replyBy: d.replyBy || undefined, familyId: d.kind === 'family' ? d.familyId : undefined, tier: d.tier, room: d.room,
      access: d.access ?? '', cost: d.cost ?? '', lead: d.lead ?? '', notes: d.notes ?? '' };
    if (!eid) c.events.push({ ...base, id: id(), published: d.kind === 'family', createdBy: u.id });
    else {
      const e = c.events.find((x) => x.id === eid);
      if (!e || !this.teamCan(u, e)) throw new AccessDenied('No such event, or not one you look after.');
      Object.assign(e, base);
    }
    this.persist();
  }

  async publishEvent(eid: string, on: boolean) {
    const u = this.me();
    if (u.role !== 'advisor') throw new AccessDenied('Only the Entruvant team publishes events.');
    const e = this.cal().events.find((x) => x.id === eid && x.kind !== 'family');
    if (!e) throw new Error('No such event, or it belongs to one family.');
    e.published = on;
    this.persist();
  }

  async communityFeed(): Promise<CommunityPost[]> {
    const u = this.me();
    const c = this.comm();
    return c.posts.filter((p) => this.sees(u, p)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((p) => ({
      id: p.id, topic: p.topic, audience: p.audience, title: p.title, body: p.body, status: p.status as CommunityStatus, createdAt: p.createdAt,
      author: this.label(u, p.authorId, p.anonymous), mine: p.authorId === u.id,
      replies: c.replies.filter((r) => r.postId === p.id && r.status === 'approved').length,
      familyName: u.role === 'advisor' && p.familyId ? this.db.families.find((f) => f.id === p.familyId)?.name : undefined,
      reviewNote: p.authorId === u.id || u.role === 'advisor' ? p.reviewNote : undefined,
    }));
  }

  async communityReplies(postId: string): Promise<CommunityReply[]> {
    const u = this.me();
    const c = this.comm();
    const p = c.posts.find((x) => x.id === postId);
    if (!p || !this.sees(u, p)) return [];
    return c.replies.filter((r) => r.postId === postId && r.status !== 'withdrawn' && (r.status === 'approved' || r.authorId === u.id || u.role === 'advisor'))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((r) => ({ id: r.id, body: r.body, status: r.status as CommunityStatus, createdAt: r.createdAt, author: this.label(u, r.authorId, r.anonymous), mine: r.authorId === u.id,
        reviewNote: r.authorId === u.id || u.role === 'advisor' ? r.reviewNote : undefined }));
  }

  async communityPost(n: NewCommunityPost): Promise<void> {
    const u = this.me();
    if (!this.communityMember(u)) throw new Error('The community is not open yet.');
    if (n.audience === 'family' && !u.familyId) throw new Error('Only families can post to their own family.');
    if (!n.title.trim() || !n.body.trim()) throw new Error('Give it a title and write something first.');
    const held = u.role !== 'advisor' && n.audience === 'community';
    this.comm().posts.push({ id: id(), authorId: u.id, familyId: u.familyId, topic: n.topic, audience: n.audience, anonymous: n.anonymous && u.role !== 'advisor',
      title: n.title.trim().slice(0, 140), body: n.body.trim().slice(0, 4000), status: held ? 'held' : 'approved', createdAt: nowIso() });
    if (held) this.tellStaff(u, 'A community post is waiting for approval');
    this.persist();
  }

  async communityReply(postId: string, body: string, anonymous: boolean): Promise<void> {
    const u = this.me();
    const c = this.comm();
    const p = c.posts.find((x) => x.id === postId);
    if (!p || !this.sees(u, p) || p.status !== 'approved') throw new Error('You cannot reply to this.');
    if (!body.trim()) throw new Error('Write something first.');
    const held = u.role !== 'advisor' && p.audience === 'community';
    c.replies.push({ id: id(), postId, authorId: u.id, familyId: u.familyId, anonymous: anonymous && u.role !== 'advisor', body: body.trim().slice(0, 4000), status: held ? 'held' : 'approved', createdAt: nowIso() });
    if (held) this.tellStaff(u, 'A community reply is waiting for approval');
    else this.notify(p.authorId, u.id, 'community', `New reply to your post: ${p.title}`, p.familyId, '/family/community', '/advisor/community');
    this.persist();
  }

  async communityReport(kind: 'post' | 'reply', rid: string, reason: string): Promise<void> {
    const u = this.me();
    const c = this.comm();
    const r = kind === 'reply' ? c.replies.find((x) => x.id === rid) : undefined;
    const p = c.posts.find((x) => x.id === (kind === 'post' ? rid : r?.postId));
    if (!p || !this.sees(u, p)) throw new Error('You cannot report this.');
    if (!reason.trim()) throw new Error('Say briefly what is wrong.');
    c.reports.push({ id: id(), kind, targetId: rid, reporterId: u.id, reason: reason.trim(), at: nowIso() });
    if (p.audience === 'community') { if (kind === 'post' && p.status === 'approved') p.status = 'held'; if (r && r.status === 'approved') r.status = 'held'; }
    this.tellStaff(u, 'Something in the community was reported');
    this.persist();
  }

  async communityWithdraw(kind: 'post' | 'reply', rid: string): Promise<void> {
    const u = this.me();
    const c = this.comm();
    const x = kind === 'post' ? c.posts.find((p) => p.id === rid) : c.replies.find((r) => r.id === rid);
    if (!x || x.authorId !== u.id) throw new Error('You can only take down your own.');
    x.status = 'withdrawn';
    this.persist();
  }

  async communityQueue(): Promise<CommunityQueueItem[]> {
    const u = this.requireRole('advisor');
    const c = this.comm();
    const famName = (fid?: string) => (fid ? this.db.families.find((f) => f.id === fid)?.name : undefined);
    const open = (k: 'post' | 'reply', tid: string) => c.reports.filter((x) => x.kind === k && x.targetId === tid && !x.resolved);
    const posts = c.posts.filter((p) => p.status === 'held' && p.audience === 'community').map((p) => ({
      kind: 'post' as const, id: p.id, postId: p.id, title: p.title, body: p.body, author: this.label(u, p.authorId, p.anonymous), familyName: famName(p.familyId),
      createdAt: p.createdAt, reports: open('post', p.id).length, reportReasons: open('post', p.id).map((x) => x.reason).join(' / ') || undefined }));
    const replies = c.replies.filter((r) => r.status === 'held').map((r) => ({
      kind: 'reply' as const, id: r.id, postId: r.postId, title: c.posts.find((p) => p.id === r.postId)?.title ?? '', body: r.body, author: this.label(u, r.authorId, r.anonymous),
      familyName: famName(r.familyId), createdAt: r.createdAt, reports: open('reply', r.id).length, reportReasons: open('reply', r.id).map((x) => x.reason).join(' / ') || undefined }));
    return [...posts, ...replies].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async communityModerate(kind: 'post' | 'reply', rid: string, decision: 'approved' | 'declined', note?: string): Promise<void> {
    const u = this.requireRole('advisor');
    const c = this.comm();
    const x = kind === 'post' ? c.posts.find((p) => p.id === rid) : c.replies.find((r) => r.id === rid);
    if (!x || (x.status !== 'held' && x.status !== 'approved')) throw new Error('Nothing to decide on.');
    x.status = decision;
    x.reviewNote = note?.trim() || undefined;
    for (const r of c.reports) if (r.kind === kind && r.targetId === rid) r.resolved = true;
    const post = c.posts.find((p) => p.id === (kind === 'post' ? rid : (x as StoredReply).postId))!;
    this.notify(x.authorId, u.id, 'community', `${decision === 'approved' ? `Your ${kind} is now visible: ` : `Your ${kind} was not published: `}${post.title}`, undefined, '/family/community', '/advisor/community');
    if (kind === 'reply' && decision === 'approved') this.notify(post.authorId, x.authorId, 'community', `New reply to your post: ${post.title}`, undefined, '/family/community', '/advisor/community');
    this.persist();
  }

  // ---------- Admin console (mirrors migration 0017) ----------

  private requireAdmin(): User {
    const u = this.requireRole('advisor');
    if (u.teamRole !== 'ops') throw new AccessDenied('Only the Ops lead can do this.');
    return u;
  }

  private adminNote(action: string, target: string, detail?: string) {
    (this.db.adminLog ??= []).push({ at: nowIso(), actorId: this.me().id, action, target, detail });
  }

  async adminFamilies(): Promise<AdminFamily[]> {
    this.requireAdmin();
    const name = (uid?: string) => this.db.users.find((x) => x.id === uid)?.name;
    return this.db.families.map((f) => ({
      id: f.id, name: f.name, stage: f.stage, advisorId: f.advisorId, advisorName: name(f.advisorId), givingAdvisorId: f.givingAdvisorId,
      partnerId: f.partnerId, partnerName: this.db.partners.find((p) => p.id === f.partnerId)?.name, createdAt: f.createdAt,
      members: this.db.users.filter((x) => x.familyId === f.id).length, activeMembers: this.db.users.filter((x) => x.familyId === f.id && x.status === 'active').length,
      lastActive: (this.db.usage ?? []).filter((e) => e.familyId === f.id).map((e) => e.at).sort().pop(), isTest: /^test\b/i.test(f.name),
    })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async adminPeople(): Promise<AdminPerson[]> {
    this.requireAdmin();
    return this.db.users.map((p) => ({
      id: p.id, name: p.name, email: p.email, role: p.role, status: p.status, teamRole: p.teamRole, relation: p.relation, familyId: p.familyId,
      familyName: this.db.families.find((f) => f.id === p.familyId)?.name, partnerName: this.db.partners.find((x) => x.id === p.partnerId)?.name,
      charityName: this.db.charities.find((x) => x.id === p.charityId)?.name,
      lastSignIn: this.db.audit.filter((e) => e.actorId === p.id && e.action === 'signed_in').map((e) => e.at).sort().pop(),
      twoStep: this.twoStep.has(p.id) || (p.role === 'advisor' && p.status === 'active' && p.email !== 'lawrence@entruvant.com'),
      expensesDeputy: (this.db.expenseDeputies ?? []).includes(p.id),
      invitedAt: this.db.invitations.filter((i) => i.userId === p.id).map((i) => i.createdAt).sort().pop(),
    })).sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
  }

  async adminOrgs(): Promise<AdminOrg[]> {
    this.requireAdmin();
    return [
      ...this.db.partners.map((p) => ({ kind: 'partner' as const, id: p.id, name: p.name, people: this.db.users.filter((x) => x.partnerId === p.id).length, families: this.db.families.filter((f) => f.partnerId === p.id).length })),
      ...this.db.charities.map((c) => ({ kind: 'charity' as const, id: c.id, name: c.name, people: this.db.users.filter((x) => x.charityId === c.id).length, families: 0 })),
    ];
  }

  async adminAudit(): Promise<AdminAuditRow[]> {
    this.requireAdmin();
    const name = (uid?: string) => this.db.users.find((x) => x.id === uid)?.name;
    const rows: AdminAuditRow[] = [
      ...this.db.audit.map((e) => ({ at: e.at, source: 'access' as const, actorName: e.actorName, action: e.action, familyName: this.db.families.find((f) => f.id === e.familyId)?.name, target: e.target })),
      ...(this.db.adminLog ?? []).map((l) => ({ at: l.at, source: 'admin' as const, actorName: name(l.actorId), action: l.action, target: l.target + (l.detail ? `: ${l.detail}` : '') })),
    ];
    return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 500);
  }

  async adminSetAdvisor(familyId: string, userId: string): Promise<void> {
    this.requireAdmin();
    const a = this.db.users.find((x) => x.id === userId && x.role === 'advisor' && x.status === 'active');
    if (!a) throw new Error('Choose an active member of the team.');
    const f = this.getFamily(familyId);
    f.advisorId = userId;
    this.adminNote('changed advisor', f.name, a.name);
    this.persist();
  }

  async adminSetStage(familyId: string, stage: Stage): Promise<void> {
    this.requireAdmin();
    const f = this.getFamily(familyId);
    f.stage = stage;
    this.adminNote('changed stage', f.name, stage);
    this.persist();
  }

  async adminSetTeamRole(userId: string, role: TeamRole): Promise<void> {
    const me = this.requireAdmin();
    const p = this.db.users.find((x) => x.id === userId);
    if (!p || p.role !== 'advisor') throw new Error('Choose a member of the team.');
    if (p.status === 'disabled') throw new Error('Switch the account back on first.');
    if (p.teamRole === role) return;
    if (p.id === me.id && p.teamRole === 'ops') throw new Error('You cannot take away your own Ops role. Another Ops lead can.');
    if (p.teamRole === 'ops' && !this.db.users.some((x) => x.id !== p.id && this.isOps(x))) throw new Error('There must always be one active Ops lead.');
    p.teamRole = role; this.adminNote('changed team role', p.name, role); this.persist();
  }

  async adminSetExpensesDeputy(userId: string, on: boolean): Promise<void> {
    const me = this.requireAdmin();
    const p = this.db.users.find((x) => x.id === userId);
    if (!p || p.role !== 'advisor') throw new Error('Choose a member of the team.');
    if (on && p.status !== 'active') throw new Error('Choose someone whose account is active.');
    if (on && p.id === me.id) throw new Error('Your deputy has to be someone else: nobody decides their own claims.');
    const d = (this.db.expenseDeputies ??= []);
    if (d.includes(p.id) === on) return;
    this.db.expenseDeputies = on ? [...d, p.id] : d.filter((x) => x !== p.id);
    this.adminNote(on ? 'named expenses deputy' : 'removed expenses deputy', p.name); this.persist();
  }

  async adminOverview(): Promise<AdminOverview> {
    this.requireAdmin();
    const people = await this.adminPeople();
    const all = this.expensesDb();
    const opsIds = new Set(this.db.users.filter((u) => u.teamRole === 'ops').map((u) => u.id));
    const signedIn = (uid: string) => this.db.audit.filter((e) => e.actorId === uid && e.action === 'signed_in').map((e) => e.at).sort().pop();
    const deputy = this.db.users.find((u) => (this.db.expenseDeputies ?? []).includes(u.id) && u.status === 'active');
    return {
      invited: people.filter((p) => p.status === 'invited').map((p) => ({ id: p.id, name: p.name, role: p.role, familyName: p.familyName, invitedAt: p.invitedAt })),
      staffWithoutTwoStep: people.filter((p) => p.role === 'advisor' && p.status === 'active' && !p.twoStep).map((p) => ({ id: p.id, name: p.name })),
      deletionRequests: this.deletions.filter((d) => d.status === 'open').map((d) => ({ id: d.id, requesterName: d.requesterName, familyId: d.familyId, familyName: this.db.families.find((f) => f.id === d.familyId)?.name, scope: d.scope, createdAt: d.createdAt })),
      familiesNobodyIn: this.db.families.filter((f) => !/^test\b/i.test(f.name) && !this.db.users.some((u) => u.familyId === f.id && u.status === 'active')).map((f) => ({ id: f.id, name: f.name })),
      expensesWaiting: all.filter((e) => e.status === 'submitted').length,
      expensesToPay: all.filter((e) => e.status === 'approved').length,
      opsClaimsWaiting: all.filter((e) => ['submitted', 'approved'].includes(e.status) && e.userId && opsIds.has(e.userId)).length,
      deputy: deputy?.name, opsLeads: this.db.users.filter((u) => this.isOps(u)).length,
      feedbackNew: this.feedbackDb().filter((f) => f.status === 'new').length,
      switchedOff: people.filter((p) => p.status === 'disabled').length,
      quietFamilyMembers: this.db.users.filter((u) => u.role === 'family' && u.status === 'active' && (signedIn(u.id) ?? '') < new Date(Date.now() - 90 * 86_400_000).toISOString()).length,
    };
  }

  async adminAuditBetween(from: string, to: string): Promise<AdminAuditRow[]> {
    this.requireAdmin();
    if (!from || !to || to < from) throw new Error('Choose a start and an end date.');
    const end = new Date(new Date(`${to}T00:00:00`).getTime() + 86_400_000).toISOString();
    const start = new Date(`${from}T00:00:00`).toISOString();
    const name = (uid?: string) => this.db.users.find((x) => x.id === uid)?.name;
    return [
      ...this.db.audit.map((e) => ({ at: e.at, source: 'access' as const, actorName: e.actorName, action: e.action, familyName: this.db.families.find((f) => f.id === e.familyId)?.name, target: e.target })),
      ...(this.db.adminLog ?? []).map((l) => ({ at: l.at, source: 'admin' as const, actorName: name(l.actorId), action: l.action, target: l.target + (l.detail ? `: ${l.detail}` : '') })),
    ].filter((r) => r.at >= start && r.at < end).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5000);
  }

  async adminSetAccount(userId: string, on: boolean): Promise<void> {
    const me = this.requireAdmin();
    if (userId === me.id) throw new Error('You cannot switch off your own account.');
    const p = this.db.users.find((x) => x.id === userId) as (User & { before?: 'invited' | 'active' }) | undefined;
    if (!p) throw new Error('No such account.');
    if (!on && p.status !== 'disabled') { p.before = p.status; p.status = 'disabled'; this.adminNote('switched off account', p.name, p.email); }
    else if (on && p.status === 'disabled') { p.status = p.before ?? 'invited'; delete p.before; this.adminNote('switched on account', p.name, p.email); }
    this.persist();
  }

  async adminSaveOrg(kind: 'partner' | 'charity', oid: string | null, nm: string): Promise<void> {
    this.requireAdmin();
    const n = nm.trim();
    if (!n || n.length > 120) throw new Error('Give it a name.');
    const list = kind === 'partner' ? this.db.partners : this.db.charities;
    if (oid) { const o = list.find((x) => x.id === oid); if (!o) throw new Error('Not found.'); o.name = n; }
    else list.push({ id: id(), name: n });
    this.adminNote(`${oid ? 'renamed' : 'added'} ${kind}`, n);
    this.persist();
  }

  async adminDeleteTestFamily(familyId: string): Promise<void> {
    this.requireAdmin();
    const f = this.getFamily(familyId);
    if (!/^test\b/i.test(f.name)) throw new Error('Only test families (named "TEST ...") can be deleted here.');
    const people = new Set(this.db.users.filter((x) => x.familyId === familyId).map((x) => x.id));
    const keep = <T extends { familyId?: string }>(xs: T[]) => xs.filter((x) => x.familyId !== familyId);
    this.db.answers = keep(this.db.answers); this.db.ratings = keep(this.db.ratings); if (this.db.ratingHistory) this.db.ratingHistory = keep(this.db.ratingHistory); this.db.docs = keep(this.db.docs);
    this.db.messages = keep(this.db.messages); this.db.tasks = keep(this.db.tasks); this.db.progress = keep(this.db.progress); this.db.audit = keep(this.db.audit).filter((e) => !people.has(e.actorId));
    this.db.invitations = this.db.invitations.filter((i) => !people.has(i.userId));
    this.db.users = this.db.users.filter((x) => !people.has(x.id));
    this.db.families = this.db.families.filter((x) => x.id !== familyId);
    this.adminNote('deleted test family', f.name, `${people.size} people`);
    this.persist();
  }

  // ---------- Roadmap votes ----------

  private votes() {
    if (!this.db.roadmapVotes) {
      // A few demo votes from other families, so the team's page has something to show.
      const fam = this.db.users.filter((u) => u.role === 'family' && u.status === 'active' && !u.email.startsWith('margaret'));
      const v = (i: number, itemId: string, mins: number, note?: string) => fam[i % Math.max(1, fam.length)] && ({
        itemId, userId: fam[i % fam.length].id, familyId: fam[i % fam.length].familyId!, note, at: new Date(Date.now() - mins * 60000).toISOString(),
      });
      this.db.roadmapVotes = [v(0, 'C1', 300, 'We would ask it things late in the evening, when our advisor is not around.'), v(1, 'C1', 2000), v(0, 'D3', 900), v(1, 'B9', 4000, 'Grandchildren would use this more than we would.')]
        .filter((x): x is NonNullable<typeof x> => !!x)
        .filter((x, i, all) => all.findIndex((y) => y.itemId === x.itemId && y.userId === x.userId) === i);
    }
    return this.db.roadmapVotes;
  }

  async myRoadmapVotes(): Promise<RoadmapVote[]> {
    let u: User;
    try { u = this.me(); } catch { return []; }
    if (u.role !== 'family') return [];
    return clone(this.votes().filter((v) => v.familyId === u.familyId).sort((a, b) => a.at.localeCompare(b.at))
      .map((v) => ({ itemId: v.itemId, userId: v.userId, name: this.db.users.find((x) => x.id === v.userId)?.name ?? '', note: v.note, mine: v.userId === u.id, at: v.at })));
  }

  async roadmapVote(itemId: string, on: boolean, note?: string): Promise<void> {
    const u = this.me();
    if (u.role !== 'family' || !u.familyId) throw new AccessDenied('Only family members can vote on the roadmap.');
    if (!/^[A-Z][0-9]{1,2}(\.[0-9]{1,2})?[a-z]?$/.test(itemId)) throw new Error('Not a roadmap item.');
    const all = this.votes();
    const i = all.findIndex((v) => v.itemId === itemId && v.userId === u.id);
    const why = note?.trim().slice(0, 500) || undefined;
    if (on) { if (i >= 0) all[i].note = why; else all.push({ itemId, userId: u.id, familyId: u.familyId, note: why, at: nowIso() }); }
    else if (i >= 0) all.splice(i, 1);
    this.persist();
  }

  async roadmapVoteList(): Promise<RoadmapVoteRow[]> {
    this.requireRole('advisor');
    return clone(this.votes().map((v) => {
      const fam = this.db.families.find((f) => f.id === v.familyId);
      return { itemId: v.itemId, userId: v.userId, name: this.db.users.find((x) => x.id === v.userId)?.name ?? '', familyId: v.familyId,
        familyName: fam?.name ?? '', isTest: /^test\b/i.test(fam?.name ?? ''), note: v.note, at: v.at };
    }).sort((a, b) => b.at.localeCompare(a.at)));
  }

  // ---------- Feature requests ----------

  private requests() {
    if (!this.db.featureRequests) {
      const by = (email: string) => this.db.users.find((u) => u.email === email)?.id;
      const ago = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
      this.db.featureRequests = [
        { id: id(), authorId: by('peter@okafor.family') ?? '', title: 'A shared family calendar', body: 'So we can all see Academy sessions and gatherings in one place.', status: 'planned', roadmapItem: 'B7', reply: 'Yes: calendar files for sessions are coming next.', repliedBy: by('akash@entruvant.com'), repliedAt: ago(1), at: ago(3) },
        { id: id(), authorId: by('harbour@partners.entruvant.com') ?? '', title: 'Cohort summary we can send to our board', status: 'new', at: ago(0.2) },
      ].filter((r) => r.authorId) as NonNullable<typeof this.db.featureRequests>;
    }
    return this.db.featureRequests;
  }

  async submitFeatureRequest(title: string, body?: string): Promise<void> {
    const u = this.me();
    const t = title.trim();
    if (t.length < 3 || t.length > 120) throw new Error('Give it a short title (3 to 120 characters).');
    const all = this.requests();
    if (all.filter((r) => r.authorId === u.id && Date.parse(r.at) > Date.now() - 86400000).length >= 10) throw new Error('That is ten suggestions today. Thank you; please send more tomorrow.');
    all.unshift({ id: id(), authorId: u.id, title: t, body: body?.trim().slice(0, 2000) || undefined, status: 'new', at: nowIso() });
    for (const s of this.db.users.filter((x) => x.role === 'advisor' && x.teamRole === 'ops' && x.status === 'active'))
      this.notify(s.id, u.id, 'request', `${u.name} suggested a feature`, undefined, '/suggest', '/advisor/requests');
    this.persist();
  }

  async myFeatureRequests(): Promise<FeatureRequest[]> {
    const u = this.me();
    return clone(this.requests().filter((r) => r.authorId === u.id).map(({ authorId: _a, repliedBy: _b, ...r }) => r));
  }

  async featureRequestList(): Promise<FeatureRequestRow[]> {
    this.requireRole('advisor');
    return clone(this.requests().map(({ authorId, repliedBy, ...r }) => {
      const a = this.db.users.find((x) => x.id === authorId);
      const fam = this.db.families.find((f) => f.id === a?.familyId);
      const org = fam?.name ?? this.db.partners.find((p) => p.id === a?.partnerId)?.name ?? this.db.charities.find((c) => c.id === a?.charityId)?.name ?? 'Entruvant';
      return { ...r, repliedByName: this.db.users.find((x) => x.id === repliedBy)?.name, authorId, authorName: a?.name ?? '', authorRole: a?.role ?? 'family',
        familyId: a?.familyId, orgName: org, isTest: /^test\b/i.test(fam?.name ?? '') };
    }));
  }

  async answerFeatureRequest(rid: string, status: RequestStatus, reply?: string, roadmapItem?: string): Promise<void> {
    const u = this.requireRole('advisor');
    const r = this.requests().find((x) => x.id === rid);
    if (!r) throw new Error('No such suggestion.');
    const rep = reply?.trim() || undefined;
    if (rep !== r.reply) { r.repliedAt = rep ? nowIso() : r.repliedAt; if (rep) r.repliedBy = u.id; }
    Object.assign(r, { status, reply: rep, roadmapItem: roadmapItem?.trim() || undefined });
    this.notify(r.authorId, u.id, 'request', `The Entruvant team answered your suggestion: ${r.title}`, undefined, '/suggest', '/suggest');
    this.persist();
  }

  async setCommunityOpen(on: boolean): Promise<void> {
    this.requireAdmin();
    this.comm();
    this.db.communityOpen = on;
    this.adminNote(on ? 'opened' : 'closed', 'the community');
    this.persist();
  }

  async accessLog(): Promise<AuditEvent[]> {
    const u = this.requireRole('family');
    const advisors = new Set(this.db.users.filter((x) => x.role === 'advisor').map((x) => x.id));
    return clone(
      this.db.audit
        .filter((e) => e.familyId === u.familyId && advisors.has(e.actorId))
        .sort((a, b) => b.at.localeCompare(a.at)),
    );
  }

  // ---------- Academy ----------

  async courses(): Promise<Course[]> {
    const u = this.requireRole('family', 'advisor');
    this.acad();
    return clone(
      this.db.courses
        .filter((c) => this.courseUnlocked(u, c))
        .sort((a, b) => stageIndex(a.stage) - stageIndex(b.stage) || (a.position ?? 0) - (b.position ?? 0)),
    );
  }

  async lessons(courseId: string): Promise<Lesson[]> {
    const u = this.requireRole('family', 'advisor');
    this.acad();
    const c = this.db.courses.find((x) => x.id === courseId);
    if (!c || !this.courseUnlocked(u, c)) throw new AccessDenied('This course opens later in your journey.');
    return clone(this.db.lessons.filter((l) => l.courseId === courseId).sort((a, b) => a.order - b.order));
  }

  /** Member: own progress. Advisor: everyone in the family. */
  async progress(familyId: string): Promise<LessonProgress[]> {
    const u = this.requireFamily(familyId);
    const all = this.db.progress.filter((p) => p.familyId === familyId);
    return clone(u.role === 'advisor' ? all : all.filter((p) => p.userId === u.id));
  }

  async completeLesson(lessonId: string, response?: string, file?: FileRef): Promise<LessonProgress> {
    const u = this.requireRole('family');
    const l = this.db.lessons.find((x) => x.id === lessonId);
    const c = l && this.db.courses.find((x) => x.id === l.courseId);
    if (!l || !c || !this.courseUnlocked(u, c)) throw new AccessDenied();
    this.checkFile(file);
    if (l.kind === 'assignment' && !response?.trim() && !file) throw new Error('Write a response or attach a file.');
    let p = this.db.progress.find((x) => x.userId === u.id && x.lessonId === lessonId);
    if (p) Object.assign(p, { completedAt: nowIso(), response, file });
    else {
      p = { userId: u.id, familyId: u.familyId!, lessonId, completedAt: nowIso(), response, file };
      this.db.progress.push(p);
    }
    if (l.kind === 'assignment') this.audit('submitted_assignment', u.familyId, l.title, l.id);
    this.persist();
    return clone(p);
  }

  /** Academy 2 demo state, created on first use so older saved demos pick it up. */
  private acad() {
    if (!this.db.academy) {
      const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
      const ahead = (d: number, h: number) => { const x = new Date(Date.now() + d * 864e5); x.setHours(h, 0, 0, 0); return x.toISOString(); };
      const sec: Record<string, string> = { l1: 'Start here', l2: 'Start here', l3: 'Reflect', l4: 'Before the workshop', l5: 'After the workshop' };
      for (const l of this.db.lessons) {
        if (sec[l.id]) l.section = sec[l.id];
        const c = this.db.courses.find((x) => x.id === l.courseId);
        if (c?.program) l.section ||= l.kind === 'assignment' ? 'Your project' : 'Before the session';
      }
      for (const c of this.db.courses) if (c.program) c.format = 'live';
      const disc = this.db.courses.find((c) => c.id === 'c-disc');
      if (disc) { disc.format = 'live'; disc.outcomes = 'Start a conversation you have been putting off\nListen without fixing\nAgree a next step together'; }
      const snap = this.db.courses.find((c) => c.id === 'c-snap');
      if (snap) snap.outcomes = 'Know what the journey is for and what comes next\nSee the three patterns that undo family transitions\nWrite down what you hope your family is still doing in thirty years';
      const l2 = this.db.lessons.find((l) => l.id === 'l2');
      if (l2) l2.resources = [{ name: 'The Entruvant journey, on entruvant.com', url: 'https://entruvant.com' }];
      if (!this.db.lessons.some((l) => l.id === 'l9')) {
        this.db.lessons.push({
          id: 'l9', courseId: 'c-snap', order: 4, section: 'Reflect', title: 'Check your understanding', kind: 'quiz', minutes: 3, passMark: 67,
          body: 'Three short questions on the reading. You can try again.',
          quiz: [
            { q: 'What do most families plan for?', options: ['Where the wealth goes', 'Who will carry it', 'Both, equally'] },
            { q: 'What do families who succeed prepare?', options: ['The paperwork only', 'The people who will carry the wealth', 'A larger portfolio'] },
            { q: 'What is the Snapshot for?', options: ['A first picture of where your family is', 'A final report', 'An investment review'] },
          ],
        });
      }
      // Margaret passed the check, so she has finished "Beginning well" and holds its badge.
      if (!this.db.progress.some((p) => p.userId === 'u-margaret' && p.lessonId === 'l9')) this.db.progress.push({ userId: 'u-margaret', familyId: 'f-avery', lessonId: 'l9', completedAt: ago(1) });
      this.db.academy = {
        quizKeys: { l9: [0, 1, 0] },
        quiz: [{ userId: 'u-margaret', lessonId: 'l9', familyId: 'f-avery', score: 100, at: ago(1) }],
        notes: [],
        views: [{ userId: 'u-margaret', lessonId: 'l3', familyId: 'f-avery', seconds: 0, at: ago(2) }],
        feedback: [{ userId: 'u-margaret', lessonId: 'l3', familyId: 'f-avery', body: 'Sunday dinner is exactly the kind of thing the Blueprint protects. Bring this to Cornerstone; I would like the whole family to hear it.', byId: 'u-bob', at: ago(1) }],
        comments: [{ id: id(), lessonId: 'l3', familyId: 'f-avery', userId: 'u-david', body: 'I wrote about the business, but Sunday dinner is the better answer.', at: ago(1) }],
        sessions: [{ id: id(), courseId: 'c-disc', familyId: 'f-avery', starts: ahead(9, 18), minutes: 90, place: 'The Avery home, with Bob', note: 'Bring your answer to the second lesson.' }],
      };
    }
    return this.db.academy;
  }

  private openLesson(u: User, lessonId: string) {
    this.acad();
    const l = this.db.lessons.find((x) => x.id === lessonId);
    const c = l && this.db.courses.find((x) => x.id === l.courseId);
    if (!l || !c || !this.courseUnlocked(u, c)) throw new AccessDenied('This lesson is not open to you.');
    return { l, c };
  }

  private nameOf(uid?: string) { return this.db.users.find((x) => x.id === uid)?.name ?? 'Someone'; }

  async myCourse(courseId: string): Promise<MyCourse> {
    const u = this.requireRole('family');
    const c = this.db.courses.find((x) => x.id === courseId);
    if (!c || !this.courseUnlocked(u, c)) throw new AccessDenied('This course is not open to you.');
    const a = this.acad();
    const ids = new Set(this.db.lessons.filter((l) => l.courseId === courseId).map((l) => l.id));
    const mine = <T extends { userId: string; lessonId: string }>(xs: T[]) => xs.filter((x) => x.userId === u.id && ids.has(x.lessonId));
    return clone({
      notes: Object.fromEntries(mine(a.notes).map((n) => [n.lessonId, n.body])),
      views: mine(a.views).sort((x, y) => y.at.localeCompare(x.at)).map(({ lessonId, seconds, at }) => ({ lessonId, seconds, at })),
      quiz: Object.fromEntries(mine(a.quiz).map((q) => [q.lessonId, q.score])),
      feedback: Object.fromEntries(mine(a.feedback).map((f) => [f.lessonId, { body: f.body, by: this.nameOf(f.byId), at: f.at }])),
      comments: a.comments.filter((x) => x.familyId === u.familyId && ids.has(x.lessonId)).sort((x, y) => x.at.localeCompare(y.at))
        .map((x) => ({ id: x.id, lessonId: x.lessonId, userId: x.userId, by: this.nameOf(x.userId), body: x.body, at: x.at })),
      sessions: a.sessions.filter((x) => x.courseId === courseId && (!x.familyId || x.familyId === u.familyId)).sort((x, y) => x.starts.localeCompare(y.starts)),
    });
  }

  async lastLesson() {
    const u = this.me();
    if (u.role !== 'family') return null;
    const v = this.acad().views.filter((x) => x.userId === u.id).sort((x, y) => y.at.localeCompare(x.at))
      .find((x) => { const l = this.db.lessons.find((y) => y.id === x.lessonId); const c = l && this.db.courses.find((y) => y.id === l.courseId); return c && this.courseUnlocked(u, c); });
    if (!v) return null;
    return { lessonId: v.lessonId, courseId: this.db.lessons.find((l) => l.id === v.lessonId)!.courseId, seconds: v.seconds, at: v.at };
  }

  async touchLesson(lessonId: string, seconds = 0): Promise<void> {
    const u = this.me();
    if (u.role !== 'family') return;
    this.openLesson(u, lessonId);
    const a = this.acad();
    const v = a.views.find((x) => x.userId === u.id && x.lessonId === lessonId);
    if (v) Object.assign(v, { seconds: Math.max(0, Math.round(seconds)), at: nowIso() });
    else a.views.push({ userId: u.id, lessonId, familyId: u.familyId!, seconds: Math.max(0, Math.round(seconds)), at: nowIso() });
    this.persist();
  }

  async saveLessonNote(lessonId: string, body: string): Promise<void> {
    const u = this.me();
    this.openLesson(u, lessonId);
    const a = this.acad();
    a.notes = a.notes.filter((n) => !(n.userId === u.id && n.lessonId === lessonId));
    if (body.trim()) a.notes.push({ userId: u.id, lessonId, body: body.slice(0, 10000) });
    this.persist();
  }

  async addLessonComment(lessonId: string, body: string, familyId?: string): Promise<void> {
    const u = this.requireRole('family', 'advisor');
    if (!body.trim()) throw new Error('Write something first.');
    const { l, c } = this.openLesson(u, lessonId);
    const fam = u.role === 'family' ? u.familyId! : familyId;
    if (!fam) throw new AccessDenied();
    if (u.role === 'family' && familyId && familyId !== u.familyId) throw new AccessDenied();
    if (u.role === 'advisor') this.requireAdvisorOf(fam);
    this.acad().comments.push({ id: id(), lessonId, familyId: fam, userId: u.id, body: body.trim().slice(0, 2000), at: nowIso() });
    const f = this.getFamily(fam);
    for (const m of [...this.db.users.filter((x) => x.familyId === fam && x.role === 'family').map((x) => x.id), f.advisorId]) {
      this.notify(m, u.id, 'comment', `${u.name} commented on “${l.title}”`, fam, `/family/academy/${c.id}?lesson=${l.id}`, `/advisor/families/${fam}?tab=academy`);
    }
    this.persist();
  }

  async deleteLessonComment(cid: string): Promise<void> {
    const u = this.me();
    const a = this.acad();
    const x = a.comments.find((y) => y.id === cid);
    if (!x || x.userId !== u.id) throw new AccessDenied('You can remove only your own comments.');
    a.comments = a.comments.filter((y) => y.id !== cid);
    this.persist();
  }

  async submitQuiz(lessonId: string, choices: number[]): Promise<QuizResult> {
    const u = this.requireRole('family');
    const { l } = this.openLesson(u, lessonId);
    const a = this.acad();
    const key = a.quizKeys[lessonId] ?? [];
    if (!key.length) throw new Error('This knowledge check has no answers set yet.');
    if (choices.length !== key.length || choices.some((x) => x == null || x < 0)) throw new Error('Answer every question.');
    const correct = key.map((k, i) => choices[i] === k);
    const score = Math.round((100 * correct.filter(Boolean).length) / key.length);
    const prev = a.quiz.find((q) => q.userId === u.id && q.lessonId === lessonId);
    if (prev) Object.assign(prev, { score: Math.max(prev.score, score), at: nowIso() });
    else a.quiz.push({ userId: u.id, lessonId, familyId: u.familyId!, score, at: nowIso() });
    const passed = score >= (l.passMark ?? 0);
    if (passed && !this.db.progress.some((p) => p.userId === u.id && p.lessonId === lessonId)) {
      this.db.progress.push({ userId: u.id, familyId: u.familyId!, lessonId, completedAt: nowIso() });
    }
    this.persist();
    return { score, passed, correct };
  }

  // ---------- advisor ----------

  async myFamilies(): Promise<Family[]> {
    const u = this.requireRole('advisor');
    return clone(this.db.families.filter((f) => f.advisorId === u.id));
  }

  async family(familyId: string): Promise<Family> {
    const me = this.me();
    const holdsTask = me.role === 'advisor' && this.db.tasks.some((t) => t.familyId === familyId && (t.assigneeId === me.id || t.createdBy === me.id));
    if (!holdsTask && !this.isGivingStaff(me, familyId)) this.requireFamily(familyId);
    return clone(this.getFamily(familyId));
  }

  async createFamily(name: string): Promise<Family> {
    const u = this.requireRole('advisor');
    if (!name.trim()) throw new Error('Give the family a name.');
    const giving = this.db.users.filter((x) => x.role === 'advisor' && x.teamRole === 'giving').sort((a, b) => a.name.localeCompare(b.name))[0];
    const f: Family = { id: id(), name: name.trim(), advisorId: u.id, stage: 'snapshot', createdAt: nowIso(), givingAdvisorId: giving?.id };
    this.db.families.push(f);
    this.createStageTasks(f, u.id);
    this.queue('family.created', { family: f.name, advisor: u.name, stage: f.stage });
    this.persist();
    return clone(f);
  }

  async setStage(familyId: string, stage: Stage): Promise<Family> {
    const u = this.requireAdvisorOf(familyId);
    const f = this.getFamily(familyId);
    if (f.stage === stage) return clone(f);
    f.stage = stage;
    this.createStageTasks(f, u.id);
    this.audit('changed_stage', familyId, stage);
    this.queue('family.stage_changed', { family: f.name, stage });
    this.persist();
    return clone(f);
  }

  async inviteMember(familyId: string, name: string, email: string, relation: string): Promise<Invitation> {
    this.requireAdvisorOf(familyId);
    const e = email.trim().toLowerCase();
    if (!name.trim() || !EMAIL.test(e)) throw new Error('Enter a name and a valid email.');
    if (this.db.users.some((x) => x.email.toLowerCase() === e)) throw new Error('Someone already has an account with that email.');
    const u: User = { id: id(), email: e, name: name.trim(), role: 'family', status: 'invited', familyId, relation: relation.trim() || undefined };
    const part = () => Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, 'X');
    const inv: Invitation = { code: `${part()}-${part()}`, userId: u.id, createdAt: nowIso() };
    this.db.users.push(u);
    this.db.invitations.push(inv);
    this.audit('invited_member', familyId, u.name, u.id);
    this.queue('member.invited', { family: this.getFamily(familyId).name, name: u.name, email: u.email });
    this.persist();
    return clone(inv);
  }

  async invitations(familyId: string) {
    this.requireAdvisorOf(familyId);
    return clone(
      this.db.invitations
        .map((i) => ({ ...i, user: this.db.users.find((x) => x.id === i.userId)! }))
        .filter((i) => i.user?.familyId === familyId),
    );
  }

  async saveDocument(doc: Partial<Doc> & { familyId: string; title: string; body: string; kind: Doc['kind'] }): Promise<Doc> {
    const u = this.requireAdvisorOf(doc.familyId);
    this.checkFile(doc.file);
    let d = doc.id ? this.db.docs.find((x) => x.id === doc.id) : undefined;
    if (d) {
      if (d.familyId !== doc.familyId || d.status === 'submitted') throw new AccessDenied();
      if (d.status === 'published') {
        if ((doc.forUserId ?? undefined) !== (d.forUserId ?? undefined)) throw new Error('Who a published document is for cannot change. Publish a new document instead.');
        const file = doc.file ?? d.file;
        if (doc.title !== d.title || doc.body !== d.body || doc.kind !== d.kind || file?.data !== d.file?.data) {
          (this.db.docVersions ??= []).push({ id: id(), documentId: d.id, version: d.version ?? 1, title: d.title, kind: d.kind, body: d.body, file: d.file,
            publishedAt: d.updatedAt ?? d.publishedAt, replacedAt: nowIso() });
          d.version = (d.version ?? 1) + 1;
          d.updatedAt = nowIso();
          this.audit('updated_document', d.familyId, doc.title, d.id);
          const staff = `/advisor/families/${d.familyId}?tab=documents`;
          for (const x of this.db.users.filter((x) => x.familyId === d!.familyId && x.role === 'family' && x.status === 'active' && (!d!.forUserId || x.id === d!.forUserId || d!.sharedWithFamily)))
            this.notify(x.id, u.id, 'document', `${u.name} updated a document: ${doc.title}`, d.familyId, '/family/documents', staff);
        }
      }
      Object.assign(d, { title: doc.title, body: doc.body, kind: doc.kind, forUserId: doc.forUserId, file: doc.file ?? d.file });
      if (doc.folderId !== undefined) d.folderId = this.folderFor(d.familyId, doc.folderId);
    } else {
      d = {
        id: id(), familyId: doc.familyId, title: doc.title, body: doc.body, kind: doc.kind, status: 'draft',
        audience: 'family', forUserId: doc.forUserId, authorId: u.id, file: doc.file, createdAt: nowIso(), version: 1,
        folderId: this.folderFor(doc.familyId, doc.folderId),
      };
      this.db.docs.push(d);
      if (d.file) this.audit('uploaded_document', d.familyId, d.title, d.id);
    }
    this.persist();
    return clone(d);
  }

  async publishDocument(docId: string): Promise<Doc> {
    const d = this.db.docs.find((x) => x.id === docId);
    if (!d) throw new AccessDenied();
    this.requireAdvisorOf(d.familyId);
    if (d.status !== 'draft') throw new Error('Only drafts can be published.');
    d.status = 'published';
    d.publishedAt = nowIso();
    const by = this.me();
    if (d.audience !== 'author') for (const x of this.db.users.filter((x) => x.familyId === d.familyId && x.role === 'family' && (!d.forUserId || x.id === d.forUserId)))
      this.notify(x.id, by.id, 'document', `${by.name} published a document: ${d.title}`, d.familyId, '/family/documents', `/advisor/families/${d.familyId}?tab=documents`);
    this.audit('published_document', d.familyId, d.title, d.id);
    this.persist();
    return clone(d);
  }

  async addTask(familyId: string, title: string, assigneeId?: string, due?: string, priority: TaskPriority = 'normal'): Promise<Task> {
    const u = this.requireAdvisorOf(familyId);
    if (!title.trim()) throw new Error('Give the task a title.');
    if (assigneeId && !this.db.users.some((x) => x.id === assigneeId && x.familyId === familyId)) throw new AccessDenied();
    const t: StoredTask = {
      id: id(), familyId, title: title.trim(), assigneeId: assigneeId || undefined, due: due || undefined, done: false,
      createdBy: u.id, stage: this.getFamily(familyId).stage, priority, position: Date.now(),
    };
    this.db.tasks.push(t);
    this.notifyTask(t, u);
    this.persist();
    return this.viewTask(t);
  }

  async createTask(n: NewTask): Promise<Task> {
    const u = n.familyId ? (this.isOps(this.me()) ? this.requireRole('advisor') : this.requireAdvisorOf(n.familyId)) : this.requireRole('advisor'); // 0055: the Ops lead adds tasks for any family
    if (!n.title.trim()) throw new Error('Give the task a title.');
    const visibility = n.familyId ? n.visibility : 'team';
    if (n.assigneeId) {
      const a = this.db.users.find((x) => x.id === n.assigneeId);
      const ok = a && (a.role === 'advisor' || (visibility === 'family' && a.role === 'family' && a.familyId === n.familyId));
      if (!ok) throw new Error('That person cannot be given this task.');
    }
    const t: StoredTask = {
      id: id(), familyId: n.familyId || undefined, title: n.title.trim(), notes: n.notes?.trim() ?? '', assigneeId: n.assigneeId || undefined,
      due: n.due || undefined, done: false, createdBy: u.id, stage: n.familyId ? n.stage ?? this.getFamily(n.familyId).stage : undefined,
      priority: n.priority ?? 'normal', visibility, position: Date.now(),
    };
    this.db.tasks.push(t);
    this.notifyTask(t, u);
    this.persist();
    return this.viewTask(t);
  }

  private notifyTask(t: StoredTask, by: User) {
    if (t.assigneeId) this.notify(t.assigneeId, by.id, 'task', `${by.name} gave you a task: ${t.title}`, t.familyId, '/family/tasks', '/advisor/tasks');
    else if (t.familyId && (t.visibility ?? 'family') === 'family')
      for (const x of this.db.users.filter((x) => x.familyId === t.familyId && x.role === 'family'))
        this.notify(x.id, by.id, 'task', `${by.name} added a task for your family: ${t.title}`, t.familyId, '/family/tasks', '/advisor/tasks');
  }

  async activity(familyId: string): Promise<AuditEvent[]> {
    this.requireAdvisorOf(familyId);
    return clone(this.db.audit.filter((e) => e.familyId === familyId).sort((a, b) => b.at.localeCompare(a.at)));
  }

  async saveCourse(c: Partial<Course> & Pick<Course, 'title' | 'summary' | 'stage'>): Promise<Course> {
    this.requireRole('advisor');
    if (!c.title.trim()) throw new Error('Give the course a title.');
    let x = c.id ? this.db.courses.find((y) => y.id === c.id) : undefined;
    const extra = { ...(c.format ? { format: c.format } : {}), ...(c.outcomes !== undefined ? { outcomes: c.outcomes } : {}) };
    if (x) Object.assign(x, { title: c.title.trim(), summary: c.summary, stage: c.stage }, extra);
    else {
      x = { id: id(), title: c.title.trim(), summary: c.summary, stage: c.stage, ...extra };
      this.db.courses.push(x);
    }
    this.persist();
    return clone(x);
  }

  async saveLesson(l: Partial<Lesson> & Pick<Lesson, 'courseId' | 'title' | 'kind' | 'body'>): Promise<Lesson> {
    this.requireRole('advisor');
    if (!this.db.courses.some((c) => c.id === l.courseId)) throw new AccessDenied();
    if (!l.title.trim()) throw new Error('Give the lesson a title.');
    let x = l.id ? this.db.lessons.find((y) => y.id === l.id) : undefined;
    const fields = {
      title: l.title.trim(), kind: l.kind, body: l.body, videoUrl: l.videoUrl || undefined, minutes: l.minutes || undefined,
      section: (l.section ?? '').trim(), resources: cleanResources(l.resources), quiz: cleanQuiz(l.quiz, l.kind), passMark: l.kind === 'quiz' ? l.passMark : undefined,
    };
    if (x) Object.assign(x, fields);
    else {
      const order = Math.max(0, ...this.db.lessons.filter((y) => y.courseId === l.courseId).map((y) => y.order)) + 1;
      x = { id: id(), courseId: l.courseId, order, ...fields };
      this.db.lessons.push(x);
    }
    this.persist();
    return clone(x);
  }

  async deleteLesson(lid: string): Promise<void> {
    this.requireRole('advisor');
    this.db.lessons = this.db.lessons.filter((l) => l.id !== lid);
    this.db.progress = this.db.progress.filter((p) => p.lessonId !== lid);
    this.persist();
  }

  async moveLesson(lid: string, dir: -1 | 1): Promise<void> {
    this.requireRole('advisor');
    const l = this.db.lessons.find((x) => x.id === lid);
    if (!l) throw new AccessDenied();
    const all = this.db.lessons.filter((x) => x.courseId === l.courseId).sort((a, b) => a.order - b.order);
    const i = all.indexOf(l);
    const j = i + dir;
    if (j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j], all[i]];
    all.forEach((x, k) => (x.order = k + 1));
    this.persist();
  }

  async quizKey(lessonId: string): Promise<number[]> {
    this.requireRole('advisor');
    return [...(this.acad().quizKeys[lessonId] ?? [])];
  }

  async saveQuizKey(lessonId: string, answers: number[]): Promise<void> {
    this.requireRole('advisor');
    const l = this.db.lessons.find((x) => x.id === lessonId);
    if (!l) throw new AccessDenied();
    const q = l.quiz ?? [];
    if (answers.length !== q.length) throw new Error('Give one answer for each question.');
    answers.forEach((a, i) => { if (a == null || a < 0 || a >= q[i].options.length) throw new Error(`Choose the right answer for question ${i + 1}.`); });
    this.acad().quizKeys[lessonId] = [...answers];
    this.persist();
  }

  async giveFeedback(userId: string, lessonId: string, body: string): Promise<void> {
    const me = this.requireRole('advisor');
    const m = this.db.users.find((x) => x.id === userId && x.role === 'family');
    if (!m?.familyId) throw new AccessDenied();
    this.requireAdvisorOf(m.familyId);
    if (!body.trim()) throw new Error('Write your feedback first.');
    if (!this.db.progress.some((p) => p.userId === userId && p.lessonId === lessonId)) throw new Error('Nothing has been submitted yet.');
    const a = this.acad();
    a.feedback = a.feedback.filter((f) => !(f.userId === userId && f.lessonId === lessonId));
    a.feedback.push({ userId, lessonId, familyId: m.familyId, body: body.trim(), byId: me.id, at: nowIso() });
    const l = this.db.lessons.find((x) => x.id === lessonId)!;
    this.notify(userId, me.id, 'comment', `${me.name} left feedback on “${l.title}”`, m.familyId, `/family/academy/${l.courseId}?lesson=${l.id}`, `/advisor/families/${m.familyId}?tab=academy`);
    this.persist();
  }

  async teamAcademy(familyId: string): Promise<TeamAcademy> {
    const me = this.me();
    const a = this.acad();
    if (me.role !== 'advisor' || this.getFamily(familyId).advisorId !== me.id) return { quiz: [], feedback: [], views: [], comments: [] };
    const f = <T extends { familyId: string }>(xs: T[]) => xs.filter((x) => x.familyId === familyId);
    return clone({
      quiz: f(a.quiz).map(({ userId, lessonId, score, at }) => ({ userId, lessonId, score, at })),
      feedback: f(a.feedback).map((x) => ({ userId: x.userId, lessonId: x.lessonId, body: x.body, by: this.nameOf(x.byId), at: x.at })),
      views: f(a.views).map(({ userId, lessonId, at }) => ({ userId, lessonId, at })),
      comments: f(a.comments).sort((x, y) => x.at.localeCompare(y.at)).map((x) => ({ id: x.id, lessonId: x.lessonId, userId: x.userId, by: this.nameOf(x.userId), body: x.body, at: x.at })),
    });
  }

  /** Award any badge now due: every lesson of a course completed. Badges are kept once earned. */
  private earn() {
    this.acad();
    const b = (this.db.badges ??= []);
    const byUser = new Map<string, LessonProgress[]>();
    for (const p of this.db.progress) byUser.set(p.userId, [...(byUser.get(p.userId) ?? []), p]);
    for (const c of this.db.courses) {
      const ls = this.db.lessons.filter((l) => l.courseId === c.id);
      if (!ls.length) continue;
      for (const [uid, ps] of byUser) {
        if (b.some((x) => x.userId === uid && x.courseId === c.id)) continue;
        const done = ls.map((l) => ps.find((p) => p.lessonId === l.id));
        if (done.every(Boolean)) b.push({ userId: uid, courseId: c.id, familyId: done[0]!.familyId, earnedAt: done.map((p) => p!.completedAt).sort().reverse()[0] });
      }
    }
    return b;
  }

  private canSeeProfile(t: User) {
    const me = this.me();
    if (t.role !== 'family' || t.status !== 'active') return false;
    if (me.id === t.id || (me.role === 'family' && me.familyId === t.familyId)) return true;
    if (me.role === 'advisor' && t.familyId && this.getFamily(t.familyId).advisorId === me.id) return true;
    return me.role === 'family' && !!this.db.memberProfiles?.[t.id]?.public;
  }

  async memberProfile(userId: string): Promise<MemberProfile> {
    const me = this.me();
    const t = this.db.users.find((u) => u.id === userId);
    if (!t || !this.canSeeProfile(t)) throw new AccessDenied('Not allowed');
    const close = (me.role === 'family' && me.familyId === t.familyId) || (me.role === 'advisor' && this.getFamily(t.familyId!).advisorId === me.id);
    const prof = this.db.memberProfiles?.[t.id];
    const badges = this.earn().filter((b) => b.userId === t.id).sort((x, y) => x.earnedAt.localeCompare(y.earnedAt)).map((b) => {
      const c = this.db.courses.find((x) => x.id === b.courseId)!;
      return { courseId: c.id, title: c.title, stage: c.stage, earnedAt: b.earnedAt };
    });
    this.persist();
    return clone({ id: t.id, name: t.name, relation: close ? t.relation : undefined, about: prof?.about ?? '', public: close ? !!prof?.public : undefined, badges });
  }

  async saveMyProfile(about: string, isPublic: boolean): Promise<void> {
    const me = this.me();
    if (me.role !== 'family') throw new AccessDenied('Only family members have a profile');
    if (about.trim().length > 280) throw new Error('Keep it to 280 characters.');
    (this.db.memberProfiles ??= {})[me.id] = { about: about.trim(), public: isPublic };
    this.persist();
  }

  // ---- B22 profile cards (mirrors 0050).
  private cards() {
    const db = (this.db.memberProfiles ??= {});
    if (!this.db.cardsSeeded) {
      this.db.cardsSeeded = true;
      const put = (id: string, c: Partial<ProfileCardFields>) => { db[id] = Object.assign({ about: '', public: false }, db[id], c); };
      put('u-bob', { title: 'Family advisor, Delivery', about: 'I walk with families from Discovery to the Blueprint, and stay for the years after.', timezone: 'Europe/London', location: 'London', workingHours: 'Monday to Thursday, 9 to 5', phone: '+44 20 7946 0000' });
      put('u-heath', { title: 'Sales and relationships', about: 'First conversations, partners and introductions.', timezone: 'Europe/London', location: 'Surrey', workingHours: 'Weekdays, 8 to 6' });
      put('u-lawrence', { title: 'Head of Giving', about: 'Helping families give with purpose, and keep giving well.', timezone: 'Asia/Hong_Kong', location: 'Hong Kong', workingHours: 'Weekdays, 9 to 6 Hong Kong time', status: 'Travelling', statusUntil: '2026-12-19' });
      put('u-akash', { title: 'Platform & People', about: 'Keeping the portal, the diary and the paperwork in order.', timezone: 'Europe/London', location: 'London', workingHours: 'Weekdays' });
      put('u-margaret', { title: 'Grandmother of five', timezone: 'Asia/Hong_Kong', location: 'Hong Kong' });
    }
    if (!this.db.cards61Seeded) {
      // 0061: the fuller profile, added to demo cards that may already be stored.
      this.db.cards61Seeded = true;
      const add = (id: string, c: Partial<ProfileCardFields>) => { db[id] = Object.assign({ about: '', public: false }, db[id], c); };
      const week = [1, 2, 3, 4, 5];
      add('u-bob', { pronunciation: 'BOB EM-bur-ee', languages: ['English'], expertise: ['Family governance', 'Succession', 'Family meetings'], startDate: '2025-08-04',
        reportsTo: 'u-akash', workDays: [1, 2, 3, 4], workStart: '09:00', workEnd: '17:00', linkedin: 'https://www.linkedin.com/in/demo-advisor' });
      add('u-heath', { languages: ['English'], expertise: ['Introductions', 'Partnerships'], startDate: '2025-06-02', reportsTo: 'u-akash', workDays: week, workStart: '08:00', workEnd: '18:00' });
      add('u-lawrence', { pronunciation: 'LOR-ence HO', languages: ['English', 'Cantonese', 'Mandarin'], expertise: ['Philanthropy', 'Charity due diligence', 'Impact'],
        startDate: '2025-09-01', reportsTo: 'u-akash', workDays: week, workStart: '09:00', workEnd: '18:00' });
      add('u-akash', { pronunciation: 'AH-kash', languages: ['English', 'Gujarati'], expertise: ['Operations', 'Platform', 'People'], startDate: '2025-05-01', workDays: week, workStart: '09:00', workEnd: '17:30' });
      add('u-margaret', { pronunciation: 'MAR-guh-ret', languages: ['English', 'Cantonese'] });
    }
    return db;
  }

  private canSeeCard(t: User) {
    const me = this.me();
    if (t.id === me.id) return true;
    if (t.status !== 'active') return false;
    if (t.role === 'advisor') return true;
    if (me.role === 'advisor') return true;
    if (t.role === 'family') return this.canSeeProfile(t);
    if (t.role === 'partner') return me.role === 'partner' && me.partnerId === t.partnerId;
    if (t.role === 'charity') return me.role === 'charity' && me.charityId === t.charityId;
    return false;
  }

  private cardClose(t: User) {
    const me = this.me();
    return t.id === me.id || me.role === 'advisor'
      || (t.role === 'family' && me.role === 'family' && me.familyId === t.familyId)
      || (t.role === 'partner' && me.partnerId === t.partnerId)
      || (t.role === 'charity' && me.charityId === t.charityId)
      || (t.role === 'advisor' && me.role === 'family' && this.getFamily(me.familyId!).advisorId === t.id);
  }

  async profileCard(userId: string): Promise<ProfileCard> {
    const me = this.me();
    const t = this.db.users.find((u) => u.id === userId);
    if (!t || !this.canSeeCard(t)) throw new AccessDenied('Not allowed');
    const c = this.cards()[t.id] ?? { about: '', public: false };
    const close = this.cardClose(t);
    const staff = me.role === 'advisor';
    const today = new Date().toISOString().slice(0, 10);
    const live = !!c.status && (!c.statusUntil || c.statusUntil >= today);
    const badges = t.role !== 'family' ? [] : this.earn().filter((b) => b.userId === t.id).sort((x, y) => x.earnedAt.localeCompare(y.earnedAt)).map((b) => {
      const k = this.db.courses.find((x) => x.id === b.courseId)!;
      return { courseId: k.id, title: k.title, stage: k.stage, earnedAt: b.earnedAt };
    });
    const org = t.role === 'family' ? ((close || staff) ? this.getFamily(t.familyId!).name : undefined)
      : t.role === 'partner' ? this.db.partners.find((x) => x.id === t.partnerId)?.name
      : t.role === 'charity' ? (this.db.charities ?? []).find((x: { id: string }) => x.id === t.charityId)?.name
      : 'Entruvant';
    const open = (close || t.role === 'advisor');
    this.persist();
    return clone({
      id: t.id, name: t.name, role: t.role, teamRole: t.teamRole, relation: close ? t.relation : undefined,
      title: c.title ?? '', about: c.about ?? '', pronouns: c.pronouns ?? '', photo: c.photo,
      status: live ? c.status! : '', statusUntil: live ? c.statusUntil : undefined,
      timezone: open ? c.timezone ?? '' : '', workingHours: open ? c.workingHours ?? '' : '',
      location: close ? c.location ?? '' : '', phone: close ? c.phone ?? '' : '', email: open ? t.email : undefined,
      public: t.id === me.id ? !!c.public : undefined, org, familyId: t.role === 'family' && (close || staff) ? t.familyId : undefined, badges,
      advises: staff && t.role === 'advisor' ? this.db.families.filter((f) => f.advisorId === t.id).length : undefined,
      openTasks: staff && t.role === 'advisor' ? this.db.tasks.filter((x) => x.assigneeId === t.id && !x.done).length : undefined,
      pronunciation: c.pronunciation ?? '', languages: c.languages ?? [],
      expertise: t.role !== 'family' ? c.expertise ?? [] : [],
      startDate: t.role === 'advisor' ? c.startDate : undefined, linkedin: t.role === 'advisor' ? c.linkedin ?? '' : '',
      reportsTo: staff && t.role === 'advisor' && c.reportsTo ? { id: c.reportsTo, name: this.db.users.find((u) => u.id === c.reportsTo)?.name ?? '' } : undefined,
      workDays: open ? c.workDays ?? [] : [], workStart: open ? c.workStart : undefined, workEnd: open ? c.workEnd : undefined,
    });
  }

  async teamPeople(): Promise<{ id: string; name: string }[]> {
    const me = this.me();
    if (me.role !== 'advisor') return [];
    return this.db.users.filter((u) => u.role === 'advisor' && u.status === 'active').map((u) => ({ id: u.id, name: u.name })).sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveMyCard(card: ProfileCardFields): Promise<void> {
    const me = this.me();
    if (card.about.trim().length > 280) throw new Error('Keep the line about you to 280 characters.');
    if (card.timezone) { try { new Intl.DateTimeFormat('en-GB', { timeZone: card.timezone }); } catch { throw new Error('That time zone is not recognised.'); } }
    const team = me.role === 'advisor';
    const sd = team ? card.startDate || undefined : undefined;
    if (sd && (!/^\d{4}-\d{2}-\d{2}$/.test(sd) || sd > new Date().toISOString().slice(0, 10) || sd < '1990-01-01')) throw new Error('That start date is not valid.');
    const tm = (x?: string) => { if (!x) return undefined; if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(x)) throw new Error('That date or time is not valid.'); return x; };
    const ws = team ? tm(card.workStart) : undefined, we = team ? tm(card.workEnd) : undefined;
    if (ws && we && ws >= we) throw new Error('Working hours must end after they start.');
    const boss = team ? card.reportsTo || undefined : undefined;
    if (boss && (boss === me.id || !this.db.users.some((u) => u.id === boss && u.role === 'advisor' && u.status === 'active'))) throw new Error('Choose a colleague on the team.');
    const li = team ? (card.linkedin ?? '').trim() : '';
    if (li && !LINKEDIN.test(li)) throw new Error('Use the address of a LinkedIn profile, like https://www.linkedin.com/in/your-name');
    const db = this.cards();
    const t = (s: string, n: number) => s.trim().slice(0, n);
    db[me.id] = { ...db[me.id], about: card.about.trim(), public: me.role === 'family' && !!card.public, title: t(card.title, 80), pronouns: t(card.pronouns, 30),
      location: t(card.location, 80), timezone: card.timezone.trim(), workingHours: t(card.workingHours, 80), phone: t(card.phone, 40),
      status: t(card.status, 60), statusUntil: card.status.trim() ? card.statusUntil || undefined : undefined,
      pronunciation: t(card.pronunciation ?? '', 60), languages: cleanLabels(card.languages ?? [], 8),
      expertise: me.role === 'family' ? [] : cleanLabels(card.expertise ?? [], 10),
      startDate: sd, reportsTo: boss, linkedin: li, workStart: ws, workEnd: we,
      workDays: team ? [...new Set((card.workDays ?? []).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b) : [] };
    this.persist();
  }

  async setMyPhoto(jpegDataUrl: string | null): Promise<void> {
    const me = this.me();
    if (jpegDataUrl && (!jpegDataUrl.startsWith('data:image/jpeg') || jpegDataUrl.length > 400_000)) throw new Error('That photograph could not be used.');
    const db = this.cards();
    db[me.id] = Object.assign({ about: '', public: false }, db[me.id], { photo: jpegDataUrl ?? undefined });
    this.persist();
  }

  async photosFor(userIds: string[]): Promise<Record<string, string>> {
    const db = this.cards();
    const out: Record<string, string> = {};
    for (const id of userIds.slice(0, 200)) {
      const u = this.db.users.find((x) => x.id === id);
      if (u && db[id]?.photo && this.canSeeCard(u)) out[id] = db[id].photo!;
    }
    return out;
  }

  async familyBadges(familyId: string): Promise<FamilyBadge[]> {
    const me = this.me();
    const ok = (me.role === 'family' && me.familyId === familyId) || (me.role === 'advisor' && this.getFamily(familyId).advisorId === me.id);
    if (!ok) return [];
    const out = this.earn().filter((b) => b.familyId === familyId).sort((x, y) => x.earnedAt.localeCompare(y.earnedAt))
      .map((b) => ({ userId: b.userId, name: this.nameOf(b.userId), courseId: b.courseId, title: this.db.courses.find((c) => c.id === b.courseId)!.title, earnedAt: b.earnedAt }));
    this.persist();
    return clone(out);
  }

  // ---- The assistant. The demo never calls the AI: it shows the panel with a reply built from demo data.
  assistantOn(): boolean { return true; }

  // ---- Forms (0049). Mirrors the database: copies the questions on sending; answers private to the person and their advisor.
  private formsDb() {
    if (!this.db.forms) {
      const q = (id: string, kind: FormQuestion['kind'], label: string, extra: Partial<FormQuestion> = {}): FormQuestion => ({ id, kind, label, help: '', options: [], required: false, ...extra });
      const pre: FormQuestion[] = [
        q('diet', 'short', 'Any dietary needs or allergies?', { required: true }),
        q('hope', 'long', 'What would make this weekend worthwhile for you?', { help: 'A sentence or two is plenty.' }),
        q('room', 'choice', 'Your room', { options: ['Twin', 'Double', 'No preference'] }),
        q('acts', 'multi', 'Which would you enjoy?', { options: ['A long walk', 'Time on the water', 'Quiet time to read', 'Cooking together'] }),
        q('ready', 'scale', 'How ready do you feel to talk openly as a family?', { help: '1 is not at all, 10 is completely.' }),
        q('first', 'yesno', 'Is this your first retreat of this kind?'),
      ];
      const intake: FormQuestion[] = [
        q('who', 'long', 'Who is in your immediate family, and who would you like involved?', { required: true }),
        q('when', 'date', 'When would suit you for a first conversation?'),
        q('heard', 'choice', 'How did you hear about Entruvant?', { options: ['A friend or family member', 'Our church', 'A partner firm', 'Other'] }),
      ];
      const now = nowIso();
      this.db.forms = [
        { id: 'fm-pre', title: 'Before Cornerstone', intro: 'A few questions so the weekend is ready for you. Each of you answers separately; only you and your advisor see your answers.', questions: pre, archived: false, createdByName: 'Bob Embury', updatedAt: now, sent: 1 },
        { id: 'fm-intake', title: 'Getting to know your family', intro: 'Before we first meet.', questions: intake, archived: false, createdByName: 'Heath Stone', updatedAt: now, sent: 0 },
      ];
      const due = new Date(); due.setDate(due.getDate() + 10);
      this.db.formSends = [{ id: 'fs-1', formId: 'fm-pre', familyId: 'f-avery', title: 'Before Cornerstone', intro: this.db.forms[0].intro, questions: pre, message: 'So we can get the weekend ready for you. Thank you.', due: due.toISOString().slice(0, 10), sentBy: 'u-bob', sentAt: now, closed: false }];
      this.db.formAnswers = [
        { sendId: 'fs-1', userId: 'u-margaret', answers: {}, status: 'waiting' },
        { sendId: 'fs-1', userId: 'u-david', answers: { diet: 'No shellfish', hope: 'Time with the children without phones.', room: 'Double', acts: ['A long walk'], ready: 7, first: true }, status: 'submitted', updatedAt: now, submittedAt: now },
      ];
    }
    return { forms: this.db.forms!, sends: this.db.formSends!, answers: this.db.formAnswers! };
  }

  private cleanQuestions(qs: FormQuestion[]): FormQuestion[] {
    return qs.filter((x) => x.label.trim()).map((x, n) => ({
      id: x.id || `q${n + 1}`, kind: (['short', 'long', 'choice', 'multi', 'scale', 'yesno', 'date'].includes(x.kind) ? x.kind : 'short'),
      label: x.label.trim().slice(0, 400), help: (x.help ?? '').trim().slice(0, 400),
      options: ['choice', 'multi'].includes(x.kind) ? (x.options ?? []).map((o) => o.trim()).filter(Boolean) : [], required: !!x.required,
    }));
  }

  private canReadSend(me: User, s: { familyId: string; sentBy: string }) {
    return me.role === 'advisor' && (this.db.families.some((f) => f.id === s.familyId && f.advisorId === me.id) || s.sentBy === me.id);
  }

  async staffForms(): Promise<FormDef[]> {
    this.requireRole('advisor');
    const { forms, sends } = this.formsDb();
    return forms.map((f) => ({ ...f, sent: sends.filter((s) => s.formId === f.id).length })).sort((a, b) => Number(a.archived) - Number(b.archived) || b.updatedAt.localeCompare(a.updatedAt));
  }

  async saveForm(fid: string | null, title: string, intro: string, questions: FormQuestion[]): Promise<string> {
    const me = this.requireRole('advisor');
    if (!title.trim()) throw new Error('Give the form a title.');
    const q = this.cleanQuestions(questions);
    if (!q.length) throw new Error('Add at least one question');
    if (q.some((x) => ['choice', 'multi'].includes(x.kind) && x.options.length < 2)) throw new Error('A choice question needs at least two options');
    const { forms } = this.formsDb();
    const f = fid ? forms.find((x) => x.id === fid) : undefined;
    if (fid && !f) throw new Error('No such form');
    if (f) Object.assign(f, { title: title.trim(), intro, questions: q, updatedAt: nowIso() });
    else forms.push({ id: id(), title: title.trim(), intro, questions: q, archived: false, createdByName: me.name, updatedAt: nowIso(), sent: 0 });
    this.persist();
    return f?.id ?? forms[forms.length - 1].id;
  }

  async archiveForm(fid: string, archived: boolean): Promise<void> {
    this.requireRole('advisor');
    const f = this.formsDb().forms.find((x) => x.id === fid);
    if (f) { f.archived = archived; this.persist(); }
  }

  async sendForm(formId: string, familyId: string, members: string[] | null, due: string | null, message: string, emailThem: boolean): Promise<string> {
    const me = this.requireRole('advisor');
    void emailThem;
    const fam = this.db.families.find((x) => x.id === familyId);
    if (!fam || (fam.advisorId !== me.id && !this.isOps(me))) throw new Error('Only the family\'s advisor or Operations can send it');
    const { forms, sends, answers } = this.formsDb();
    const f = forms.find((x) => x.id === formId && !x.archived);
    if (!f) throw new Error('No such form');
    if (due && due < new Date().toISOString().slice(0, 10)) throw new Error('The date it is due cannot be in the past');
    const to = this.db.users.filter((u) => u.familyId === familyId && u.role === 'family' && u.status === 'active' && (!members?.length || members.includes(u.id)));
    if (!to.length) throw new Error('Choose at least one member of the family');
    const sid = id();
    sends.unshift({ id: sid, formId, familyId, title: f.title, intro: f.intro, questions: f.questions, message: message.slice(0, 1000), due: due ?? undefined, sentBy: me.id, sentAt: nowIso(), closed: false });
    for (const u of to) {
      answers.push({ sendId: sid, userId: u.id, answers: {}, status: 'waiting' });
      this.notify(u.id, me.id, 'form', `${me.name} sent you a form: ${f.title}`, familyId, `/family/forms/${sid}`, '/advisor/forms');
    }
    this.persist();
    return sid;
  }

  async formSends(o: { familyId?: string; sendId?: string; withAnswers?: boolean } = {}): Promise<FormSend[]> {
    const me = this.requireRole('advisor');
    const { sends, answers } = this.formsDb();
    const shown = sends.filter((s) => this.canReadSend(me, s) && (!o.familyId || s.familyId === o.familyId) && (!o.sendId || s.id === o.sendId));
    if (o.withAnswers) for (const s of shown) if (answers.some((a) => a.sendId === s.id && a.status === 'submitted')) this.audit('viewed_answers', s.familyId, `Form: ${s.title}`, s.id);
    return shown.map((s) => {
      const { sentBy, ...rest } = s;
      return {
        ...rest, sentByName: this.db.users.find((u) => u.id === sentBy)?.name ?? '', familyName: this.db.families.find((f) => f.id === s.familyId)?.name ?? '',
        recipients: answers.filter((a) => a.sendId === s.id).map((a) => ({
          userId: a.userId, name: this.db.users.find((u) => u.id === a.userId)?.name ?? '', status: a.status, updatedAt: a.updatedAt, submittedAt: a.submittedAt,
          answers: o.withAnswers && a.status === 'submitted' ? a.answers : undefined,
        })).sort((a, b) => a.name.localeCompare(b.name)),
      };
    });
  }

  async closeFormSend(sid: string, closed: boolean): Promise<void> {
    const me = this.requireRole('advisor');
    const s = this.formsDb().sends.find((x) => x.id === sid);
    if (!s || !this.canReadSend(me, s)) throw new AccessDenied();
    s.closed = closed; this.persist();
  }

  async myForms(): Promise<MyForm[]> {
    const me = this.requireRole('family');
    const { sends, answers } = this.formsDb();
    return answers.filter((a) => a.userId === me.id).flatMap((a) => {
      const s = sends.find((x) => x.id === a.sendId && x.familyId === me.familyId);
      if (!s) return [];
      const { sentBy, formId: _f, familyId: _fam, ...rest } = s;
      return [{ ...rest, sentByName: this.db.users.find((u) => u.id === sentBy)?.name ?? '', status: a.status, answers: a.answers, updatedAt: a.updatedAt, submittedAt: a.submittedAt }];
    }).sort((x, y) => Number(x.status === 'submitted') - Number(y.status === 'submitted') || y.sentAt.localeCompare(x.sentAt));
  }

  private feedbackDb() {
    if (!this.db.feedback) {
      // Demo feedback, so the team's Feedback page has something to show.
      const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
      const by = (email: string) => this.db.users.find((u) => u.email === email);
      const rows: NonNullable<DB['feedback']> = [];
      const add = (email: string, kind: FeedbackKind, target: string, targetTitle: string, rating: number, comment: string, ago: number, status: FeedbackStatus = 'new', note = '') => {
        const u = by(email); if (!u) return;
        rows.push({ id: id(), userId: u.id, familyId: u.role === 'family' ? u.familyId : undefined, kind, target, targetTitle, rating, comment, createdAt: day(ago), updatedAt: day(ago), status, note });
      };
      const course = this.db.courses[0];
      const snap = this.db.docs.find((d) => d.kind === 'snapshot' && d.status === 'published');
      add('margaret@avery.family', 'stage', 'snapshot', 'Snapshot', 5, 'The Snapshot conversation was the first time we had all sat down together in years. Thank you.', 40, 'closed', 'Shared with Bob.');
      if (snap) add('margaret@avery.family', 'document', snap.id, snap.title, 4, 'Clear and kind. The section on the business could be shorter.', 33, 'in_hand', 'Bob to trim the business section in future reports.');
      if (course) add('margaret@avery.family', 'course', course.id, course.title, 5, '', 20);
      add('margaret@avery.family', 'portal', '', 'The portal', 4, 'Easy to find things. I would like to see the calendar on my phone more easily.', 9);
      const said: [number, string][] = [[3, 'Good, but the second lesson felt rushed.'], [4, 'Useful. More time for questions at the end would help.'], [2, 'Too much reading between sessions for our children.']];
      this.db.users.filter((x) => x.role === 'family' && x.email !== 'margaret@avery.family').slice(0, 3).forEach((u, i) => {
        if (course) rows.push({ id: id(), userId: u.id, familyId: u.familyId, kind: 'course', target: course.id, targetTitle: course.title, rating: said[i][0], comment: said[i][1], createdAt: day(4 + i * 5), updatedAt: day(4 + i * 5), status: 'new', note: '' });
        rows.push({ id: id(), userId: u.id, familyId: u.familyId, kind: 'portal', target: '', targetTitle: 'The portal', rating: 5 - (i % 2), comment: '', createdAt: day(14 + i * 9), updatedAt: day(14 + i * 9), status: 'closed', note: '' });
      });
      this.db.feedback = rows;
    }
    return this.db.feedback;
  }

  async giveRating(kind: FeedbackKind, target: string, rating: number, comment: string): Promise<void> {
    const u = this.me();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error('Choose from one to five stars');
    let title = 'The portal';
    if (kind === 'portal') target = '';
    else if (u.role !== 'family' || !u.familyId) throw new AccessDenied('Only family members rate courses, documents and stages');
    else if (kind === 'course') { const c = this.db.courses.find((x) => x.id === target); if (!c) throw new Error('No such course'); title = c.title; }
    else if (kind === 'document') { const d = this.db.docs.find((x) => x.id === target && x.familyId === u.familyId && x.status === 'published' && x.audience === 'family'); if (!d) throw new Error('No such document'); title = d.title; }
    else if (kind === 'stage') { if (!STAGE_ORDER.includes(target as never)) throw new Error('No such stage'); title = target[0].toUpperCase() + target.slice(1); }
    const all = this.feedbackDb();
    const text = comment.trim().slice(0, 2000);
    const was = all.find((f) => f.userId === u.id && f.kind === kind && f.target === target);
    if (was) {
      const changed = was.rating !== rating || was.comment !== text;
      Object.assign(was, { rating, comment: text, targetTitle: title, updatedAt: nowIso(), status: changed ? 'new' : was.status });
      if (!changed) { this.persist(); return; }
    } else {
      all.push({ id: id(), userId: u.id, familyId: u.role === 'family' ? u.familyId : undefined, kind, target, targetTitle: title, rating, comment: text, createdAt: nowIso(), updatedAt: nowIso(), status: 'new', note: '' });
    }
    for (const o of this.db.users.filter((x) => this.isOps(x))) this.notify(o.id, u.id, 'feedback', 'New feedback to read', u.familyId, '/family', '/advisor/feedback');
    this.persist();
  }

  async myRatings(): Promise<MyFeedback[]> {
    const u = this.me();
    return this.feedbackDb().filter((f) => f.userId === u.id).map(({ userId: _u, familyId: _f, status: _s, note: _n, handledBy: _h, handledAt: _a, ...r }) => r)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async teamRatings(): Promise<TeamFeedback[]> {
    const u = this.requireRole('advisor');
    const ops = this.isOps(u);
    return this.feedbackDb().filter((f) => ops || (f.familyId && this.getFamily(f.familyId).advisorId === u.id)).map((f) => {
      const who = this.db.users.find((x) => x.id === f.userId);
      const { handledBy, ...rest } = f;
      return { ...rest, name: who?.name ?? 'Someone', role: who?.role ?? 'family', familyName: f.familyId ? this.getFamily(f.familyId).name : undefined,
        handledByName: handledBy ? this.db.users.find((x) => x.id === handledBy)?.name : undefined };
    }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async handleFeedback(fid: string, status: FeedbackStatus, note: string): Promise<void> {
    const u = this.requireRole('advisor');
    const f = this.feedbackDb().find((x) => x.id === fid);
    if (!f || !(this.isOps(u) || (f.familyId && this.getFamily(f.familyId).advisorId === u.id))) throw new AccessDenied();
    Object.assign(f, { status, note: note.slice(0, 2000), handledBy: u.id, handledAt: nowIso() });
    this.persist();
  }

  // ---------- Expenses (0056)
  private expensesDb(): Expense[] {
    if (!this.db.expenses) {
      // Demo claims, so each desk and Operations' review have something to show.
      const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
      const ymd = (n: number) => day(n).slice(0, 10);
      const by = (email: string) => this.db.users.find((u) => u.email === email);
      const avery = this.db.families.find((f) => f.name.includes('Avery'));
      const rows: Expense[] = [];
      const add = (email: string, n: number, x: Partial<Expense>) => {
        const u = by(email); if (!u) return;
        const sub = x.status && x.status !== 'draft';
        rows.push({ id: id(), userId: u.id, claimantName: u.name, spentOn: ymd(n), category: 'travel', description: '', merchant: '', amount: 0, currency: 'USD',
          noReceiptReason: '', status: 'draft', reviewNote: '', paidRef: '', createdAt: day(n), updatedAt: day(n), submittedAt: sub ? day(n - 1) : undefined,
          receipt: { name: 'receipt.pdf', type: 'application/pdf', size: 84_000, data: '' }, ...x });
      };
      const akash = by('akash@entruvant.com');
      add('bob@entruvant.com', 12, { category: 'travel', description: 'Train to Edinburgh for the Snapshot session', merchant: 'LNER', amount: 186.4, familyId: avery?.id, familyName: avery?.name, status: 'submitted' });
      add('bob@entruvant.com', 12, { category: 'accommodation', description: 'Hotel, one night', merchant: 'The Balmoral', amount: 245, familyId: avery?.id, familyName: avery?.name, status: 'submitted' });
      add('heath@entruvant.com', 9, { category: 'hospitality', description: 'Lunch with a prospective family', merchant: 'The Wolseley', amount: 132.5, status: 'submitted', receipt: null, noReceiptReason: 'Card receipt lost; bank statement line available' });
      add('lawrence@entruvant.com', 21, { category: 'training', description: 'Philanthropy conference ticket', merchant: 'Philanthropy Impact', amount: 395, status: 'approved', reviewedByName: akash?.name, reviewedAt: day(15) });
      add('bob@entruvant.com', 40, { category: 'mileage', description: 'Drive to a family gathering, 84 miles', amount: 37.8, status: 'paid', reviewedByName: akash?.name, reviewedAt: day(35), paidByName: akash?.name, paidAt: day(30), paidRef: 'BACS Nov run' });
      add('heath@entruvant.com', 33, { category: 'software', description: 'LinkedIn Sales Navigator, one month', merchant: 'LinkedIn', amount: 79.99, status: 'returned', reviewedByName: akash?.name, reviewedAt: day(28), reviewNote: 'Firm subscription: please put it on the company card instead.' });
      add('heath@entruvant.com', 2, { category: 'meals', description: 'Coffee with an introducer', merchant: 'Gail\u2019s', amount: 8.6, status: 'draft', receipt: null });
      add('akash@entruvant.com', 6, { category: 'office', description: 'Printer ink and paper', merchant: 'Ryman', amount: 64.2, status: 'submitted' });
      this.db.expenses = rows;
    }
    return this.db.expenses;
  }

  private readyExpense(e: Expense): Expense {
    const fam = e.familyId ? this.db.families.find((f) => f.id === e.familyId) : undefined;
    return { ...e, familyName: fam?.name };
  }

  async myExpenses(): Promise<Expense[]> {
    const u = this.requireRole('advisor');
    return this.expensesDb().filter((e) => e.userId === u.id).map((e) => this.readyExpense(e))
      .sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt));
  }

  async saveExpense(eid: string | null, d: ExpenseDraft): Promise<string> {
    const u = this.requireRole('advisor');
    const all = this.expensesDb();
    const was = eid ? all.find((e) => e.id === eid) : undefined;
    if (eid && (!was || was.userId !== u.id)) throw new AccessDenied();
    if (was && !['draft', 'returned'].includes(was.status)) throw new Error('This claim has been submitted. Withdraw it first to change it.');
    if (d.familyId && !(this.isOps(u) || this.getFamily(d.familyId).advisorId === u.id)) throw new AccessDenied('Not a family you look after.');
    const today = new Date().toISOString().slice(0, 10);
    if (!d.spentOn || d.spentOn > today) throw new Error('Give the date you spent it, not a date in the future.');
    if (!(d.amount > 0) || d.amount > 100000) throw new Error('Give the amount spent.');
    if (!d.description.trim()) throw new Error('Say what it was for.');
    if (d.receipt && d.receipt.size > MAX_FILE_BYTES) throw new Error('Files over 2 MB cannot be uploaded in the preview.');
    const clean = { spentOn: d.spentOn, category: d.category, description: d.description.trim().slice(0, 300), merchant: d.merchant.trim().slice(0, 120),
      amount: Math.round(d.amount * 100) / 100, currency: (d.currency || 'USD').toUpperCase(), familyId: d.familyId || undefined,
      receipt: d.receipt ?? null, noReceiptReason: d.noReceiptReason.trim().slice(0, 300), updatedAt: nowIso() };
    if (was) { Object.assign(was, clean); this.persist(); return was.id; }
    const e: Expense = { id: id(), userId: u.id, claimantName: u.name, status: 'draft', reviewNote: '', paidRef: '', createdAt: nowIso(), ...clean };
    all.push(e); this.persist(); return e.id;
  }

  async deleteExpense(eid: string): Promise<void> {
    const u = this.requireRole('advisor');
    const all = this.expensesDb();
    const i = all.findIndex((e) => e.id === eid && e.userId === u.id && ['draft', 'returned'].includes(e.status));
    if (i < 0) throw new Error('Only a claim you have not submitted can be deleted.');
    all.splice(i, 1); this.persist();
  }

  async submitExpenses(ids: string[]): Promise<number> {
    const u = this.requireRole('advisor');
    const xs = this.expensesDb().filter((e) => ids.includes(e.id));
    if (xs.some((e) => e.userId !== u.id || !['draft', 'returned'].includes(e.status))) throw new Error('Only your own claims that are not yet submitted can be submitted.');
    if (xs.some((e) => !e.receipt && !e.noReceiptReason)) throw new Error('Attach a receipt to each claim, or say why there is none.');
    const lim = this.fin().settings.expenseReceiptOver;
    if (lim !== undefined && lim !== null && xs.some((e) => !e.receipt && e.category !== 'mileage' && e.amount > lim)) throw new Error(`A claim over ${lim.toFixed(2)} needs a receipt.`);
    for (const e of xs) Object.assign(e, { status: 'submitted', submittedAt: nowIso(), reviewNote: '', reviewedByName: undefined, reviewedAt: undefined, updatedAt: nowIso() });
    const deputies = this.isOps(u) ? (this.db.expenseDeputies ?? []) : [];
    if (xs.length) for (const o of this.db.users.filter((x) => (this.isOps(x) || deputies.includes(x.id)) && x.status === 'active' && x.id !== u.id)) this.notify(o.id, u.id, 'expense', 'Expenses to review', undefined, '/family', '/advisor/expenses?tab=review');
    this.persist(); return xs.length;
  }

  async withdrawExpense(eid: string): Promise<void> {
    const u = this.requireRole('advisor');
    const e = this.expensesDb().find((x) => x.id === eid && x.userId === u.id && x.status === 'submitted');
    if (!e) throw new Error('Only a claim waiting for review can be withdrawn.');
    Object.assign(e, { status: 'draft', submittedAt: undefined, updatedAt: nowIso() }); this.persist();
  }

  /** Never your own. Ops: anyone else's. The deputy (0057): an Ops lead's only. */
  private canDecide(u: User, e: Expense) {
    if (e.userId === u.id) return false;
    if (this.isOps(u)) return true;
    const owner = this.db.users.find((x) => x.id === e.userId);
    return (this.db.expenseDeputies ?? []).includes(u.id) && u.status === 'active' && owner?.teamRole === 'ops';
  }

  async teamExpenses(): Promise<Expense[]> {
    const u = this.requireRole('advisor');
    return this.expensesDb().filter((e) => e.status !== 'draft' && (this.isOps(u) || this.canDecide(u, e)))
      .map((e) => ({ ...this.readyExpense(e), mine: e.userId === u.id, canDecide: this.canDecide(u, e) }))
      .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
  }

  async reviewExpense(eid: string, decision: 'approve' | 'return', note: string): Promise<void> {
    const u = this.requireRole('advisor');
    const e = this.expensesDb().find((x) => x.id === eid);
    if (!e || !(this.isOps(u) || this.canDecide(u, e))) throw new AccessDenied('Only Operations reviews expenses.');
    if (e.status !== 'submitted') throw new Error('This claim is not waiting for review.');
    if (e.userId === u.id) throw new AccessDenied('Someone else has to review your own claims.');
    if (decision === 'return' && !note.trim()) throw new Error('Say why it is being sent back.');
    const lim = this.fin().settings.expenseNoteOver;
    if (decision === 'approve' && lim !== undefined && lim !== null && e.amount > lim && !note.trim()) throw new Error(`A claim over ${lim.toFixed(2)} needs a note saying why it is approved.`);
    Object.assign(e, { status: decision === 'approve' ? 'approved' : 'returned', reviewedByName: u.name, reviewedAt: nowIso(), reviewNote: note.trim().slice(0, 1000), updatedAt: nowIso() });
    if (e.userId) this.notify(e.userId, u.id, 'expense', decision === 'approve' ? 'An expense claim of yours was approved' : 'An expense claim of yours was sent back', undefined, '/family', '/advisor/expenses');
    this.persist();
  }

  async payExpenses(ids: string[], ref: string): Promise<number> {
    const u = this.requireRole('advisor');
    const xs = this.expensesDb().filter((e) => ids.includes(e.id));
    if (!this.isOps(u) && !(this.db.expenseDeputies ?? []).includes(u.id)) throw new AccessDenied('Only Operations marks expenses paid.');
    if (xs.some((e) => e.status !== 'approved' || !this.canDecide(u, e))) throw new Error('Only approved claims made by someone else can be marked paid.');
    for (const e of xs) Object.assign(e, { status: 'paid', paidByName: u.name, paidAt: nowIso(), paidRef: ref.trim().slice(0, 80), updatedAt: nowIso() });
    for (const who of new Set(xs.map((e) => e.userId).filter(Boolean) as string[])) this.notify(who, u.id, 'expense', 'Expenses of yours have been paid', undefined, '/family', '/advisor/expenses');
    this.persist(); return xs.length;
  }

  // ---------- Finance (mirrors 0058). Money: Operations. Sales: rate card and quotes. A family: only a proposal sent to them by name.
  private fin() {
    if (!this.db.finance) {
      const lines = this.hrs().lines;
      const lineRates: Record<string, LineRate & { currency: string }> = {};
      // Demo prices only: the Avery family's accepted proposal, priced per line.
      for (const l of lines.filter((x) => x.familyId === 'f-avery')) {
        lineRates[l.id] = ['snapshot', 'discovery'].includes(l.stage) ? { billing: 'fixed', rate: 0, fixedAmount: Math.round(l.allocated * 400), currency: 'USD' }
          : l.stage === 'cornerstone' || l.stage === 'mantle' ? { billing: 'tm', rate: 350, fixedAmount: 0, currency: 'USD' } : { billing: 'tm', rate: 300, fixedAmount: 0, currency: 'USD' };
      }
      const budgets: NonNullable<DB['finance']>['budgets'] = [];
      for (const st of [...new Set(lines.filter((x) => x.familyId === 'f-avery').map((l) => l.stage))]) {
        const ls = lines.filter((x) => x.familyId === 'f-avery' && x.stage === st);
        budgets.push({ familyId: 'f-avery', stage: st, hours: ls.reduce((n, l) => n + l.allocated, 0), currency: 'USD', warnPct: 80, cap: false, quoteId: 'q-avery',
          amount: ls.reduce((n, l) => n + (lineRates[l.id].billing === 'fixed' ? lineRates[l.id].fixedAmount : l.allocated * lineRates[l.id].rate), 0) });
      }
      const ago = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
      const ql = (stage: QuoteLine['stage'], item: string, billing: Billing, hours: number, rate: number, fixedAmount: number, discountPct = 0): QuoteLine =>
        ({ id: id(), stage, item, billing, hours, rate, fixedAmount, discountPct, perYear: false, note: '' });
      this.db.finance = {
        settings: { currency: 'USD', defaultRate: 300, overheadMonth: 6000, vatRate: 20, paymentDays: 30, discountNeedsOpsOver: 10, invoiceApprovedTimeOnly: false, budgetWarnPct: 80 },
        rates: [
          { id: id(), name: 'Legacy Snapshot', stage: 'snapshot', unit: 'fixed', hours: 7, price: 2800, note: 'Conversation, reading, writing and presenting', active: true, position: 1 },
          { id: id(), name: 'Family Discovery', stage: 'discovery', unit: 'fixed', hours: 16, price: 6400, note: 'For the parents', active: true, position: 2 },
          { id: id(), name: 'Business Discovery', stage: 'discovery', unit: 'fixed', hours: 8, price: 3200, note: '', active: true, position: 3 },
          { id: id(), name: 'Giving Discovery', stage: 'discovery', unit: 'fixed', hours: 8, price: 3200, note: '', active: true, position: 4 },
          { id: id(), name: 'Cornerstone', stage: 'cornerstone', unit: 'hour', price: 350, note: 'Plus travel', active: true, position: 5 },
          { id: id(), name: 'The Academy', stage: 'academy', unit: 'month', price: 1500, note: 'Quarterly check-ins and coordinating specialists', active: true, position: 6 },
          { id: id(), name: 'Delivery adviser', unit: 'hour', role: 'delivery', price: 300, note: 'For work not on the standard journey', active: true, position: 7 },
          { id: id(), name: 'Giving adviser', unit: 'hour', role: 'giving', price: 300, note: '', active: true, position: 8 },
        ],
        quotes: [
          { id: 'q-avery', familyId: 'f-avery', prospect: '', title: 'Your Entruvant Journey: Snapshot and Discovery', intro: 'Thank you for the time you have given us. This sets out the first two stages of the Journey and what each involves.',
            terms: 'Fees for each stage are invoiced when the stage begins. Travel is charged at cost.', currency: 'USD', discountPct: 0, status: 'accepted', version: 1,
            lines: [ql('snapshot', 'Legacy Snapshot', 'fixed', 7, 0, 2800), ql('discovery', 'Family Discovery', 'fixed', 16, 0, 6400)],
            toUsers: ['u-margaret'], createdAt: ago(80), updatedAt: ago(72), sentAt: ago(78), sentBy: 'u-heath', createdBy: 'u-heath', decidedName: 'Margaret Avery', decidedAt: ago(72), declineReason: '' },
          { id: 'q-okafor', familyId: 'f-okafor', prospect: '', title: 'Your Entruvant Journey', intro: 'As we discussed, this is the Journey from the Legacy Snapshot to Cornerstone.',
            terms: 'Fees for each stage are invoiced when the stage begins. Travel is charged at cost.', currency: 'USD', discountPct: 5, status: 'sent', version: 1,
            lines: [ql('snapshot', 'Legacy Snapshot', 'fixed', 7, 0, 2800), ql('discovery', 'Family Discovery', 'fixed', 16, 0, 6400), ql('cornerstone', 'Cornerstone', 'tm', 12, 350, 0)],
            toUsers: ['u-peter'], createdAt: ago(9), updatedAt: ago(6), sentAt: ago(6), sentBy: 'u-heath', createdBy: 'u-heath', declineReason: '' },
          { id: 'q-lindqvist', prospect: 'The Lindqvist family', dealRef: 'The Lindqvist family', title: 'Your Entruvant Journey', intro: '', terms: '', currency: 'USD', discountPct: 15, status: 'draft', version: 1,
            lines: [ql('snapshot', 'Legacy Snapshot', 'fixed', 7, 0, 2800), ql('discovery', 'Family Discovery', 'fixed', 16, 0, 6400), ql('discovery', 'Business Discovery', 'fixed', 8, 0, 3200)],
            toUsers: [], createdAt: ago(2), updatedAt: ago(1), createdBy: 'u-heath', declineReason: '' },
        ],
        lineRates, budgets,
        costs: [{ userId: 'u-bob', from: '2026-01-01', costHour: 95, overtimeHour: 120 }, { userId: 'u-heath', from: '2026-01-01', costHour: 85 },
          { userId: 'u-lawrence', from: '2026-01-01', costHour: 80 }, { userId: 'u-akash', from: '2026-01-01', costHour: 90 }],
        overheads: [], extras: [],
      };
      this.persist();
    }
    return this.db.finance;
  }
  private canQuote(u: User) { return u.role === 'advisor' && u.status === 'active' && (u.teamRole === 'ops' || u.teamRole === 'sales'); }
  private finOps(msg: string) { const u = this.me(); if (!this.isOps(u)) throw new AccessDenied(msg); return u; }

  async rateCard(): Promise<Rate[]> {
    const u = this.me();
    return this.canQuote(u) ? [...this.fin().rates].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)) : [];
  }
  async saveRate(rid: string | null, d: RateDraft): Promise<string> {
    this.finOps('Only Operations keeps the rate card.');
    if (d.name.trim().length < 2) throw new Error('Give the service a name.');
    if (!(d.price >= 0)) throw new Error('Give a price.');
    const f = this.fin();
    const clean = { ...d, name: d.name.trim().slice(0, 120), note: d.note.slice(0, 300) };
    if (rid) { const r = f.rates.find((x) => x.id === rid); if (!r) throw new Error('No such rate.'); Object.assign(r, clean); this.persist(); return rid; }
    const nid = id(); f.rates.push({ id: nid, ...clean }); this.persist(); return nid;
  }
  async deleteRate(rid: string): Promise<void> { this.finOps('Only Operations keeps the rate card.'); const f = this.fin(); f.rates = f.rates.filter((r) => r.id !== rid); this.persist(); }

  async financeSettings(): Promise<Partial<FinanceSettings> | null> {
    const u = this.me();
    const s = this.fin().settings;
    if (this.isOps(u)) return { ...s };
    if (this.canQuote(u)) return { currency: s.currency, discountNeedsOpsOver: s.discountNeedsOpsOver };
    return null;
  }
  async saveFinanceSettings(p: Partial<FinanceSettings>): Promise<void> {
    this.finOps('Only Operations sets finance policies.');
    Object.assign(this.fin().settings, Object.fromEntries(Object.entries(p).filter(([k, v]) => v !== undefined || k.startsWith('expense'))));
    this.persist();
  }

  private readyQuote(q: NonNullable<DB['finance']>['quotes'][number], staff: boolean): Quote {
    const name = (uid?: string) => (uid ? this.db.users.find((x) => x.id === uid)?.name : undefined);
    const lines = q.lines.map((l) => ({ ...l, total: lineTotal(l) }));
    const out: Quote = { ...q, lines, familyName: this.db.families.find((f) => f.id === q.familyId)?.name, total: quoteTotal(q.lines, q.discountPct),
      sentByName: name(q.sentBy), toNames: q.toUsers.map((x) => name(x) ?? '').filter(Boolean).sort(), discountOkByName: name(q.discountOkBy),
      createdByName: name(q.createdBy), maxDiscount: maxDiscount(q.lines, q.discountPct) };
    if (staff) return out;
    const { dealRef, parentId, toUsers, toNames, discountOkByName, createdByName, createdAt, updatedAt, maxDiscount: _m, ...family } = out;
    void dealRef; void parentId; void toUsers; void toNames; void discountOkByName; void createdByName; void createdAt; void updatedAt; void _m;
    return family as Quote;
  }
  async quotes(): Promise<Quote[]> {
    const u = this.me();
    if (!this.canQuote(u)) return [];
    return this.fin().quotes.map((q) => this.readyQuote(q, true)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  private cleanLines(ls: QuoteLine[]): QuoteLine[] {
    return ls.map((l) => {
      if ((l.item ?? '').trim().length < 2) throw new Error('Each line needs a name.');
      const n = (v: number, max: number) => { if (!(v >= 0) || v > max) throw new Error('Check the figures on each line.'); return round2(v); };
      return { id: id(), stage: l.stage, item: l.item.trim().slice(0, 120), billing: l.billing, role: l.role || undefined, hours: n(l.hours, 2000), rate: n(l.rate, 1e7),
        fixedAmount: n(l.fixedAmount, 1e7), discountPct: n(l.discountPct, 100), perYear: !!l.perYear, note: (l.note ?? '').slice(0, 300) };
    });
  }
  async saveQuote(qid: string | null, d: QuoteDraft): Promise<string> {
    const u = this.me();
    if (!this.canQuote(u)) throw new AccessDenied('Quotes are made by Sales and Operations.');
    const f = this.fin();
    if (d.title.trim().length < 2) throw new Error('Give the proposal a title.');
    if (!d.familyId && !d.prospect.trim()) throw new Error('Choose a family, or name the prospect.');
    if (!(d.discountPct >= 0 && d.discountPct <= 100)) throw new Error('A discount is between 0 and 100 per cent.');
    const clean = { familyId: d.familyId || undefined, prospect: d.prospect.trim().slice(0, 120), dealRef: d.dealRef?.trim() || undefined, title: d.title.trim().slice(0, 160),
      intro: d.intro.slice(0, 4000), terms: d.terms.slice(0, 4000), currency: (d.currency || f.settings.currency).toUpperCase(), discountPct: round2(d.discountPct),
      validUntil: d.validUntil || undefined, lines: this.cleanLines(d.lines), updatedAt: nowIso() };
    if (qid) {
      const q = f.quotes.find((x) => x.id === qid);
      if (!q) throw new Error('No such quote.');
      if (q.status !== 'draft') throw new Error('Only a draft can be changed. Duplicate it to make a new version.');
      Object.assign(q, clean, { discountOkBy: undefined }); this.persist(); return qid;
    }
    const nid = id();
    f.quotes.push({ id: nid, ...clean, status: 'draft', version: 1, toUsers: [], createdAt: nowIso(), createdBy: u.id, declineReason: '' });
    this.persist(); return nid;
  }
  async duplicateQuote(qid: string): Promise<string> {
    const u = this.me();
    if (!this.canQuote(u)) throw new AccessDenied('Quotes are made by Sales and Operations.');
    const f = this.fin();
    const q = f.quotes.find((x) => x.id === qid);
    if (!q) throw new Error('No such quote.');
    const root = q.parentId ?? q.id;
    const version = Math.max(...f.quotes.filter((x) => x.id === root || x.parentId === root).map((x) => x.version)) + 1;
    const nid = id();
    f.quotes.push({ ...q, id: nid, parentId: q.id, version, status: 'draft', lines: q.lines.map((l) => ({ ...l, id: id() })), toUsers: [], createdAt: nowIso(), updatedAt: nowIso(),
      createdBy: u.id, sentAt: undefined, sentBy: undefined, decidedName: undefined, decidedAt: undefined, declineReason: '', discountOkBy: undefined });
    this.persist(); return nid;
  }
  async deleteQuote(qid: string): Promise<void> {
    if (!this.canQuote(this.me())) throw new AccessDenied('Quotes are made by Sales and Operations.');
    const f = this.fin();
    if (!f.quotes.some((q) => q.id === qid && q.status === 'draft')) throw new Error('Only a draft can be deleted. Withdraw a sent proposal instead.');
    f.quotes = f.quotes.filter((q) => q.id !== qid); this.persist();
  }
  async approveQuoteDiscount(qid: string): Promise<void> {
    const u = this.finOps('Only Operations agrees a discount above the policy.');
    const q = this.fin().quotes.find((x) => x.id === qid && x.status === 'draft');
    if (!q) throw new Error('Only a draft can be agreed.');
    q.discountOkBy = u.id; q.updatedAt = nowIso();
    if (q.createdBy && q.createdBy !== u.id) this.notify(q.createdBy, u.id, 'finance', 'A discount on a quote was agreed', undefined, '/family', '/advisor/quotes');
    this.persist();
  }
  async sendQuote(qid: string, members: string[]): Promise<void> {
    const u = this.me();
    if (!this.canQuote(u)) throw new AccessDenied('Quotes are made by Sales and Operations.');
    const f = this.fin();
    const q = f.quotes.find((x) => x.id === qid);
    if (!q || q.status !== 'draft') throw new Error('Only a draft can be sent.');
    if (!q.familyId) throw new Error('Choose the family first. A prospect needs a portal account before a proposal can be sent.');
    if (!q.lines.length) throw new Error('Add at least one line.');
    if (!members.length) throw new Error('Choose who in the family receives it.');
    if (members.some((m) => !this.db.users.some((x) => x.id === m && x.familyId === q.familyId && x.role === 'family' && x.status === 'active'))) throw new Error('Send only to members of this family who have signed in.');
    if (maxDiscount(q.lines, q.discountPct) > f.settings.discountNeedsOpsOver && !this.isOps(u) && !q.discountOkBy) throw new Error(`A discount above ${f.settings.discountNeedsOpsOver} per cent needs Operations to agree it first.`);
    for (const o of f.quotes) if (o.familyId === q.familyId && o.status === 'sent' && o.id !== qid) o.status = 'withdrawn';
    Object.assign(q, { status: 'sent', toUsers: members, sentBy: u.id, sentAt: nowIso(), updatedAt: nowIso() });
    for (const m of members) this.notify(m, u.id, 'finance', 'Your advisor shared a proposal with you', q.familyId, '/family/proposal', '/advisor/quotes');
    this.persist();
  }
  async withdrawQuote(qid: string): Promise<void> {
    if (!this.canQuote(this.me())) throw new AccessDenied('Quotes are made by Sales and Operations.');
    const q = this.fin().quotes.find((x) => x.id === qid && x.status === 'sent');
    if (!q) throw new Error('Only a proposal waiting for an answer can be withdrawn.');
    q.status = 'withdrawn'; q.updatedAt = nowIso(); this.persist();
  }
  async myProposals(): Promise<Proposal[]> {
    const u = this.me();
    if (u.role !== 'family' || u.status !== 'active') return [];
    return this.fin().quotes.filter((q) => q.familyId === u.familyId && q.toUsers.includes(u.id) && ['sent', 'accepted', 'declined'].includes(q.status))
      .map((q) => this.readyQuote(q, false)).sort((a, b) => (b.sentAt ?? '').localeCompare(a.sentAt ?? ''));
  }
  async decideProposal(qid: string, accept: boolean, reason: string): Promise<void> {
    const u = this.requireRole('family');
    const f = this.fin();
    const q = f.quotes.find((x) => x.id === qid);
    if (!q || q.familyId !== u.familyId || !q.toUsers.includes(u.id)) throw new AccessDenied();
    if (q.status !== 'sent') throw new Error('This proposal is not waiting for an answer.');
    if (q.validUntil && q.validUntil < dayOf(new Date())) throw new Error('This proposal has expired. Ask your advisor for a new one.');
    Object.assign(q, { status: accept ? 'accepted' : 'declined', decidedName: u.name, decidedAt: nowIso(), declineReason: accept ? '' : reason.trim().slice(0, 1000), updatedAt: nowIso() });
    if (accept) {
      const { lines } = this.hrs();
      const k = (1 - q.discountPct / 100);
      for (const l of q.lines) {
        const lid = id();
        lines.push({ id: lid, familyId: q.familyId!, stage: l.stage, item: l.item, allocated: l.hours, perYear: l.perYear, note: l.note, position: 100 + lines.length });
        f.lineRates[lid] = { billing: l.billing, rate: round2(l.rate * (1 - l.discountPct / 100) * k), fixedAmount: round2(l.fixedAmount * (1 - l.discountPct / 100) * k), currency: q.currency };
      }
      for (const st of [...new Set(q.lines.filter((l) => l.billing !== 'nonbillable').map((l) => l.stage))]) {
        const ls = q.lines.filter((l) => l.stage === st && l.billing !== 'nonbillable');
        const add = { hours: ls.reduce((n, l) => n + l.hours, 0), amount: round2(ls.reduce((n, l) => n + lineTotal(l), 0) * k) };
        const b = f.budgets.find((x) => x.familyId === q.familyId && x.stage === st);
        if (b) Object.assign(b, { hours: b.hours + add.hours, amount: round2(b.amount + add.amount), quoteId: q.id, warnedAt: undefined });
        else f.budgets.push({ familyId: q.familyId!, stage: st, ...add, currency: q.currency, warnPct: f.settings.budgetWarnPct, cap: false, quoteId: q.id });
      }
    }
    for (const x of this.db.users.filter((x) => x.role === 'advisor' && x.status === 'active' && (x.teamRole === 'ops' || x.id === q.sentBy || x.id === q.createdBy)))
      this.notify(x.id, u.id, 'finance', accept ? 'A proposal was accepted' : 'A proposal was declined', undefined, '/family', '/advisor/quotes');
    this.persist();
  }

  private budgetUsed(fid: string, stage: string) {
    const { lines, entries } = this.hrs();
    return entries.filter((t) => t.familyId === fid && t.billable && lines.find((l) => l.id === t.lineId)?.stage === stage).reduce((n, t) => n + t.hours, 0);
  }
  /** Mirrors time_budget_guard: refuse billable time past a capped budget (Operations may still log), and warn Operations once. */
  private budgetGuard(u: User, fid: string | undefined, lineId: string | undefined, billable: boolean, hours: number, skip?: { hours: number; lineId?: string; billable: boolean }) {
    if (!fid || !lineId || !billable) return;
    const f = this.fin();
    const st = this.hrs().lines.find((l) => l.id === lineId)?.stage;
    const b = f.budgets.find((x) => x.familyId === fid && x.stage === st);
    if (!b || !st || b.hours === 0) return;
    const used = this.budgetUsed(fid, st) - (skip && skip.billable && skip.lineId === lineId ? skip.hours : 0) + hours;
    if (b.cap && used > b.hours && !this.isOps(u)) throw new Error('The budget for this stage is used up. Ask Operations to raise it, or log the time as not billable.');
    if (!b.warnedAt && used >= (b.hours * b.warnPct) / 100) {
      b.warnedAt = nowIso();
      for (const o of this.db.users.filter((x) => this.isOps(x))) this.notify(o.id, u.id, 'finance', 'A family budget is nearly used', undefined, '/family', '/advisor/finance?tab=budgets');
    }
  }
  async budgets(): Promise<FamilyBudget[]> {
    if (!this.isOps(this.me())) return [];
    const f = this.fin();
    return f.budgets.map((b) => ({ ...b, familyName: this.db.families.find((x) => x.id === b.familyId)?.name ?? '', used: this.budgetUsed(b.familyId, b.stage),
      quoteTitle: f.quotes.find((q) => q.id === b.quoteId)?.title })).sort((a, b) => a.familyName.localeCompare(b.familyName) || STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage));
  }
  async saveBudget(fid: string, stage: FamilyBudget['stage'], d: BudgetDraft): Promise<void> {
    this.finOps('Only Operations sets budgets.');
    if (!(d.hours >= 0) || !(d.amount >= 0)) throw new Error('Hours and amount cannot be negative.');
    const f = this.fin();
    const b = f.budgets.find((x) => x.familyId === fid && x.stage === stage);
    const v = { hours: d.hours, amount: d.amount, currency: d.currency || f.settings.currency, warnPct: d.warnPct, cap: d.cap, warnedAt: undefined };
    if (b) Object.assign(b, v); else f.budgets.push({ familyId: fid, stage, ...v });
    this.persist();
  }
  async deleteBudget(fid: string, stage: FamilyBudget['stage']): Promise<void> {
    this.finOps('Only Operations sets budgets.');
    const f = this.fin(); f.budgets = f.budgets.filter((b) => !(b.familyId === fid && b.stage === stage)); this.persist();
  }
  async saveLineRate(lineId: string, d: LineRate): Promise<void> {
    this.finOps('Only Operations sets rates.');
    if (!this.hrs().lines.some((l) => l.id === lineId)) throw new Error('No such line.');
    this.fin().lineRates[lineId] = { billing: d.billing, rate: d.rate, fixedAmount: d.fixedAmount, currency: d.currency || this.fin().settings.currency };
    this.persist();
  }
  async saveStaffCost(userId: string, d: { from: string; costHour: number; overtimeHour?: number }): Promise<void> {
    this.finOps('Only Operations sets cost rates.');
    if (!this.db.users.some((x) => x.id === userId && x.role === 'advisor')) throw new Error('Only for the Entruvant team.');
    if (!(d.costHour >= 0)) throw new Error('Give the cost an hour.');
    const f = this.fin();
    const from = d.from || dayOf(new Date()).slice(0, 8) + '01';
    f.costs = f.costs.filter((c) => !(c.userId === userId && c.from === from));
    f.costs.push({ userId, from, costHour: d.costHour, overtimeHour: d.overtimeHour }); this.persist();
  }
  async deleteStaffCost(userId: string, from: string): Promise<void> {
    this.finOps('Only Operations sets cost rates.');
    const f = this.fin(); f.costs = f.costs.filter((c) => !(c.userId === userId && c.from === from)); this.persist();
  }
  async saveOverheadMonth(month: string, amount: number | null, note: string): Promise<void> {
    this.finOps('Only Operations sets overheads.');
    const f = this.fin(), m = month.slice(0, 8) + '01';
    f.overheads = f.overheads.filter((o) => o.month !== m);
    if (amount !== null) f.overheads.push({ month: m, amount, note: note.slice(0, 300) });
    this.persist();
  }
  async financeData(): Promise<FinanceData | null> {
    if (!this.isOps(this.me())) return null;
    const f = this.fin(), { lines } = this.hrs(), { entries, bookings, invoices } = this.tt();
    const time = new Map<string, FinanceData['time'][number]>();
    for (const t of entries) {
      const month = t.workedOn.slice(0, 8) + '01';
      const k = [t.familyId, t.lineId, t.userId, month, !!t.overtime, t.billable].join('|');
      const r = time.get(k) ?? { familyId: t.familyId, lineId: t.lineId, userId: t.userId, month, overtime: !!t.overtime, billable: t.billable, hours: 0 };
      r.hours = round2(r.hours + t.hours); time.set(k, r);
    }
    const today = dayOf(new Date());
    return {
      settings: { ...f.settings },
      families: this.db.families.map((x) => ({ id: x.id, name: x.name, stage: x.stage })),
      lines: lines.map((l) => { const r = f.lineRates[l.id]; return { id: l.id, familyId: l.familyId, stage: l.stage, item: l.item, allocated: l.allocated,
        billing: r?.billing ?? 'tm', rate: r?.rate, fixedAmount: r?.fixedAmount ?? 0, hasRate: !!r }; }),
      time: [...time.values()],
      costs: f.costs.map((c) => ({ ...c, name: this.db.users.find((x) => x.id === c.userId)?.name ?? '' })),
      overheads: [...f.overheads],
      bookings: bookings.filter((b) => b.familyId && b.ends >= today).map((b) => ({ familyId: b.familyId!, lineId: b.lineId, starts: b.starts, ends: b.ends, hoursDay: b.hoursDay })),
      quotes: f.quotes.filter((q) => ['sent', 'draft'].includes(q.status)).map((q) => ({ id: q.id, familyId: q.familyId, name: this.db.families.find((x) => x.id === q.familyId)?.name ?? q.prospect,
        status: q.status, total: quoteTotal(q.lines, q.discountPct), sentAt: q.sentAt })),
      invoices: invoices.filter((i) => i.status === 'issued').map((i) => ({ familyId: i.familyId, issuedAt: i.issuedAt, amount: i.amount, paidAt: i.paidAt })),
      people: this.db.users.filter((x) => x.role === 'advisor' && x.status !== 'disabled').map((x) => ({ id: x.id, name: x.name, teamRole: x.teamRole })),
    };
  }
  /** Mirrors entry_rate: by-the-hour lines at their rate; fixed and not charged add nothing per hour; no line or no rate at the default. */
  private entryRate(t: StoredTime) {
    const f = this.fin();
    const r = t.lineId ? f.lineRates[t.lineId] : undefined;
    return !r ? f.settings.defaultRate : r.billing === 'tm' ? r.rate : 0;
  }
  private invoiceAmount(iid: string) {
    const { entries } = this.tt();
    return round2(entries.filter((t) => t.invoiceId === iid).reduce((n, t) => n + t.hours * this.entryRate(t), 0)
      + this.fin().extras.filter((x) => x.invoiceId === iid).reduce((n, x) => n + x.amount, 0));
  }
  async invoiceDetail(iid: string): Promise<InvoiceDetail | null> {
    if (!this.isOps(this.me())) return null;
    const f = this.fin(), { entries, invoices } = this.tt(), { lines } = this.hrs();
    const i = invoices.find((x) => x.id === iid);
    if (!i) return null;
    return {
      id: i.id, currency: i.currency ?? f.settings.currency, amount: i.amount ?? this.invoiceAmount(i.id), dueOn: i.dueOn, paidAt: i.paidAt, paidRef: i.paidRef ?? '', vatRate: f.settings.vatRate,
      time: entries.filter((t) => t.invoiceId === iid).sort((a, b) => a.workedOn.localeCompare(b.workedOn)).map((t) => { const l = lines.find((x) => x.id === t.lineId); const rate = this.entryRate(t);
        return { id: t.id, workedOn: t.workedOn, who: this.db.users.find((x) => x.id === t.userId)?.name ?? '', item: l?.item, stage: l?.stage, hours: t.hours, rate, amount: round2(t.hours * rate) }; }),
      extras: f.extras.filter((x) => x.invoiceId === iid).map(({ id: xid, description, amount }) => ({ id: xid, description, amount })),
      fixed: lines.filter((l) => l.familyId === i.familyId && f.lineRates[l.id]?.billing === 'fixed' && f.lineRates[l.id].fixedAmount > 0)
        .map((l) => ({ lineId: l.id, item: l.item, stage: l.stage, fixedAmount: f.lineRates[l.id].fixedAmount, invoiced: round2(f.extras.filter((x) => x.lineId === l.id).reduce((n, x) => n + x.amount, 0)) })),
    };
  }
  async saveInvoiceExtra(iid: string, d: { description: string; amount: number; lineId?: string }): Promise<string> {
    this.opsOnly();
    const i = this.tt().invoices.find((x) => x.id === iid && x.status === 'draft');
    if (!i) throw new Error('That is not a draft.');
    if (d.description.trim().length < 2) throw new Error('Say what the line is for.');
    if (!Number.isFinite(d.amount)) throw new Error('Give the amount.');
    if (d.lineId && !this.hrs().lines.some((l) => l.id === d.lineId && l.familyId === i.familyId)) throw new Error('That line is not on this family\'s plan.');
    const nid = id();
    this.fin().extras.push({ id: nid, invoiceId: iid, lineId: d.lineId, description: d.description.trim().slice(0, 200), amount: round2(d.amount) });
    this.persist(); return nid;
  }
  async deleteInvoiceExtra(xid: string): Promise<void> {
    this.opsOnly();
    const f = this.fin(), x = f.extras.find((e) => e.id === xid);
    if (!x || !this.tt().invoices.some((i) => i.id === x.invoiceId && i.status === 'draft')) throw new Error('Only a line on a draft can be removed.');
    f.extras = f.extras.filter((e) => e.id !== xid); this.persist();
  }
  async markInvoicePaid(iid: string, ref: string | null): Promise<void> {
    this.opsOnly();
    const i = this.tt().invoices.find((x) => x.id === iid && x.status === 'issued');
    if (!i) throw new Error('Only an issued invoice can be marked paid.');
    i.paidAt = ref === null ? undefined : nowIso(); i.paidRef = ref?.trim() ?? ''; this.persist();
  }

  async saveFormAnswers(sid: string, given: FormAnswers, submit: boolean): Promise<void> {
    const me = this.requireRole('family');
    const { sends, answers } = this.formsDb();
    const s = sends.find((x) => x.id === sid);
    const a = answers.find((x) => x.sendId === sid && x.userId === me.id);
    if (!s || !a || s.familyId !== me.familyId) throw new AccessDenied();
    if (a.status === 'submitted') throw new Error('You have already sent your answers');
    if (s.closed) throw new Error('This form is closed');
    const clean: FormAnswers = {};
    let missing = 0;
    for (const q of s.questions) {
      const v: FormAnswerValue | undefined = given[q.id];
      if (v !== undefined && v !== null) {
        if (q.kind === 'multi' && Array.isArray(v)) clean[q.id] = v.filter((o) => q.options.includes(o));
        else if (q.kind === 'scale' && typeof v === 'number' && v >= 1 && v <= 10) clean[q.id] = v;
        else if (q.kind === 'yesno' && typeof v === 'boolean') clean[q.id] = v;
        else if (q.kind === 'choice' && typeof v === 'string' && q.options.includes(v)) clean[q.id] = v;
        else if (q.kind === 'date' && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) clean[q.id] = v;
        else if ((q.kind === 'short' || q.kind === 'long') && typeof v === 'string') clean[q.id] = v.slice(0, q.kind === 'short' ? 400 : 8000);
      }
      const c = clean[q.id];
      if (submit && q.required && (c === undefined || (Array.isArray(c) ? !c.length : typeof c === 'string' && !c.trim()))) missing++;
    }
    if (missing) throw new Error(`${missing} required question${missing === 1 ? ' is' : 's are'} still to answer`);
    Object.assign(a, { answers: clean, status: submit ? 'submitted' : 'started', updatedAt: nowIso(), submittedAt: submit ? nowIso() : undefined });
    if (submit) {
      const fam = this.db.families.find((f) => f.id === s.familyId);
      this.notify(s.sentBy || fam?.advisorId, me.id, 'form', `${me.name} has answered: ${s.title}`, s.familyId, '/family/forms', '/advisor/forms');
    }
    this.persist();
  }

  async ask(turns: AssistantTurn[]): Promise<AssistantReply> {
    const me = this.requireRole('family', 'advisor');
    const q = turns[turns.length - 1]?.text ?? '';
    if (!q.trim()) throw new Error('Ask a question.');
    await new Promise((r) => setTimeout(r, 600));
    const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const lines: string[] = [];
    if (me.role === 'family') {
      const next = (await this.myConnections()).find((c) => c.status === 'scheduled');
      const tasks = this.db.tasks.filter((t) => t.familyId === me.familyId && !t.done && (!t.assigneeId || t.assigneeId === me.id) && (t.visibility ?? 'family') === 'family');
      if (next) lines.push(`Your next monthly connection is ${day(next.startsAt)} with ${next.runnerName}.${next.prepAt ? '' : ' You haven’t prepared for it yet.'}`);
      if (tasks.length) lines.push(`You have ${tasks.length} open ${tasks.length === 1 ? 'task' : 'tasks'}, starting with “${tasks[0].title}”.`);
    } else {
      const due = (await this.staffConnections()).filter((c) => c.status === 'scheduled' && new Date(c.startsAt).getTime() < Date.now() + 14 * 864e5);
      lines.push(due.length ? `${due.length} monthly ${due.length === 1 ? 'connection' : 'connections'} in the next two weeks, the first with ${due[0].memberName} on ${day(due[0].startsAt)}.` : 'No monthly connections in the next two weeks.');
    }
    return { text: `This is the demo, so I haven’t read your question with the AI. On the portal I would answer it from what you can see. From the demo data:\n\n${lines.join('\n') || 'Nothing is waiting for you.'}`, used: me.role === 'family' ? ['the Academy', 'tasks'] : ['the Academy'] };
  }

  // ---- Academy monthly connections (0042). Same rules as the database.
  private conns(): StoredConnection[] {
    if (!this.db.connections) {
      // Demo: Margaret's year with Bob, started three months ago; two held, one this week to prepare for.
      const at = (months: number, days = 0) => { const d = new Date(); d.setMonth(d.getMonth() + months); d.setDate(d.getDate() + days); d.setHours(10, 0, 0, 0); return d.toISOString(); };
      const base = { familyId: 'f-avery', memberId: 'u-margaret', minutes: 60, place: 'Video call', joinUrl: '', prepMoved: '', prepStalled: '', prepHelp: '', sharedNotes: '', privateNotes: '', nextSteps: '', development: '', agenda: [] as string[] };
      this.db.connections = [
        { ...base, id: 'cn-1', startsAt: at(-2, 3), status: 'held', agenda: ['Your Blueprint actions', 'The family meeting'], prepMoved: 'Drafted the letter to the children.', prepStalled: 'The family meeting date.', prepHelp: 'How to open the meeting.', prepAt: at(-2, 2),
          progress: 'some_progress', sharedNotes: 'A good start on the letter. The meeting date is the next thing to settle.', privateNotes: 'Hesitant about David’s role.', nextSteps: 'Propose two dates to the family.', development: 'Course: Having the hard conversations', recordedAt: at(-2, 3) },
        { ...base, id: 'cn-2', startsAt: at(-1, 3), status: 'held', agenda: ['The family meeting', 'Your role as chair'], prepMoved: 'The meeting is set for the spring.', prepStalled: 'Nothing this month.', prepHelp: 'Chairing well.', prepAt: at(-1, 2),
          progress: 'on_track', sharedNotes: 'The meeting is set. We worked on how you will open it.', privateNotes: '', nextSteps: 'Write a one-page agenda for the family meeting.', development: 'Coaching: chairing a family meeting', recordedAt: at(-1, 3) },
        ...Array.from({ length: 10 }, (_, i) => ({ ...base, id: `cn-${i + 3}`, startsAt: at(i, 3), status: 'scheduled' as const, agenda: i === 0 ? ['Your agenda for the family meeting', 'What has stalled'] : [] })),
      ];
    }
    return this.db.connections;
  }

  private connectionRunner(c: StoredConnection) { return c.runnerId ?? this.getFamily(c.familyId).advisorId; }

  private canRunConnection(u: User, c: StoredConnection) {
    return u.role === 'advisor' && (this.db.families.find((f) => f.id === c.familyId)?.advisorId === u.id || c.runnerId === u.id);
  }

  private toConnection(c: StoredConnection): Connection {
    const { privateNotes: _p, runnerId: _r, remindedAt: _m, ...rest } = c; void _p; void _r; void _m;
    return clone({ ...rest, runnerName: this.db.users.find((u) => u.id === this.connectionRunner(c))?.name ?? '' });
  }

  async myConnections(): Promise<Connection[]> {
    const me = this.requireRole('family');
    return this.conns().filter((c) => c.memberId === me.id && c.familyId === me.familyId && c.status !== 'cancelled')
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map((c) => this.toConnection(c));
  }

  async saveConnectionPrep(cid: string, moved: string, stalled: string, help: string): Promise<void> {
    const me = this.requireRole('family');
    const c = this.conns().find((x) => x.id === cid);
    if (!c || c.memberId !== me.id || c.familyId !== me.familyId) throw new AccessDenied();
    if (c.status !== 'scheduled') throw new Error('This connection has already taken place');
    const first = !c.prepAt;
    Object.assign(c, { prepMoved: moved, prepStalled: stalled, prepHelp: help, prepAt: nowIso() });
    if (first) this.notify(this.connectionRunner(c), me.id, 'academy', `${me.name} has prepared for their monthly connection`, c.familyId, '/family/academy', `/advisor/families/${c.familyId}?tab=academy`);
    this.persist();
  }

  async staffConnections(familyId?: string): Promise<StaffConnection[]> {
    const me = this.requireRole('advisor');
    return this.conns().filter((c) => (!familyId || c.familyId === familyId) && this.canRunConnection(me, c))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .map((c) => clone({ ...this.toConnection(c), runnerId: c.runnerId, privateNotes: c.privateNotes,
        familyName: this.getFamily(c.familyId).name, memberName: this.db.users.find((u) => u.id === c.memberId)?.name ?? '' }));
  }

  async scheduleConnections(x: ConnectionSeries): Promise<number> {
    const me = this.requireRole('advisor');
    const m = this.db.users.find((u) => u.id === x.memberId && u.role === 'family');
    if (!m?.familyId || this.getFamily(m.familyId).advisorId !== me.id) throw new AccessDenied('Only the family’s advisor can schedule connections');
    if (x.count < 1 || x.count > 12) throw new Error('Schedule between 1 and 12 connections');
    if (x.runnerId && !this.db.users.some((u) => u.id === x.runnerId && u.role === 'advisor' && u.status === 'active')) throw new Error('Connections are run by the Entruvant team');
    if (x.joinUrl && !/^https:\/\//.test(x.joinUrl)) throw new Error('The joining link must start with https://');
    for (let i = 0; i < x.count; i++) {
      const d = new Date(x.firstAt); d.setMonth(d.getMonth() + i);
      this.conns().push({ id: id(), familyId: m.familyId, memberId: m.id, runnerId: x.runnerId || undefined, startsAt: d.toISOString(), minutes: x.minutes, place: x.place, joinUrl: x.joinUrl,
        status: 'scheduled', agenda: [], prepMoved: '', prepStalled: '', prepHelp: '', sharedNotes: '', privateNotes: '', nextSteps: '', development: '' });
    }
    this.notify(m.id, me.id, 'academy', 'Your monthly connections are scheduled for the year', m.familyId, '/family/academy', '/advisor/academy');
    this.persist();
    return x.count;
  }

  async updateConnection(cid: string, p: ConnectionPatch): Promise<void> {
    const me = this.requireRole('advisor');
    const c = this.conns().find((x) => x.id === cid);
    if (!c || !this.canRunConnection(me, c)) throw new AccessDenied();
    if (p.joinUrl && !/^https:\/\//.test(p.joinUrl)) throw new Error('The joining link must start with https://');
    const moved = p.startsAt !== undefined && new Date(p.startsAt).toISOString() !== c.startsAt;
    const cancelled = p.status === 'cancelled' && c.status !== 'cancelled';
    if (p.startsAt !== undefined) c.startsAt = new Date(p.startsAt).toISOString();
    if (p.minutes !== undefined) c.minutes = p.minutes;
    if (p.place !== undefined) c.place = p.place;
    if (p.joinUrl !== undefined) c.joinUrl = p.joinUrl;
    if (p.runnerId !== undefined) c.runnerId = p.runnerId || undefined;
    if (p.status !== undefined) c.status = p.status;
    if (p.agenda !== undefined) c.agenda = p.agenda.map((x) => x.trim().slice(0, 200)).filter(Boolean).slice(0, 8);
    if (moved) { c.remindedAt = undefined; this.notify(c.memberId, me.id, 'academy', 'Your monthly connection has moved', c.familyId, '/family/academy', '/advisor/academy'); }
    else if (cancelled) this.notify(c.memberId, me.id, 'academy', 'A monthly connection has been cancelled', c.familyId, '/family/academy', '/advisor/academy');
    this.persist();
  }

  async recordConnection(cid: string, r: ConnectionRecord): Promise<void> {
    const me = this.requireRole('advisor');
    const c = this.conns().find((x) => x.id === cid);
    if (!c || !this.canRunConnection(me, c)) throw new AccessDenied();
    if (new Date(c.startsAt).getTime() > Date.now() + 864e5) throw new Error('Record a connection once it has taken place');
    const first = !c.recordedAt;
    Object.assign(c, { status: r.status, progress: r.status === 'held' ? r.progress : undefined, sharedNotes: r.sharedNotes, privateNotes: r.privateNotes,
      nextSteps: r.nextSteps, development: r.development, recordedAt: nowIso() });
    if (first && (r.sharedNotes || r.nextSteps)) this.notify(c.memberId, me.id, 'academy', 'Notes from your monthly connection are ready', c.familyId, '/family/academy', '/advisor/academy');
    this.persist();
  }

  async courseSessions(courseId: string): Promise<CourseSession[]> {
    this.requireRole('advisor');
    return clone(this.acad().sessions.filter((x) => x.courseId === courseId).sort((x, y) => x.starts.localeCompare(y.starts)));
  }

  async saveCourseSession(x: Partial<CourseSession> & Pick<CourseSession, 'courseId' | 'starts'>): Promise<string> {
    const me = this.requireRole('advisor');
    if (x.familyId && this.getFamily(x.familyId).advisorId !== me.id && me.teamRole !== 'ops') throw new AccessDenied('You can schedule a session only for a family you advise.');
    if (x.joinUrl && !/^https:\/\//.test(x.joinUrl)) throw new Error('The joining link must start with https://');
    if (!x.starts) throw new Error('Choose a date and time.');
    const a = this.acad();
    const row: CourseSession = { id: x.id ?? id(), courseId: x.courseId, familyId: x.familyId || undefined, starts: new Date(x.starts).toISOString(), minutes: x.minutes ?? 60, place: x.place ?? '', joinUrl: x.joinUrl || undefined, note: x.note ?? '' };
    a.sessions = a.sessions.filter((y) => y.id !== row.id).concat(row);
    this.persist();
    return row.id;
  }

  async deleteCourseSession(sid: string): Promise<void> {
    this.requireRole('advisor');
    const a = this.acad();
    a.sessions = a.sessions.filter((y) => y.id !== sid);
    this.persist();
  }

  async pipeline(pipelineId?: string): Promise<Pipeline> {
    this.requireRole('advisor');
    const pipelines = [{ id: 'default', label: 'Sales Pipeline', count: 4 }, { id: 'journey', label: 'Family Journey', count: 4 }];
    const stages = ['Legacy Snapshot', 'Discovery', 'Cornerstone', 'Blueprint', 'Academy', 'The Mantle', 'Cadence', 'Paused'].map((label, i) => ({ id: `s${i}`, label }));
    const d = (name: string, s: number, owner: string, amount?: number, familyId?: string) => ({
      id: name, name: `${name}: journey`, stageId: `s${s}`, owner, amount, familyId, created: nowIso(), updated: nowIso(), url: 'https://app.hubspot.com/',
    });
    const avery = this.db.families.find((f) => f.name.includes('Avery'))?.id;
    return {
      pipelines, pipelineId: pipelineId ?? 'default', stages, ownersShown: true, fetchedAt: nowIso(),
      deals: [d('The Avery family', 2, 'Bob Embury', 48000, avery), d('The Okafor family', 0, 'Heath Stone'), d('The Haddad family', 1, 'Bob Embury', 36000), d('The Mensah family', 0, 'Lawrence Ho')],
    };
  }

  async salesReminders(): Promise<SalesReminders> {
    const u = this.requireRole('advisor');
    const at = (days: number, h = 10) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d.toISOString(); };
    const on = (days: number) => dayOf(new Date(Date.now() + days * 864e5));
    const url = 'https://app.hubspot.com/';
    if (u.email !== 'heath@entruvant.com' && u.email !== 'akash@entruvant.com') return { linked: false, tasks: [], meetings: [], keyDates: [], keyDatesOn: true, missing: [], fetchedAt: nowIso() };
    return {
      linked: true, keyDatesOn: true, missing: [], fetchedAt: nowIso(),
      tasks: [
        { id: 't1', title: 'Send the Legacy Snapshot outline', due: at(-2), priority: 'HIGH', type: 'EMAIL', contacts: ['Chidi Okafor'], url },
        { id: 't2', title: 'Call back about the spring cohort', due: at(0, 15), priority: 'MEDIUM', type: 'CALL', contacts: ['Anna Lindqvist'], url },
        { id: 't3', title: 'Thank-you note after the dinner', due: at(3), priority: 'LOW', type: 'TODO', contacts: ['Samuel Mensah'], url },
        { id: 't4', title: 'Confirm the Discovery date', due: at(9), priority: 'MEDIUM', type: 'EMAIL', contacts: ['Leila Haddad'], url },
      ],
      meetings: [
        { id: 'm1', title: 'Coffee with a new introducer', start: at(2, 9), url },
        { id: 'm2', title: 'Okafor family: second meeting', start: at(6, 14), url },
      ],
      keyDates: [
        { id: 'k1', who: 'Chidi Okafor', kind: 'Birthday', on: on(4), url },
        { id: 'k2', who: 'Leila and Omar Haddad', kind: 'Anniversary', on: on(12), url },
        { id: 'k3', who: 'Anna Lindqvist', kind: 'Birthday', on: on(26), url },
      ],
    };
  }

  async calls(from: string, to: string): Promise<CallDay> {
    this.requireRole('advisor');
    const at = (h: number, m = 0) => { const d = new Date(from); d.setHours(h, m, 0, 0); return d.toISOString(); };
    const c = (id: string, title: string, h: number, m: number, owner: string, outcome?: string) =>
      ({ id, title, start: at(h, m), end: at(h, m + 30), owner, outcome, fromCalendar: true, url: 'https://app.hubspot.com/' });
    void to;
    return {
      calls: [c('m1', 'Intro call: the Okafor family', 9, 30, 'Heath Stone', 'Completed'), c('m2', 'Discovery follow-up: Haddad', 11, 0, 'Heath Stone', 'Scheduled'),
        c('m3', 'Harbour Forum partner check-in', 14, 0, 'Heath Stone', 'Scheduled'), c('m4', 'Avery family: Cornerstone prep', 15, 30, 'Bob Embury', 'Scheduled')],
      calendarsSynced: ['Heath Stone', 'Bob Embury'], fetchedAt: nowIso(),
    };
  }

  async deal(dealId: string): Promise<DealDetail> {
    this.requireRole('advisor');
    const last = dealId.replace(/^The | family$/g, '');
    return {
      id: dealId, name: `${dealId}: journey`, pipeline: 'Family Journey', stage: 'Discovery', amount: 36000,
      fields: [{ label: 'Deal owner', value: 'Bob Embury' }, { label: 'Close Date', value: '30 Jan 2027' }, { label: 'Deal source', value: 'Harbour Forum introduction' }],
      contacts: [{ id: 'c1', name: `Sam ${last}`, email: `sam.${last.toLowerCase()}@example.com`, title: 'Founder', fields: [{ label: 'Lifecycle stage', value: 'Opportunity' }], url: 'https://app.hubspot.com/' }],
      companies: [{ id: 'co1', name: dealId, fields: [{ label: 'City', value: 'Edinburgh' }], url: 'https://app.hubspot.com/' }],
      activity: [
        { id: 'a1', kind: 'Meeting', at: nowIso(), title: 'Discovery session one', body: 'Talked through the family\'s hopes for the next generation.' },
        { id: 'a2', kind: 'Note', at: nowIso(), title: 'Note', body: 'Introduced by Harbour Forum. Keen to involve the grandchildren.' },
      ],
      activityHidden: [], url: 'https://app.hubspot.com/', fetchedAt: nowIso(),
    };
  }

  async accessPreview(dealId: string): Promise<AccessPreview> {
    this.requireRole('advisor');
    const last = dealId.replace(/^The | family$/g, '');
    return { dealName: dealId, familyName: dealId, contacts: [{ id: 'c1', name: `Sam ${last}`, email: `sam.${last.toLowerCase()}@example.com`, hasAccount: false }] };
  }

  async sendAccess(_dealId: string, contactId: string, familyName: string) {
    const f = await this.createFamily(familyName);
    const p = await this.accessPreview(_dealId);
    const c = p.contacts.find((x) => x.id === contactId)!;
    const inv = await this.inviteMember(f.id, c.name, c.email!, '');
    return { familyId: f.id, email: c.email!, emailed: false, code: inv.code };
  }

  async outbox(): Promise<OutboxEvent[]> {
    this.requireRole('advisor');
    return clone([...this.db.outbox].sort((a, b) => b.at.localeCompare(a.at)));
  }

  // ---------- partner: totals and stages only, never content ----------

  async cohortSummaries() {
    const u = this.requireRole('partner');
    return this.db.cohorts
      .filter((c) => c.partnerId === u.partnerId)
      .map((c) => {
        const fams = this.db.families.filter((f) => f.cohortId === c.id);
        return {
          cohort: clone(c),
          registered: fams.length,
          snapshotsComplete: fams.filter((f) => f.stage !== 'snapshot').length,
          inDiscovery: fams.filter((f) => f.stage === 'discovery').length,
        };
      });
  }

  async partnerFamilies() {
    const u = this.requireRole('partner');
    return this.db.families
      .filter((f) => f.partnerId === u.partnerId)
      .map((f) => ({ familyName: f.name, stage: f.stage, since: f.createdAt }));
  }

  async introductions(): Promise<Introduction[]> {
    const u = this.requireRole('partner');
    return clone(this.db.introductions.filter((i) => i.partnerId === u.partnerId));
  }

  async submitIntroduction(i: Pick<Introduction, 'familyName' | 'contactName' | 'contactEmail' | 'note' | 'cohortId'>) {
    const u = this.requireRole('partner');
    if (!i.familyName.trim() || !i.contactName.trim() || !EMAIL.test(i.contactEmail.trim())) {
      throw new Error('Enter the family, a contact name and a valid email.');
    }
    if (i.cohortId && !this.db.cohorts.some((c) => c.id === i.cohortId && c.partnerId === u.partnerId)) throw new AccessDenied();
    const intro: Introduction = { ...i, id: id(), partnerId: u.partnerId!, status: 'received', createdAt: nowIso() };
    this.db.introductions.push(intro);
    this.queue('introduction.received', { family: intro.familyName, contact: intro.contactName, email: intro.contactEmail, partner: u.name });
    this.persist();
    return clone(intro);
  }

  async allIntroductions(): Promise<Introduction[]> {
    this.requireRole('advisor');
    return clone(this.db.introductions);
  }

  async setIntroductionStatus(introId: string, status: Introduction['status']) {
    this.requireRole('advisor');
    const i = this.db.introductions.find((x) => x.id === introId);
    if (!i) throw new AccessDenied();
    i.status = status;
    this.persist();
    return clone(i);
  }
}

/** Demonstration only: invented firms, to show the shape of the directory. */
const DEMO_SPECIALISTS: Specialist[] = [
  { id: 'sp1', name: 'Fieldstone Cyber', area: 'technology', summary: 'Cyber security for families and family offices: homes, devices, staff and travel.', askedFor: ['A review of home networks and devices', 'Training for household staff', 'Help after a suspected breach'], location: 'Toronto and remote', website: '', commercial: '', checkedOn: '2026-11-18', active: true },
  { id: 'sp2', name: 'Harrow & Vane', area: 'legal', summary: 'Trusts, estates and family governance documents, across common-law countries.', askedFor: ['A will and trust review', 'A family constitution put into legal form', 'Succession for a family business'], location: 'London and Toronto', website: '', commercial: 'Entruvant receives a referral fee from Harrow & Vane when an introduction becomes an engagement. It does not change what you pay them.', checkedOn: '2026-11-04', active: true },
  { id: 'sp3', name: 'Larchmont Tax Partners', area: 'tax', summary: 'Cross-border personal and family tax, including gifts and charitable giving.', askedFor: ['Tax on gifts between generations', 'Charitable giving across borders'], location: 'Vancouver', website: '', commercial: '', checkedOn: '2026-10-22', active: true },
  { id: 'sp4', name: 'Kindred Giving Advisors', area: 'philanthropy', summary: 'Setting up and running family foundations and donor-advised funds.', askedFor: ['Choosing between a foundation and a donor-advised fund', 'Grant-making processes'], location: 'New York', website: '', commercial: '', checkedOn: '2026-11-25', active: true },
  { id: 'sp5', name: 'Wellspring Family Counsel', area: 'wellbeing', summary: 'Family therapists who work alongside wealth and succession conversations.', askedFor: ['Facilitating a hard family conversation', 'Support for the next generation'], location: 'Remote', website: '', commercial: '', checkedOn: '2026-09-30', active: true },
];
