import type {
  Answer,
  CohortSummary,
  Doc,
  Family,
  Introduction,
  Invitation,
  Message,
  PartnerFamilyView,
  Rating,
  Session,
  Stage,
  Task,
  User,
} from './types';

// The single boundary between screens and data. Screens never touch storage.
// Today it is backed by MockBackend (browser storage). Later a SupabaseBackend
// implements the same interface, with the access rules enforced by the database.
//
// Every method acts as the signed-in user and returns only what that user may see.

export class AccessDenied extends Error {
  constructor(msg = 'You do not have access to this.') {
    super(msg);
    this.name = 'AccessDenied';
  }
}

export interface PortalApi {
  // Auth
  currentSession(): Session | null;
  signIn(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  lookupInvitation(code: string): Promise<{ email: string; name: string } | null>;
  acceptInvitation(code: string, password: string): Promise<Session>;

  // Family member
  myFamily(): Promise<Family>;
  familyMembers(familyId: string): Promise<User[]>;
  answers(familyId: string): Promise<Answer[]>;
  saveAnswer(questionId: string, text: string, shareWithFamily: boolean): Promise<Answer>;
  ratings(familyId: string): Promise<Rating[]>;
  saveRating(area: string, now: number, hope: number): Promise<Rating>;
  documents(familyId: string): Promise<Doc[]>;
  messages(familyId: string): Promise<Message[]>;
  sendMessage(familyId: string, body: string): Promise<Message>;
  tasks(familyId: string): Promise<Task[]>;
  setTaskDone(taskId: string, done: boolean): Promise<Task>;
  userName(userId: string): Promise<string>;

  // Advisor
  myFamilies(): Promise<Family[]>;
  family(familyId: string): Promise<Family>;
  createFamily(name: string): Promise<Family>;
  setStage(familyId: string, stage: Stage): Promise<Family>;
  inviteMember(familyId: string, name: string, email: string, relation: string): Promise<Invitation>;
  invitations(familyId: string): Promise<(Invitation & { user: User })[]>;
  saveDocument(doc: Partial<Doc> & { familyId: string; title: string; body: string; kind: Doc['kind'] }): Promise<Doc>;
  publishDocument(docId: string): Promise<Doc>;
  addTask(familyId: string, title: string, assigneeId?: string, due?: string): Promise<Task>;

  // Partner
  cohortSummaries(): Promise<CohortSummary[]>;
  partnerFamilies(): Promise<PartnerFamilyView[]>;
  introductions(): Promise<Introduction[]>;
  submitIntroduction(i: Pick<Introduction, 'familyName' | 'contactName' | 'contactEmail' | 'note' | 'cohortId'>): Promise<Introduction>;

  // Advisor view of partner introductions
  allIntroductions(): Promise<Introduction[]>;
  setIntroductionStatus(id: string, status: Introduction['status']): Promise<Introduction>;
}
