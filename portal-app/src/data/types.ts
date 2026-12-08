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
  status: 'invited' | 'active';
  familyId?: string; // family members only
  partnerId?: string; // partner users only
  charityId?: string; // charity users only
  relation?: string; // e.g. "Parent", "Daughter" (family members)
  /** Entruvant staff only: chooses their home page, not their access. */
  teamRole?: TeamRole;
}

export type TeamRole = 'ops' | 'giving' | 'sales' | 'delivery';
export const TEAM_ROLE: Record<TeamRole, string> = { ops: 'Ops & Tech', giving: 'Giving', sales: 'Sales & Relationships', delivery: 'Delivery' };

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  teamRole?: TeamRole;
  status: 'invited' | 'active';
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
  kind: 'snapshot' | 'discovery' | 'blueprint' | 'agreement' | 'submission' | 'other';
  // Advisor documents: drafts are advisor-only until published to the family.
  // Family uploads are 'submitted': seen by the uploader and the advisor, plus
  // the rest of the family only if audience is 'family'.
  status: 'draft' | 'published' | 'submitted';
  audience: 'family' | 'author';
  authorId: string;
  body: string;
  file?: FileRef;
  createdAt: string;
  publishedAt?: string;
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

export interface Task {
  id: string;
  familyId: string;
  assigneeId?: string; // undefined = whole family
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
}

export interface Lesson {
  id: string;
  courseId: string;
  order: number;
  title: string;
  kind: 'video' | 'reading' | 'assignment';
  body: string;
  videoUrl?: string;
  minutes?: number;
}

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
  | 'requested_deletion';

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
