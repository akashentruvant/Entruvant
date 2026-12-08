// Domain model. These types are the contract the database will implement later:
// each one maps to one table (see README "Moving to a real database").

export type Role = 'family' | 'advisor' | 'partner' | 'charity';

export type Stage = 'snapshot' | 'discovery' | 'blueprint' | 'cornerstone' | 'cadence' | 'mantle';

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

export interface Answer {
  id: string;
  userId: string;
  familyId: string;
  questionId: string;
  text: string;
  shareWithFamily: boolean; // the author decides; the advisor always sees it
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

export interface Doc {
  id: string;
  familyId: string;
  title: string;
  kind: 'snapshot' | 'blueprint' | 'agreement' | 'other';
  status: 'draft' | 'published'; // drafts are visible to the advisor only
  body: string;
  createdAt: string;
  publishedAt?: string;
}

export interface Message {
  id: string;
  familyId: string; // one thread per family, shared with its advisor
  fromUserId: string;
  body: string;
  at: string;
}

export interface Task {
  id: string;
  familyId: string;
  assigneeId?: string; // undefined = whole family
  title: string;
  due?: string;
  done: boolean;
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

export interface Session {
  user: User;
}
