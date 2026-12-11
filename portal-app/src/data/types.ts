// Domain model. These types are the contract the database will implement later:
// each one maps to one table (see README "Moving to a real database").

export type Role = 'family' | 'advisor' | 'partner' | 'charity';

// Order agreed on the TechVision initial call (8 Dec 2026). Change here and in content.ts STAGES.
export type Stage = 'snapshot' | 'discovery' | 'cornerstone' | 'blueprint' | 'academy' | 'mantle' | 'cadence';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: 'invited' | 'active' | 'disabled';
  familyId?: string; // family members only
  partnerId?: string; // partner users only
  charityId?: string; // charity users only
  relation?: string; // e.g. "Parent", "Daughter" (family members)
  /** Entruvant staff only: chooses their home page, not their access. */
  teamRole?: TeamRole;
}

export type TeamRole = 'ops' | 'giving' | 'sales' | 'delivery';
export const TEAM_ROLE: Record<TeamRole, string> = { ops: 'Platform & People', giving: 'Giving', sales: 'Sales & Relationships', delivery: 'Delivery' };

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  teamRole?: TeamRole;
  status: User['status'];
  twoStep: boolean;
  lastSignIn?: string;
}

export interface Family {
  id: string;
  name: string;
  advisorId: string;
  stage: Stage;
  partnerId?: string; // partner who introduced the family, if any
  cohortId?: string;
  createdAt: string;
  /** Entruvant's Giving lead for this family: sees its giving work and nothing else. */
  givingAdvisorId?: string;
  /** Discovery tracks the family walks: Family, Business, Giving or any mix. Defaults to Family. */
  tracks?: ('family' | 'business' | 'giving')[];
}

export interface Partner {
  id: string;
  name: string;
}

export interface Charity {
  id: string;
  name: string;
}

export interface Cohort {
  id: string;
  partnerId: string;
  name: string;
  season: string;
  seats: number;
  status: 'registration' | 'running' | 'closed';
}

export type ShareLevel = 'me' | 'advisor' | 'family';

export interface Answer {
  id: string;
  userId: string;
  familyId: string;
  questionId: string;
  text: string;
  /** Who can read it, chosen by the author: only them, them and their advisor, or their whole family too. */
  sharedWith: ShareLevel;
  updatedAt: string;
}

export interface Rating {
  userId: string;
  familyId: string;
  area: string;
  now: number; // 1-10
  hope: number; // 1-10
  updatedAt: string;
}
/** B5: one check-in per person, area and day (saving again that day keeps the last). Seen by the person and their adviser. */
export interface RatingCheckIn { userId: string; familyId: string; area: string; day: string; now: number; hope: number }

export interface FileRef {
  name: string;
  type: string;
  size: number;
  data: string; // data: URL in the mock; a storage path in the real backend
}

export interface Doc {
  id: string;
  familyId: string;
  title: string;
  kind: 'snapshot' | 'discovery' | 'blueprint' | 'agreement' | 'giving' | 'submission' | 'other';
  // Advisor documents: drafts are advisor-only until published to the family.
  // Family uploads are 'submitted': seen by the uploader and the advisor, plus
  // the rest of the family only if audience is 'family'.
  status: 'draft' | 'published' | 'submitted';
  audience: 'family' | 'author';
  /** Written for one family member (a personal Discovery Report): only they and the advisor see it. */
  forUserId?: string;
  /** The person it is for chose to share it with the rest of their family (0029). */
  sharedWithFamily?: boolean;
  /** The folder it is filed in (0032); none: unfiled, or a family upload not yet filed. */
  folderId?: string;
  /** 1 when first published; each revision of a published document adds one and keeps the last. */
  version?: number;
  updatedAt?: string;
  authorId: string;
  body: string;
  file?: FileRef;
  createdAt: string;
  publishedAt?: string;
}

/** A folder in a family's document centre. One level of subfolders. Only the advisor files. */
export interface DocFolder {
  id: string;
  familyId: string;
  parentId?: string;
  name: string;
  ord: number;
}

/** An earlier version of a published document, kept read-only. */
export interface DocVersion {
  id: string;
  documentId: string;
  version: number;
  title: string;
  kind: Doc['kind'];
  body: string;
  file?: FileRef;
  publishedAt?: string;
  replacedAt: string;
}

/** One person's travel and dietary preferences for a gathering. Seen by them and by Ops only. */
export interface TravelDetails {
  from_city: string;
  airport?: string;
  arrive: string; // YYYY-MM-DD
  depart: string;
  cabin: 'economy' | 'premium' | 'business' | 'first' | 'own';
  seat?: 'aisle' | 'window' | 'none';
  loyalty?: string;
  transfer: 'car' | 'own' | 'unsure';
  room: 'king' | 'twin' | 'suite' | 'accessible';
  sharing?: string;
  dietary?: ('vegetarian' | 'vegan' | 'pescatarian' | 'halal' | 'kosher' | 'gluten_free' | 'dairy_free' | 'nut_allergy' | 'shellfish_allergy' | 'other')[];
  allergy?: 'none' | 'mild' | 'severe' | 'anaphylactic';
  dietary_note?: string;
  access?: 'none' | 'step_free' | 'wheelchair' | 'other';
  access_note?: string;
  note?: string;
}
export type TravelStatus = 'submitted' | 'in_hand' | 'booked' | 'closed';
export interface TravelRequest {
  id: string;
  familyId: string;
  userId: string;
  trip: string;
  details: TravelDetails;
  status: TravelStatus;
  opsNote: string;
  createdAt: string;
  updatedAt: string;
  /** Ops view only. */
  familyName?: string;
  userName?: string;
  userEmail?: string;
}

/** Must match the area check in 0048. */
export type SpecialistArea =
  | 'legal' | 'tax' | 'investment' | 'banking' | 'accounting' | 'insurance' | 'family_office' | 'succession' | 'residency'
  | 'governance' | 'mediation' | 'next_gen' | 'education' | 'counselling' | 'later_life' | 'special_needs'
  | 'philanthropy' | 'faith_investing' | 'pastoral'
  | 'medical' | 'wellbeing' | 'recovery'
  | 'technology' | 'security' | 'reputation'
  | 'property' | 'household' | 'art' | 'aviation_marine' | 'travel'
  | 'other';

/** A firm Entruvant has met and checked (D5, "Trusted partners"). */
export interface Specialist {
  id: string;
  name: string;
  area: SpecialistArea;
  summary: string;
  askedFor: string[];
  location: string;
  website: string;
  /** Entruvant's commercial relationship with the firm, shown to the family before they ask.
   *  '' means Ops has said there is none; null means not stated yet, and the firm is not shown to families. */
  commercial: string | null;
  checkedOn?: string;
  active: boolean;
}

export type SpecialistRequestStatus = 'requested' | 'introduced' | 'declined' | 'closed';

export interface SpecialistRequest {
  id: string;
  specialistId: string;
  specialistName: string;
  area: SpecialistArea;
  familyId: string;
  familyName: string;
  userId: string;
  userName: string;
  need: string;
  /** The member agreed Entruvant may tell the firm where the family is in its journey. */
  shareJourney: boolean;
  /** The disclosure wording the member saw when they asked. */
  commercialSeen: string;
  status: SpecialistRequestStatus;
  opsNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  familyId: string;
  // undefined: the family thread (whole family + advisor).
  // set: a private thread between that one member and the advisor.
  privateTo?: string;
  fromUserId: string;
  body: string;
  at: string;
}

export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskPriority = 'low' | 'normal' | 'high';

/** 'family': the family and its advisor see it. 'team': only the Entruvant team does. */
export type TaskVisibility = 'family' | 'team';

export interface Task {
  id: string;
  /** Undefined for a team task that is not about any family. */
  familyId?: string;
  assigneeId?: string; // undefined = whole family (or, for a team task, nobody yet)
  visibility: TaskVisibility;
  title: string;
  due?: string;
  done: boolean;
  createdBy: string;
  stage?: Stage;
  templateKey?: string; // set when created from the stage's default task list
  /** Board column. 'done' and done always agree. */
  status: TaskStatus;
  priority: TaskPriority;
  notes: string;
  /** Order within its column, smallest first. */
  position: number;
  doneAt?: string;
  checklist: TaskItem[];
  commentCount: number;
}

export interface TaskItem {
  id: string;
  taskId: string;
  title: string;
  done: boolean;
  position: number;
  createdBy: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  authorId: string;
  authorName: string;
  body: string;
  at: string;
}

/** What can be changed on a task. Family members may move and tick; they rewrite only their own. */
export type TaskPatch = Partial<Pick<Task, 'title' | 'due' | 'assigneeId' | 'priority' | 'notes' | 'status' | 'position'>>;

/** The New task form. No family means a team task; a team task never reaches the family. */
export interface NewTask {
  title: string;
  notes?: string;
  familyId?: string;
  assigneeId?: string;
  due?: string;
  priority?: TaskPriority;
  visibility: TaskVisibility;
  /** The journey stage the task belongs to; the family sees it only once they reach that stage. Defaults to the current one. */
  stage?: Stage;
  /** B13: also tell the person (or, for a whole-family task, each member) by email. Off unless ticked. */
  emailAssignee?: boolean;
}

export interface Introduction {
  id: string;
  partnerId: string;
  familyName: string;
  contactName: string;
  contactEmail: string;
  note: string;
  cohortId?: string;
  status: 'received' | 'contacted' | 'joined' | 'declined';
  createdAt: string;
}

export interface Invitation {
  code: string;
  userId: string;
  createdAt: string;
  acceptedAt?: string;
}

// What a partner is allowed to know about a cohort: totals, never content.
export interface CohortSummary {
  cohort: Cohort;
  registered: number;
  snapshotsComplete: number;
  inDiscovery: number;
}

// What a partner is allowed to know about a family it introduced.
export interface PartnerFamilyView {
  familyName: string;
  stage: Stage;
  since: string;
}

/** D1: what a partner and Entruvant share. */
export interface PartnerWorkspace {
  partnerId: string;
  partnerName: string;
  /** Why the partnership exists and what it offers the partner's community. */
  opportunity: string;
  /** The main terms in plain words. The signed agreement is kept outside the portal. */
  agreement: { heading: string; text: string }[];
  leadId?: string;
  leadName?: string;
  updatedAt?: string;
}

export interface PartnerPlanItem {
  id: string;
  title: string;
  owner: 'partner' | 'entruvant';
  due?: string;
  doneAt?: string;
  createdByName: string;
  createdAt: string;
  /** Added by the person looking. */
  mine: boolean;
}

/** Counts only. Members, lessons and badges are hidden from a partner until three or more families are in. */
export interface PartnerImpact {
  introductions: number;
  families: number;
  members: number | null;
  inStage: Partial<Record<Stage, number>>;
  lessons: number | null;
  badges: number | null;
}

export type PartnerDocKind = 'overview' | 'invitation' | 'report' | 'agreement' | 'other';

export interface PartnerDoc {
  id: string;
  partnerId: string;
  title: string;
  kind: PartnerDocKind;
  body: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StaffPartner { id: string; name: string; families: number; openItems: number; leadName?: string }

/** D2. A gift or pledge, never with an amount. A charity sees familyName only if the family chose to be named. */
export interface CharityGift {
  id: string;
  charityId: string;
  charityName: string;
  familyId?: string;
  familyName?: string;
  kind: 'gift' | 'pledge' | 'recurring';
  purpose: string;
  giftDate?: string;
  status: 'pledged' | 'sent' | 'received' | 'thanked';
  named: boolean;
  updatedAt: string;
}

export interface CharityUpdate { id: string; charityId: string; charityName: string; title: string; body: string; createdAt: string }

export interface VolunteerSlot {
  id: string;
  charityId: string;
  charityName: string;
  title: string;
  startsAt: string;
  endsAt: string;
  place: string;
  spots: number;
  details: string;
  taken: number;
  /** The person looking has signed up. */
  mine: boolean;
  /** Names of who signed up: the charity only. */
  volunteers?: string[];
}

export type DdItemKind = 'registration' | 'accounts' | 'annual_report' | 'safeguarding' | 'governance' | 'other';

export interface DdItem {
  id: string;
  charityId: string;
  item: DdItemKind;
  title: string;
  file?: FileRef;
  link: string;
  note: string;
  status: 'provided' | 'reviewed' | 'questions';
  reviewNote: string;
  updatedAt: string;
  /** The last day the document counts (accounts, for example, every year). */
  expiresOn?: string;
}

export interface StaffCharity { id: string; name: string; gifts: number; families: number; toReview: number; approved: boolean; awaitingReply: boolean }

/** A charity's profile. Families giving to it see all but the contact. */
export interface CharityProfile {
  charityId: string; name: string; mission: string; registration: string; website: string; causes: string; regions: string;
  contactName: string; contactEmail: string; approved: boolean; approvedAt?: string; updatedAt?: string;
}
export type CharityProfileFields = Pick<CharityProfile, 'mission' | 'registration' | 'website' | 'causes' | 'regions' | 'contactName' | 'contactEmail'>;

export interface ReportRequest { id: string; charityId: string; charityName: string; title: string; note: string; dueOn: string; createdAt: string; reportId?: string }
export interface ReportOutcome { label: string; value: string }
export interface CharityReport { id: string; charityId: string; charityName: string; requestId?: string; title: string; period: string; summary: string; outcomes: ReportOutcome[]; link: string; createdAt: string }
export type VisitKind = 'handover' | 'visit' | 'serve';
export type VisitStatus = 'requested' | 'proposed' | 'confirmed' | 'declined' | 'done' | 'cancelled';
/** Giving in person. The charity sees it only once the Giving team has sent it, and never the family record. */
export interface GivingVisit {
  id: string; familyId?: string; familyName: string; charityId: string; charityName: string; kind: VisitKind; dates: string[]; attendees: string[];
  needs: string; photosOk: boolean; status: VisitStatus; startsAt?: string; place: string; arrival: string; charityNote: string; teamNote: string;
  sentToCharity: boolean; createdAt: string;
}
export interface VisitRequest { charityId: string; kind: VisitKind; dates: string[]; attendeeIds: string[]; needs: string; consent: boolean; photosOk: boolean }

export interface CharityMessage { id: string; body: string; createdAt: string; author: string; fromCharity: boolean; mine: boolean }

export interface Session {
  user: User;
  /** Signed in with a password, but a code is still needed ('two-step') or must first be set up ('two-step-setup'). */
  pending?: 'two-step' | 'two-step-setup';
}

export interface PipelineDeal {
  id: string;
  name: string;
  stageId: string;
  amount?: number;
  owner?: string;
  created: string;
  updated: string;
  lastContacted?: string;
  /** Set when the deal belongs to a family in the portal. */
  familyId?: string;
  url: string;
}

export interface Pipeline {
  /** Every deal pipeline in HubSpot, with its number of deals. */
  pipelines: { id: string; label: string; count: number }[];
  /** The pipeline shown. */
  pipelineId: string;
  stages: { id: string; label: string }[];
  deals: PipelineDeal[];
  ownersShown: boolean;
  fetchedAt: string;
}

/** Parts of the portal whose use is recorded (families only). Never what was typed or read. */
export type UsageArea = 'sign_in' | 'home' | 'tasks' | 'academy' | 'answers' | 'areas' | 'giving' | 'documents' | 'messages' | 'security' | 'updates' | 'roadmap';
/** Something waiting for you in the portal. Written by the database; emails never carry the title. */
export type NotificationKind = 'task' | 'message' | 'comment' | 'document' | 'community' | 'due' | 'request' | 'academy' | 'form' | 'feedback' | 'expense' | 'finance' | 'channel';
/** cleared: put out of the way by its owner (0059); it is read, and can be brought back. */
export interface PortalNotification { id: string; kind: NotificationKind; title: string; link: string; familyId?: string; at: string; read: boolean; cleared?: boolean }

// ---------- Staff channels (0059): the Entruvant team only. Families, partners and charities never see them.
export interface Channel { id: string; name: string; about: string; opsOnly: boolean; archived: boolean; position: number; muted: boolean; unread: number; lastAt?: string }
/** The reactions the team can leave (0060): a fixed set, so nothing free-form is stored. */
export const REACTIONS = ['👍', '❤️', '🙏', '🎉', '👏', '😂', '👀', '✅'] as const;
export interface Reaction { emoji: string; n: number; mine: boolean; names: string[] }
export interface ChannelReply { id: string; authorId?: string; authorName: string; body: string; at: string; reactions: Reaction[] }
export interface ChannelPost {
  id: string; channelId: string; authorId?: string; authorName: string; title: string; body: string; pinned: boolean; at: string; editedAt?: string;
  replies: ChannelReply[]; reactions: Reaction[];
  /** Colleagues (not the author) who have opened the channel since this was posted. */
  seenBy: { id: string; name: string }[];
}

// ---------- Admin console (Ops lead only; the database refuses everyone else)
export interface AdminFamily {
  id: string; name: string; stage: Stage; advisorId: string; advisorName?: string; givingAdvisorId?: string;
  partnerId?: string; partnerName?: string; createdAt: string; members: number; activeMembers: number; lastActive?: string; isTest: boolean;
}
export interface AdminPerson {
  id: string; name: string; email: string; role: Role; status: User['status']; teamRole?: TeamRole; relation?: string;
  familyId?: string; familyName?: string; partnerName?: string; charityName?: string; lastSignIn?: string;
  /** 0057: an authenticator app set up; named to decide the Ops lead's own expense claims; when last invited. */
  twoStep?: boolean; expensesDeputy?: boolean; invitedAt?: string;
}
/** What needs the Ops lead's attention (0057). Names and counts only: never what anyone wrote, never amounts. */
export interface AdminOverview {
  invited: { id: string; name: string; role: Role; familyName?: string; invitedAt?: string }[];
  staffWithoutTwoStep: { id: string; name: string }[];
  deletionRequests: { id: string; requesterName: string; familyId?: string; familyName?: string; scope: 'me' | 'family'; createdAt: string }[];
  familiesNobodyIn: { id: string; name: string }[];
  expensesWaiting: number; expensesToPay: number; opsClaimsWaiting: number; deputy?: string; opsLeads: number;
  feedbackNew: number; switchedOff: number; quietFamilyMembers: number;
}
export interface AdminOrg { kind: 'partner' | 'charity'; id: string; name: string; people: number; families: number }
export interface AdminAuditRow { at: string; source: 'access' | 'admin'; actorName?: string; action: string; familyName?: string; target?: string }

// ---------- Community (moderated; closed to families until the Ops lead opens it)
export type CommunityTopic = 'general' | 'faith' | 'family' | 'giving' | 'business' | 'next_generation';
export type CommunityStatus = 'held' | 'approved' | 'declined';
export interface CommunityPost {
  id: string; topic: CommunityTopic; audience: 'community' | 'family'; title: string; body: string; status: CommunityStatus;
  createdAt: string; author: string; mine: boolean; replies: number; familyName?: string; reviewNote?: string;
}
export interface CommunityReply { id: string; body: string; status: CommunityStatus; createdAt: string; author: string; mine: boolean; reviewNote?: string }
export interface CommunityQueueItem {
  kind: 'post' | 'reply'; id: string; postId: string; title: string; body: string; author: string; familyName?: string; createdAt: string; reports: number; reportReasons?: string;
}
export interface NewCommunityPost { title: string; body: string; topic: CommunityTopic; audience: 'community' | 'family'; anonymous: boolean }

export interface UsageEvent { id: string; userId: string; familyId: string; area: UsageArea; at: string }

/** A call or meeting booked in HubSpot (staff only, read live). */
export interface Call {
  id: string;
  title: string;
  start: string;
  end?: string;
  owner: string;
  outcome?: string;
  fromCalendar: boolean;
  url: string;
}
export interface CallDay { calls: Call[]; calendarsSynced: string[]; fetchedAt: string }
/** Your own reminders from HubSpot, read live and never stored: open tasks (never their body), meetings in the next two weeks,
 *  and key dates of your contacts (day and month only; off until the Ops lead names the HubSpot fields). Notes are never read. */
export interface SalesReminders {
  linked: boolean;
  tasks: { id: string; title: string; due?: string; priority?: string; type?: string; contacts: string[]; url: string }[];
  meetings: { id: string; title: string; start: string; url: string }[];
  keyDates: { id: string; who: string; kind: string; on: string; url: string }[];
  keyDatesOn: boolean;
  /** HubSpot areas the portal's key cannot read yet (tasks, meetings, contacts, owners). */
  missing: string[];
  fetchedAt: string;
}

/** Everything HubSpot holds about one deal, read live (staff only). */
export interface DealDetail {
  id: string;
  name: string;
  pipeline: string;
  stage: string;
  amount?: number;
  fields: { label: string; value: string }[];
  contacts: { id: string; name: string; email?: string; phone?: string; title?: string; fields: { label: string; value: string }[]; url: string }[];
  companies: { id: string; name: string; domain?: string; fields: { label: string; value: string }[]; url: string }[];
  activity: { id: string; kind: string; at: string; title: string; body: string }[];
  /** Activity types the HubSpot key may not read. */
  activityHidden: string[];
  familyId?: string;
  url: string;
  fetchedAt: string;
}

/** Who a HubSpot deal's invitation would go to. */
export interface AccessPreview {
  dealName: string;
  familyName: string;
  contacts: { id: string; name: string; email?: string; hasAccount: boolean }[];
}

export interface DeletionRequest {
  id: string;
  requesterName: string;
  familyId?: string;
  /** 'me': the requester's own information; 'family': the whole family's. */
  scope: 'me' | 'family';
  note: string;
  status: 'open' | 'done' | 'withdrawn';
  createdAt: string;
}

/** A passkey: Face ID, Touch ID, Windows Hello or a security key, used as the second step. */
export interface Passkey {
  id: string;
  name: string;
  createdAt: string;
}

export interface TwoStepStatus {
  /** Any second step is switched on. */
  enabled: boolean;
  /** Staff must always have one. */
  required: boolean;
  /** An authenticator app is set up. */
  app: boolean;
  passkeys: Passkey[];
}

export interface TwoStepSetup {
  factorId: string;
  /** QR code image (data URL) for the authenticator app; empty in the demo. */
  qr: string;
  /** The same secret as text, for typing in by hand. */
  secret: string;
}

export interface Course {
  id: string;
  stage: Stage; // unlocked when the family reaches this stage
  title: string;
  summary: string;
  /** Set: only families walking this Discovery track see it. Unset: everyone. */
  track?: 'family' | 'business' | 'giving';
  /** The program (pathway part) the course belongs to, shown as a group, in position order. */
  program?: string;
  position?: number;
  hours?: number;
  /** 'live': taught in sessions, with materials and projects here. 'self': taken here, at your own pace. */
  format?: 'self' | 'live';
  /** What you will be able to do afterwards, one per line. */
  outcomes?: string;
}

export interface Lesson {
  id: string;
  courseId: string;
  order: number;
  title: string;
  kind: 'video' | 'reading' | 'assignment' | 'quiz';
  body: string;
  videoUrl?: string;
  minutes?: number;
  /** The module the lesson sits in; lessons with the same section are grouped, in order. */
  section?: string;
  resources?: LessonResource[];
  /** Knowledge check questions. The answers stay on the server. */
  quiz?: QuizQuestion[];
  /** Score needed to complete a knowledge check (0–100). */
  passMark?: number;
}

export interface LessonResource { name: string; url: string }
export interface QuizQuestion { q: string; options: string[] }
export interface QuizResult { score: number; passed: boolean; correct: boolean[] }

export interface CourseSession {
  id: string;
  courseId: string;
  /** Set: for one family only. Unset: every family the course is open to. */
  familyId?: string;
  starts: string;
  minutes: number;
  place: string;
  joinUrl?: string;
  note: string;
}

export interface LessonComment { id: string; lessonId: string; userId?: string; by: string; body: string; at: string }
export interface LessonFeedback { body: string; by: string; at: string }

/** One person's own place in a course, plus their family's discussion and the course's sessions. */
export interface MyCourse {
  notes: Record<string, string>;
  views: { lessonId: string; seconds: number; at: string }[];
  quiz: Record<string, number>;
  feedback: Record<string, LessonFeedback>;
  comments: LessonComment[];
  sessions: CourseSession[];
}

/** The Academy for one family, for its advisor. Never anyone's notes. */
/** A course badge: earned by completing every lesson of a course (0028). Kept if lessons are added later. */
export interface Badge { courseId: string; title: string; stage: Stage; earnedAt: string }
/** A member's profile. relation and public come back only to their own family and advisor. */
export interface MemberProfile { id: string; name: string; relation?: string; about: string; public?: boolean; badges: Badge[] }
/** B22 (0050): a profile card for anyone in the portal. Contact details are blank unless the viewer is close (themselves, same family or organisation, the team). */
export interface ProfileCardFields {
  title: string; about: string; pronouns: string; location: string; timezone: string; workingHours: string; phone: string;
  status: string; statusUntil?: string; public?: boolean;
  /** 0061. How to say your name, and the languages you speak: everyone. */
  pronunciation: string; languages: string[];
  /** Areas of expertise: the team, partners and charities (never stored for families). */
  expertise: string[];
  /** The team only: when you joined, who you report to, your LinkedIn page, and your working days (ISO 1 = Monday) and hours. */
  startDate?: string; reportsTo?: string; linkedin: string; workDays: number[]; workStart?: string; workEnd?: string;
}
/** The card as others see it: the reporting line comes back with the colleague's name. */
export interface ProfileCard extends Omit<ProfileCardFields, 'reportsTo'> {
  reportsTo?: { id: string; name: string };
  id: string; name: string; role: Role; teamRole?: TeamRole; relation?: string; email?: string;
  /** A short-lived link to their photograph, if they have one. */
  photo?: string;
  org?: string; familyId?: string; badges: Badge[];
  /** The team looking at a colleague only. */
  advises?: number; openTasks?: number;
}
export interface FamilyBadge { userId: string; name: string; courseId: string; title: string; earnedAt: string }

export interface TeamAcademy {
  quiz: { userId: string; lessonId: string; score: number; at: string }[];
  feedback: ({ userId: string; lessonId: string } & LessonFeedback)[];
  views: { userId: string; lessonId: string; at: string }[];
  comments: LessonComment[];
}

// ---------- The assistant (Phase C). Plain text both ways; the conversation is never stored in the browser.
export interface AssistantTurn { role: 'user' | 'assistant'; text: string }
export interface AssistantReply { text: string; used: string[] }

// ---------- Academy monthly connections (0042). A standing monthly appointment for each participant.
export type ConnectionStatus = 'scheduled' | 'held' | 'missed' | 'cancelled';
export type ConnectionProgress = 'on_track' | 'some_progress' | 'stalled';
/** What the participant sees: never the private notes. */
export interface Connection {
  id: string; familyId: string; memberId: string; runnerName: string;
  startsAt: string; minutes: number; place: string; joinUrl: string; status: ConnectionStatus; agenda: string[];
  prepMoved: string; prepStalled: string; prepHelp: string; prepAt?: string;
  progress?: ConnectionProgress; sharedNotes: string; nextSteps: string; development: string; recordedAt?: string;
}
/** What the family's advisor and whoever runs it see. */
export interface StaffConnection extends Connection { familyName: string; memberName: string; runnerId?: string; privateNotes: string }
export interface ConnectionSeries { memberId: string; firstAt: string; minutes: number; place: string; joinUrl: string; runnerId?: string; count: number }
export interface ConnectionRecord { status: 'held' | 'missed'; progress?: ConnectionProgress; sharedNotes: string; privateNotes: string; nextSteps: string; development: string }
export type ConnectionPatch = Partial<{ startsAt: string; minutes: number; place: string; joinUrl: string; runnerId: string | null; status: 'scheduled' | 'cancelled'; agenda: string[] }>;

export interface LessonProgress {
  userId: string;
  familyId: string;
  lessonId: string;
  completedAt: string;
  response?: string; // assignment answer
  file?: FileRef; // assignment upload
}

export type AuditAction =
  | 'signed_in'
  | 'viewed_answers'
  | 'viewed_document'
  | 'uploaded_document'
  | 'published_document'
  | 'invited_member'
  | 'changed_stage'
  | 'submitted_assignment'
  | 'reset_password'
  | 'exported_data'
  | 'requested_deletion'
  | 'shared_giving_strategy'
  | 'requested_due_diligence'
  | 'updated_due_diligence'
  | 'shared_document'
  | 'unshared_document'
  | 'updated_document';

// Append-only record of who did what to a family's information.
export interface AuditEvent {
  id: string;
  at: string;
  actorId: string;
  actorName: string;
  familyId?: string;
  action: AuditAction;
  target?: string; // e.g. document title, member name
  targetId?: string;
}

// Changes queued for the CRM. A server job will deliver these to HubSpot.
export interface OutboxEvent {
  id: string;
  at: string;
  kind: 'family.created' | 'family.stage_changed' | 'member.invited' | 'member.joined' | 'introduction.received';
  payload: Record<string, string>;
  status: 'pending' | 'sent' | 'failed';
}

// ---------------------------------------------------------------- B2 Giving

export interface GivingArea {
  id: string;
  strategyId: string;
  name: string;
  percent: number;
  description: string;
  champions: string;
  /** One organisation per line: "Name · where · what they do". */
  organisations: string;
  /** One measure per line. */
  success: string;
  nextStep: string;
  position: number;
}

export interface GivingStrategy {
  id: string;
  familyId: string;
  version: number;
  /** Drafts are Entruvant's until shared; families review a shared draft; final is the agreed strategy. */
  status: 'draft' | 'shared' | 'final';
  title: string;
  purpose: string;
  /** One principle per line: "Together: Big decisions are made as a family." */
  principles: string;
  createdBy: string;
  createdAt: string;
  sharedAt?: string;
  finalisedAt?: string;
  areas: GivingArea[];
}

export interface GivingReview {
  strategyId: string;
  userId: string;
  decision: 'agreed' | 'changes';
  at: string;
}

export interface GivingComment {
  id: string;
  strategyId: string;
  authorId: string;
  authorName: string;
  body: string;
  /** A suggested split: focus area id to percent. */
  split?: Record<string, number>;
  at: string;
}

export type DDStage = 'requested' | 'scoping' | 'research' | 'site_visit' | 'report_ready' | 'withdrawn';
export const DD_STAGES: { id: DDStage; label: string }[] = [
  { id: 'requested', label: 'Requested' }, { id: 'scoping', label: 'Scoping' }, { id: 'research', label: 'Research' },
  { id: 'site_visit', label: 'Site visit' }, { id: 'report_ready', label: 'Report ready' },
];
export const DD_AREAS = ['Governance and leadership', 'Financial health', 'Use of funds', 'Evidence of impact', 'Faith alignment', 'Safeguarding', 'Reputation'];

export interface DDFinding {
  area: string;
  rating: 'strong' | 'questions' | 'concerns';
  note: string;
}

export interface DDRequest {
  id: string;
  familyId: string;
  requestedBy: string;
  organisation: string;
  location: string;
  website: string;
  considering: string;
  areas: string[];
  timing: 'standard' | 'priority';
  /** Who in the family sees it besides the requester. Entruvant always does. */
  shareWith: 'me' | 'family';
  note: string;
  stage: DDStage;
  due?: string;
  findings: DDFinding[];
  view: string;
  createdAt: string;
  updatedAt: string;
}

export type DDNew = Pick<DDRequest, 'organisation' | 'location' | 'website' | 'considering' | 'areas' | 'timing' | 'shareWith' | 'note'>;
export type DDPatch = Partial<Pick<DDRequest, 'stage' | 'due' | 'findings' | 'view' | 'shareWith'>>;

// ---------- Roadmap votes (families vote; only the team sees totals)
/** A vote from your own family. */
export interface RoadmapVote { itemId: string; userId: string; name: string; note?: string; mine: boolean; at: string }
/** Every vote, for the team's Feature requests page. */
export interface RoadmapVoteRow { itemId: string; userId: string; name: string; familyId: string; familyName: string; isTest: boolean; note?: string; at: string }

// ---------- Feature requests (anyone suggests; each sees their own; the team sees all)
export type RequestStatus = 'new' | 'considering' | 'planned' | 'done' | 'not_now';
export interface FeatureRequest { id: string; title: string; body?: string; status: RequestStatus; roadmapItem?: string; reply?: string; repliedAt?: string; at: string }
export interface FeatureRequestRow extends FeatureRequest { repliedByName?: string; authorId: string; authorName: string; authorRole: Role; familyId?: string; orgName: string; isTest: boolean }

// ---------- Calendar (0024). Families never see the team's planning notes.
export type EventKind = 'gathering' | 'entruvant' | 'family';
export interface EventReply { userId: string; name: string; going: boolean }
export interface CalendarEvent {
  id: string; kind: EventKind; title: string; starts: string; ends?: string; place: string; dateStatus: 'confirmed' | 'estimate';
  summary: string; replyBy?: string;
  /** You added it (a family date you can remove). */
  mine: boolean;
  /** How many Entruvant families are going. Never which. */
  familiesGoing: number;
  /** Your own family's answers, by name. */
  replies: EventReply[];
}
export interface TeamEvent {
  id: string; kind: EventKind; title: string; starts: string; ends?: string; place: string; dateStatus: 'confirmed' | 'estimate';
  summary: string; replyBy?: string; familyId?: string; familyName?: string; published: boolean;
  tier?: 1 | 2 | 3; room?: 'relationship' | 'open'; access: string; cost: string; lead: string; notes: string;
  going: number; notGoing: number;
}
export interface EventReplyRow { familyName: string; name: string; going: boolean; updatedAt: string }
export type EventDraft = Partial<Omit<TeamEvent, 'id' | 'going' | 'notGoing' | 'familyName' | 'published'>> & { title: string; starts: string; kind: EventKind };

// ---------- Hours (0025). Hours only, never rates or amounts. Families see their plan, never the log.
export interface PlanLine { stage: Stage; item: string; allocated: number; allocatedMax?: number; perYear: boolean; note: string }
export interface HourLine extends PlanLine { id: string; position: number; logged: number; billable: number }
export interface TimeEntry {
  id: string; lineId?: string; item?: string; userId: string; who: string; workedOn: string; hours: number; billable: boolean; note: string;
  invoicedAt?: string; invoiceRef?: string;
  /** 0051: where it came from, the task it was for, in an invoice draft, and whether the viewer may still change it. */
  source?: TimeSource; taskTitle?: string; inDraft?: boolean; editable?: boolean;
}
export interface NewTime { familyId: string; lineId?: string; workedOn: string; hours: number; billable: boolean; note: string }
export interface HoursSummaryRow { familyId: string; familyName: string; stage: Stage; allocated: number; allocatedMax: number; logged: number; unbilled: number; lastWorked?: string }

// ---------- Time tracking (0051). Hours only: money is the Finance module (roadmap G).
export type FirmWork = 'admin' | 'sales' | 'partners' | 'training' | 'travel' | 'giving' | 'other';
export const FIRM_WORK: { id: FirmWork; name: string }[] = [
  { id: 'admin', name: 'Admin' }, { id: 'sales', name: 'Sales and introductions' }, { id: 'partners', name: 'Partners' },
  { id: 'training', name: 'Training' }, { id: 'travel', name: 'Travel' }, { id: 'giving', name: 'Giving (firm)' }, { id: 'other', name: 'Other firm work' },
];
export type TimeSource = 'manual' | 'timer' | 'timesheet' | 'diary' | 'booking';
/** What the time was for: a family (and a line in its plan), or work for the firm. */
export interface TimeTarget { familyId?: string; internal?: FirmWork; lineId?: string; /** 0054: sales time only. */ dealRef?: string; dealName?: string; introId?: string; salesStep?: SalesStep }
/** 0054: the steps of a sale, so the team can see where the time goes before someone joins. */
export type SalesStep = 'research' | 'outreach' | 'meeting' | 'proposal' | 'follow_up' | 'admin';
export const SALES_STEPS: { id: SalesStep; name: string }[] = [
  { id: 'research', name: 'Research' }, { id: 'outreach', name: 'Outreach' }, { id: 'meeting', name: 'Meetings' },
  { id: 'proposal', name: 'Proposal' }, { id: 'follow_up', name: 'Follow-up' }, { id: 'admin', name: 'Sales admin' },
];
/** Sales time added up per prospect: a HubSpot deal, a portal introduction, or neither (general). Hours only. */
export interface SalesTimeRow {
  dealRef?: string; dealName?: string; introId?: string; introName?: string; introStatus?: Introduction['status'];
  hours: number; steps: Partial<Record<SalesStep | 'other', number>>; people: string[]; firstDay: string; lastDay: string; entries: number;
}
export interface MyTimeEntry extends TimeTarget {
  id: string; familyName?: string; item?: string; taskId?: string; taskTitle?: string; workedOn: string; hours: number; billable: boolean; note: string;
  startedAt?: string; endedAt?: string; source: TimeSource; invoiced: boolean; editable: boolean; overtime: boolean; introName?: string;
}
export interface TimeDraft extends TimeTarget {
  taskId?: string; workedOn: string; hours?: number; billable: boolean; note: string; startedAt?: string; endedAt?: string;
  source?: TimeSource; connectionId?: string; bookingId?: string; overtime?: boolean; userId?: string;
}
export interface RunningTimer extends TimeTarget { introName?: string; familyName?: string; item?: string; taskId?: string; taskTitle?: string; billable: boolean; note: string; startedAt: string }
export interface WorkLog {
  connections: { id: string; familyId: string; familyName: string; who: string; startsAt: string; minutes: number; status: string; logged: boolean }[];
  messages: number; messageFamilies: string[];
  tasksDone: { id: string; title: string; familyName?: string }[];
  bookings: { id: string; familyId?: string; familyName?: string; internal?: FirmWork; lineId?: string; item?: string; hours: number; note: string; logged: boolean }[];
  documents: { target: string; action: string }[];
}
export type WeekStatus = 'submitted' | 'approved' | 'returned';
export interface TimesheetWeek { userId: string; who: string; weekStart: string; status: WeekStatus; submittedAt: string; note: string; hours: number }
export type TimeOffKind = 'holiday' | 'sick' | 'training' | 'family' | 'other';
export interface TimeOff { id: string; userId: string; who: string; kind: TimeOffKind; starts: string; ends: string; halfDay: boolean; days: number; note: string; status: 'requested' | 'approved' }
export interface LeaveBalance { allowance: number; used: number; requested: number }
export interface UtilisationRow { userId: string; who: string; teamRole?: TeamRole; capacity: number; timeOff: number; worked: number; billable: number; familyHours: number; firmHours: number }
export interface TimePerson { userId: string; name: string; weekHours?: number; leaveDays?: number; tracks: boolean; overtime: boolean }
export interface TimePolicy {
  lockMode: 'none' | 'weekly' | 'monthly'; lockGraceDays: number; lockedBefore?: string; lockDate?: string; maxHoursDay: number;
  allowWeekends: boolean; requireNote: boolean; weekHours: number; leaveDays: number; utilisationTarget: number; overtimeAllowed: boolean;
  /** The Ops lead only. */
  people?: TimePerson[];
}
export interface InvoiceRow {
  id: string; familyId: string; familyName: string; periodFrom: string; periodTo: string; status: 'draft' | 'issued'; ref?: string; note: string;
  createdAt: string; issuedAt?: string; hours: number; entries: number;
  /** 0058: amounts, Operations only. Fixed when the invoice is issued. */
  currency?: string; amount?: number; dueOn?: string; paidAt?: string; paidRef?: string;
}
export interface InvoiceLine { id: string; included: boolean; workedOn: string; who: string; stage?: Stage; item?: string; hours: number; note: string }
export interface Booking extends TimeTarget { id: string; userId: string; who: string; familyName?: string; item?: string; starts: string; ends: string; hoursDay: number; note: string; mine: boolean }
export interface BookingDraft extends TimeTarget { userId?: string; starts: string; ends: string; hoursDay: number; note: string }
export interface ForecastRow { month: string; userId: string; who: string; capacity: number; booked: number; connections: number }
export interface HoursBudget {
  familyId: string; familyName: string; stage: Stage; allocated: number; allocatedMax: number; yearly: number;
  used: number; usedThisYear: number; unbilled: number; inDraft: number;
}
export interface TimeByPerson { userId: string; who: string; familyId?: string; familyName?: string; internal?: FirmWork; worked: number; billable: number; overtime: number }

/** F8: the Monday page. Counts only; a family is named only to someone who can open it. */
export interface TeamDashboard {
  asOf: string;
  families: number;
  newThisWeek: number;
  movedThisWeek: number;
  /** The seven days before this week's, for comparison. */
  lastWeek: { newFamilies: number; moved: number; lessons: number };
  /** Eight calendar weeks (Monday start), oldest first. */
  weeks: { week: string; lessons: number; answering: number; moves: number; held: number; newFamilies: number }[];
  stages: { stage: Stage; families: number; medianDays: number | null; alertDays: number | null }[];
  needsAttention: { familyId: string | null; name: string | null; stage: Stage; days: number }[];
  tasksOverdue: number;
  connections: { thisMonth: number; held: number; missed: number; toRecord: number };
  lessonsThisWeek: number;
  membersAnsweringThisWeek: number;
  giving: { strategiesDraft: number; strategiesShared: number; strategiesFinal: number; dueDiligenceOpen: number };
  introductions: { received: number; contacted: number; joinedLast90Days: number };
  specialistRequestsWaiting: number;
  /** Ops only. */
  hours: { loggedThisWeek: number; billableNotInvoiced: number } | null;
}

// ---------- Forms (0049): written by the team, sent to a family or chosen members, answered privately.
export type FormQuestionKind = 'short' | 'long' | 'choice' | 'multi' | 'scale' | 'yesno' | 'date';
export interface FormQuestion { id: string; kind: FormQuestionKind; label: string; help: string; options: string[]; required: boolean }
export type FormAnswerValue = string | string[] | number | boolean;
export type FormAnswers = Record<string, FormAnswerValue>;
export interface FormDef { id: string; title: string; intro: string; questions: FormQuestion[]; archived: boolean; createdByName: string; updatedAt: string; sent: number }
export interface FormRecipient { userId: string; name: string; status: 'waiting' | 'started' | 'submitted'; updatedAt?: string; submittedAt?: string; answers?: FormAnswers }
/** A form as sent: its questions are a copy, so editing the form later never changes what was asked. */
export interface FormSend {
  id: string; formId?: string; familyId: string; familyName: string; title: string; intro: string; questions: FormQuestion[];
  message: string; due?: string; sentByName: string; sentAt: string; closed: boolean; recipients: FormRecipient[];
}
/** What a recipient sees: the form and their own answers. */
export interface MyForm {
  id: string; title: string; intro: string; questions: FormQuestion[]; message: string; due?: string; sentByName: string; sentAt: string;
  closed: boolean; status: FormRecipient['status']; answers: FormAnswers; updatedAt?: string; submittedAt?: string;
}

/** Ratings and feedback (0052): one rating per person per thing; rating again replaces it. */
export type FeedbackKind = 'course' | 'document' | 'stage' | 'portal';
export type FeedbackStatus = 'new' | 'in_hand' | 'closed';
export interface MyFeedback { id: string; kind: FeedbackKind; target: string; targetTitle: string; rating: number; comment: string; createdAt: string; updatedAt: string }
export interface TeamFeedback extends MyFeedback {
  userId: string; name: string; role: Role; familyId?: string; familyName?: string;
  status: FeedbackStatus; note: string; handledByName?: string; handledAt?: string;
}

// ---------- Expenses (0056). Amounts: the claimant's own, and Operations. Never families, never other staff.
export type ExpenseCategory = 'travel' | 'mileage' | 'accommodation' | 'meals' | 'hospitality' | 'venue' | 'gifts' | 'software' | 'office' | 'training' | 'other';
export const EXPENSE_CATEGORIES: { id: ExpenseCategory; label: string }[] = [
  { id: 'travel', label: 'Travel' }, { id: 'mileage', label: 'Mileage' }, { id: 'accommodation', label: 'Accommodation' },
  { id: 'meals', label: 'Meals' }, { id: 'hospitality', label: 'Client hospitality' }, { id: 'venue', label: 'Venue' },
  { id: 'gifts', label: 'Gifts' }, { id: 'software', label: 'Software and subscriptions' }, { id: 'office', label: 'Office and supplies' },
  { id: 'training', label: 'Training' }, { id: 'other', label: 'Other' },
];
export type ExpenseStatus = 'draft' | 'submitted' | 'approved' | 'returned' | 'paid';
export interface ExpenseDraft {
  spentOn: string;
  category: ExpenseCategory;
  description: string;
  merchant: string;
  amount: number;
  currency: string;
  familyId?: string | null;
  /** A new receipt to attach (a data URL), or the one already attached. */
  receipt?: FileRef | null;
  noReceiptReason: string;
  /** Where the attached receipt is kept (the real backend); passed back unchanged when it is kept. */
  receiptPath?: string;
}
export interface Expense extends ExpenseDraft {
  id: string;
  userId?: string;
  claimantName: string;
  familyName?: string;
  status: ExpenseStatus;
  submittedAt?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote: string;
  paidByName?: string;
  paidAt?: string;
  paidRef: string;
  createdAt: string;
  updatedAt: string;
  /** Operations' list: whether it is the caller's own claim (which they cannot decide). */
  mine?: boolean;
  /** Whether the caller may approve, send back or pay it (0057). */
  canDecide?: boolean;
}

// ---------- Finance (0058). Money: Operations. Sales: the rate card and quotes. A family: only a proposal sent to them by name.
export type Billing = 'fixed' | 'tm' | 'nonbillable';
export const BILLING: { id: Billing; name: string }[] = [
  { id: 'fixed', name: 'Fixed fee' }, { id: 'tm', name: 'By the hour' }, { id: 'nonbillable', name: 'Not charged' },
];
export type RateUnit = 'hour' | 'fixed' | 'month';
export interface Rate { id: string; name: string; stage?: Stage; unit: RateUnit; role?: TeamRole; hours?: number; price: number; note: string; active: boolean; position: number }
export type RateDraft = Omit<Rate, 'id'>;

export interface FinanceSettings {
  currency: string; defaultRate: number; overheadMonth: number; vatRate: number; paymentDays: number;
  /** A discount above this (per cent, overall or on a line) needs Operations to agree before Sales can send it. */
  discountNeedsOpsOver: number;
  /** Only time in an approved timesheet week reaches an invoice. */
  invoiceApprovedTimeOnly: boolean;
  /** Above this a receipt is required; a reason is not enough. */
  expenseReceiptOver?: number;
  /** Approving a claim above this needs a note. */
  expenseNoteOver?: number;
  budgetWarnPct: number;
}

export interface QuoteLine {
  id?: string; stage: Stage; item: string; billing: Billing; role?: TeamRole; hours: number; rate: number; fixedAmount: number;
  discountPct: number; perYear: boolean; note: string; total?: number;
}
export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'withdrawn';
/** What a family member sees: the proposal sent to them. */
export interface Proposal {
  id: string; familyId?: string; familyName?: string; prospect: string; title: string; intro: string; terms: string; currency: string;
  discountPct: number; validUntil?: string; status: QuoteStatus; version: number; total: number; lines: QuoteLine[];
  sentAt?: string; sentByName?: string; decidedName?: string; decidedAt?: string; declineReason: string;
}
/** What Sales and Operations see. */
export interface Quote extends Proposal {
  dealRef?: string; parentId?: string; toUsers: string[]; toNames: string[]; discountOkByName?: string; createdByName?: string;
  createdAt: string; updatedAt: string; maxDiscount: number;
}
export interface QuoteDraft {
  familyId?: string; prospect: string; dealRef?: string; title: string; intro: string; terms: string; currency: string;
  discountPct: number; validUntil?: string; lines: QuoteLine[];
}

export interface FamilyBudget {
  familyId: string; familyName: string; stage: Stage; hours: number; amount: number; currency: string; warnPct: number; cap: boolean;
  used: number; warnedAt?: string; quoteTitle?: string;
}
export interface BudgetDraft { hours: number; amount: number; currency?: string; warnPct: number; cap: boolean }
export interface LineRate { billing: Billing; rate: number; fixedAmount: number; currency?: string }

export interface InvoiceDetail {
  id: string; currency: string; amount: number; dueOn?: string; paidAt?: string; paidRef: string; vatRate: number;
  time: { id: string; workedOn: string; who: string; item?: string; stage?: Stage; hours: number; rate: number; amount: number }[];
  extras: { id: string; description: string; amount: number }[];
  /** Fixed fees on the family's plan, and how much of each has been put on invoices so far. */
  fixed: { lineId: string; item: string; stage: Stage; fixedAmount: number; invoiced: number }[];
}

/** The raw figures (Operations only); revenue, profit and forecast are worked out from these in finance.ts. */
export interface FinanceData {
  settings: FinanceSettings;
  families: { id: string; name: string; stage: Stage }[];
  lines: { id: string; familyId: string; stage: Stage; item: string; allocated: number; billing: Billing; rate?: number; fixedAmount: number; hasRate: boolean }[];
  time: { familyId?: string; lineId?: string; userId: string; month: string; overtime: boolean; billable: boolean; hours: number }[];
  costs: { userId: string; name: string; from: string; costHour: number; overtimeHour?: number }[];
  overheads: { month: string; amount: number; note: string }[];
  bookings: { familyId: string; lineId?: string; starts: string; ends: string; hoursDay: number }[];
  quotes: { id: string; familyId?: string; name: string; status: QuoteStatus; total: number; sentAt?: string }[];
  invoices: { familyId: string; issuedAt?: string; amount?: number; paidAt?: string }[];
  people: { id: string; name: string; teamRole?: TeamRole }[];
}
