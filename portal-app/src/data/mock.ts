import { AccessDenied, type PortalApi } from './api';
import { seed } from './seed';
import type {
  Answer,
  Charity,
  Cohort,
  Doc,
  Family,
  Introduction,
  Invitation,
  Message,
  Partner,
  Rating,
  Session,
  Stage,
  Task,
  User,
} from './types';

// MOCK BACKEND. Data lives in the visitor's browser. Passwords are stored in
// plain text. This is for building and demonstrating only; it must never hold
// a real family's information. The access rules below are the specification
// the database's row-level security has to reproduce.

export interface DB {
  users: User[];
  credentials: Record<string, string>;
  families: Family[];
  partners: Partner[];
  charities: Charity[];
  cohorts: Cohort[];
  answers: Answer[];
  ratings: Rating[];
  docs: Doc[];
  messages: Message[];
  tasks: Task[];
  introductions: Introduction[];
  invitations: Invitation[];
}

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

const DB_KEY = 'entruvant_mock_db_v1';
const SESSION_KEY = 'entruvant_mock_session_v1';

const id = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2));
const nowIso = () => new Date().toISOString();
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export class MockBackend implements PortalApi {
  private db: DB;

  constructor(private data: KV, private sess: KV) {
    const raw = data.get(DB_KEY);
    this.db = raw ? (JSON.parse(raw) as DB) : seed();
    this.persist();
  }

  resetDemo() {
    this.db = seed();
    this.persist();
    this.sess.set(SESSION_KEY, null);
  }

  private persist() {
    this.data.set(DB_KEY, JSON.stringify(this.db));
  }

  // ---------- access rules ----------

  private me(): User {
    const uid = this.sess.get(SESSION_KEY);
    const u = uid ? this.db.users.find((x) => x.id === uid) : undefined;
    if (!u) throw new AccessDenied('Please sign in.');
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

  // ---------- auth ----------

  currentSession(): Session | null {
    try {
      return { user: clone(this.me()) };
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
    return { user: clone(u) };
  }

  async signOut() {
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
    this.persist();
    this.sess.set(SESSION_KEY, u.id);
    return { user: clone(u) };
  }

  // ---------- family ----------

  async myFamily(): Promise<Family> {
    const u = this.requireRole('family');
    return clone(this.getFamily(u.familyId!));
  }

  async familyMembers(familyId: string): Promise<User[]> {
    this.requireFamily(familyId);
    return clone(this.db.users.filter((x) => x.role === 'family' && x.familyId === familyId));
  }

  /** Advisor: every answer. Member: their own, plus what others chose to share. */
  async answers(familyId: string): Promise<Answer[]> {
    const u = this.requireFamily(familyId);
    const all = this.db.answers.filter((a) => a.familyId === familyId);
    if (u.role === 'advisor') return clone(all);
    return clone(all.filter((a) => a.userId === u.id || a.shareWithFamily));
  }

  async saveAnswer(questionId: string, text: string, shareWithFamily: boolean): Promise<Answer> {
    const u = this.requireRole('family');
    let a = this.db.answers.find((x) => x.userId === u.id && x.questionId === questionId);
    if (a) Object.assign(a, { text, shareWithFamily, updatedAt: nowIso() });
    else {
      a = { id: id(), userId: u.id, familyId: u.familyId!, questionId, text, shareWithFamily, updatedAt: nowIso() };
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

  async saveRating(area: string, now: number, hope: number): Promise<Rating> {
    const u = this.requireRole('family');
    const clamp = (n: number) => Math.max(1, Math.min(10, Math.round(n)));
    let r = this.db.ratings.find((x) => x.userId === u.id && x.area === area);
    if (r) Object.assign(r, { now: clamp(now), hope: clamp(hope), updatedAt: nowIso() });
    else {
      r = { userId: u.id, familyId: u.familyId!, area, now: clamp(now), hope: clamp(hope), updatedAt: nowIso() };
      this.db.ratings.push(r);
    }
    this.persist();
    return clone(r);
  }

  /** Drafts are advisor-only until published. */
  async documents(familyId: string): Promise<Doc[]> {
    const u = this.requireFamily(familyId);
    const all = this.db.docs.filter((d) => d.familyId === familyId);
    return clone(u.role === 'advisor' ? all : all.filter((d) => d.status === 'published'));
  }

  async messages(familyId: string): Promise<Message[]> {
    this.requireFamily(familyId);
    return clone(this.db.messages.filter((m) => m.familyId === familyId).sort((a, b) => a.at.localeCompare(b.at)));
  }

  async sendMessage(familyId: string, body: string): Promise<Message> {
    const u = this.requireFamily(familyId);
    if (!body.trim()) throw new Error('Write a message first.');
    const m: Message = { id: id(), familyId, fromUserId: u.id, body: body.trim(), at: nowIso() };
    this.db.messages.push(m);
    this.persist();
    return clone(m);
  }

  async tasks(familyId: string): Promise<Task[]> {
    this.requireFamily(familyId);
    return clone(this.db.tasks.filter((t) => t.familyId === familyId));
  }

  async setTaskDone(taskId: string, done: boolean): Promise<Task> {
    const t = this.db.tasks.find((x) => x.id === taskId);
    if (!t) throw new AccessDenied();
    const u = this.requireFamily(t.familyId);
    if (u.role === 'family' && t.assigneeId && t.assigneeId !== u.id) throw new AccessDenied('This task belongs to someone else.');
    t.done = done;
    this.persist();
    return clone(t);
  }

  /** Names of people you share a family with (or your advisor). */
  async userName(userId: string): Promise<string> {
    const me = this.me();
    const u = this.db.users.find((x) => x.id === userId);
    if (!u) return 'Unknown';
    if (u.id === me.id) return u.name;
    const sharesFamily =
      (u.familyId && this.canReadFamily(me, u.familyId)) ||
      (u.role === 'advisor' && me.familyId && this.getFamily(me.familyId).advisorId === u.id);
    if (!sharesFamily) throw new AccessDenied();
    return u.name;
  }

  // ---------- advisor ----------

  async myFamilies(): Promise<Family[]> {
    const u = this.requireRole('advisor');
    return clone(this.db.families.filter((f) => f.advisorId === u.id));
  }

  async family(familyId: string): Promise<Family> {
    this.requireFamily(familyId);
    return clone(this.getFamily(familyId));
  }

  async createFamily(name: string): Promise<Family> {
    const u = this.requireRole('advisor');
    if (!name.trim()) throw new Error('Give the family a name.');
    const f: Family = { id: id(), name: name.trim(), advisorId: u.id, stage: 'snapshot', createdAt: nowIso() };
    this.db.families.push(f);
    this.persist();
    return clone(f);
  }

  async setStage(familyId: string, stage: Stage): Promise<Family> {
    this.requireAdvisorOf(familyId);
    const f = this.getFamily(familyId);
    f.stage = stage;
    this.persist();
    return clone(f);
  }

  async inviteMember(familyId: string, name: string, email: string, relation: string): Promise<Invitation> {
    this.requireAdvisorOf(familyId);
    const e = email.trim().toLowerCase();
    if (!name.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('Enter a name and a valid email.');
    if (this.db.users.some((x) => x.email.toLowerCase() === e)) throw new Error('Someone already has an account with that email.');
    const u: User = { id: id(), email: e, name: name.trim(), role: 'family', status: 'invited', familyId, relation: relation.trim() || undefined };
    const code = Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const inv: Invitation = { code, userId: u.id, createdAt: nowIso() };
    this.db.users.push(u);
    this.db.invitations.push(inv);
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
    this.requireAdvisorOf(doc.familyId);
    let d = doc.id ? this.db.docs.find((x) => x.id === doc.id) : undefined;
    if (d) {
      if (d.familyId !== doc.familyId) throw new AccessDenied();
      Object.assign(d, { title: doc.title, body: doc.body, kind: doc.kind });
    } else {
      d = { id: id(), familyId: doc.familyId, title: doc.title, body: doc.body, kind: doc.kind, status: 'draft', createdAt: nowIso() };
      this.db.docs.push(d);
    }
    this.persist();
    return clone(d);
  }

  async publishDocument(docId: string): Promise<Doc> {
    const d = this.db.docs.find((x) => x.id === docId);
    if (!d) throw new AccessDenied();
    this.requireAdvisorOf(d.familyId);
    d.status = 'published';
    d.publishedAt = nowIso();
    this.persist();
    return clone(d);
  }

  async addTask(familyId: string, title: string, assigneeId?: string, due?: string): Promise<Task> {
    this.requireAdvisorOf(familyId);
    if (!title.trim()) throw new Error('Give the task a title.');
    const t: Task = { id: id(), familyId, title: title.trim(), assigneeId: assigneeId || undefined, due: due || undefined, done: false };
    this.db.tasks.push(t);
    this.persist();
    return clone(t);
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
    if (!i.familyName.trim() || !i.contactName.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.contactEmail.trim())) {
      throw new Error('Enter the family, a contact name and a valid email.');
    }
    if (i.cohortId && !this.db.cohorts.some((c) => c.id === i.cohortId && c.partnerId === u.partnerId)) throw new AccessDenied();
    const intro: Introduction = { ...i, id: id(), partnerId: u.partnerId!, status: 'received', createdAt: nowIso() };
    this.db.introductions.push(intro);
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
