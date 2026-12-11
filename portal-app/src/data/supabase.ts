import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AccessDenied, MAX_FILE_BYTES, type PortalApi } from './api';
import { stageIndex } from '../content';
import { cleanQuiz, cleanResources } from '../academy';
import { LINKEDIN } from '../profile';
import type { CharityGift, CharityUpdate, VolunteerSlot, DdItem, DdItemKind, StaffCharity, CharityProfile, CharityProfileFields, CharityMessage, ReportRequest, ReportOutcome, CharityReport, GivingVisit, VisitRequest } from './types';
import type { PartnerWorkspace, PartnerPlanItem, PartnerImpact, PartnerDoc, PartnerDocKind, StaffPartner } from './types';
import type { InsightMark, InsightCount } from '../insightTypes';
import type { FeedbackKind, FeedbackStatus, MyFeedback, TeamFeedback } from './types';
import type { Expense, ExpenseDraft, AdminOverview, TeamRole } from './types';
import type { Rate, RateDraft, FinanceSettings, Quote, QuoteDraft, QuoteLine, Proposal, FamilyBudget, BudgetDraft, LineRate, InvoiceDetail, FinanceData } from './types';
import type { MyTimeEntry, TimeDraft, TimeTarget, RunningTimer, WorkLog, TimesheetWeek, TimeOff, TimeOffKind, LeaveBalance, UtilisationRow, TimePolicy, TimePerson, InvoiceRow, InvoiceLine, Booking, BookingDraft, ForecastRow, HoursBudget, TimeByPerson, SalesTimeRow, SalesReminders } from './types';
import type { Connection, StaffConnection, ConnectionSeries, ConnectionRecord, ConnectionPatch, AssistantTurn, AssistantReply, FormDef, FormQuestion, FormSend, MyForm, FormAnswers } from './types';
import type { Specialist, SpecialistRequest, SpecialistRequestStatus, PlanLine, HourLine, TimeEntry, NewTime, HoursSummaryRow, CalendarEvent, TeamEvent, EventReplyRow, EventDraft, FeatureRequest, FeatureRequestRow, RequestStatus, RoadmapVote, RoadmapVoteRow,
  Answer, AuditEvent, CohortSummary, Course, Doc, DocFolder, DocVersion, TravelDetails, TravelRequest, TravelStatus, Family, FileRef, Introduction, Invitation, Lesson, MyCourse, TeamAcademy, QuizResult, CourseSession,
  LessonProgress, Message, OutboxEvent, PartnerFamilyView, Rating, RatingCheckIn, Session, Stage, Task, User,
  ShareLevel,
  TwoStepSetup,
  TwoStepStatus,
  DeletionRequest,
  Pipeline,
  TaskComment, TaskItem, TaskPatch, TaskPriority, TeamMember, NewTask,
  AccessPreview,
  DealDetail,
  UsageArea,
  UsageEvent, PortalNotification, Channel, ChannelPost, AdminFamily, AdminPerson, AdminOrg, AdminAuditRow, CommunityPost, CommunityReply, CommunityQueueItem, NewCommunityPost,
  CallDay,
  GivingStrategy, GivingArea, GivingReview, GivingComment, DDRequest, DDNew, DDPatch, MemberProfile, FamilyBadge, ProfileCard, ProfileCardFields } from './types';

// LIVE BACKEND. Same interface as MockBackend, but every rule is enforced by the
// database (row-level security, supabase/migrations). This class only translates.
// Nothing here is trusted for privacy: a modified browser gets exactly what the
// database allows, no more.

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const BUCKET = 'documents';
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const SIGNED_URL_SECONDS = 60 * 60;

const toUser = (r: Row): User => ({
  id: r.id, email: r.email, name: r.name, role: r.role, status: r.status,
  familyId: r.family_id ?? undefined, partnerId: r.partner_id ?? undefined,
  charityId: r.charity_id ?? undefined, relation: r.relation ?? undefined, teamRole: r.team_role ?? undefined,
});
const toFamily = (r: Row): Family => ({
  id: r.id, name: r.name, advisorId: r.advisor_id, stage: r.stage,
  partnerId: r.partner_id ?? undefined, cohortId: r.cohort_id ?? undefined, createdAt: r.created_at,
  givingAdvisorId: r.giving_advisor_id ?? undefined, tracks: r.tracks ?? ['family'],
});
const toArea = (r: Row): GivingArea => ({
  id: r.id, strategyId: r.strategy_id, name: r.name, percent: r.percent, description: r.description, champions: r.champions,
  organisations: r.organisations, success: r.success, nextStep: r.next_step, position: r.position,
});
const toStrategy = (r: Row): GivingStrategy => ({
  id: r.id, familyId: r.family_id, version: r.version, status: r.status, title: r.title, purpose: r.purpose, principles: r.principles,
  createdBy: r.created_by, createdAt: r.created_at, sharedAt: r.shared_at ?? undefined, finalisedAt: r.finalised_at ?? undefined,
  areas: ((r.giving_areas ?? []) as Row[]).map(toArea).sort((a, b) => a.position - b.position),
});
const toDD = (r: Row): DDRequest => ({
  id: r.id, familyId: r.family_id, requestedBy: r.requested_by, organisation: r.organisation, location: r.location, website: r.website,
  considering: r.considering, areas: r.areas ?? [], timing: r.timing, shareWith: r.share_with, note: r.note, stage: r.stage,
  due: r.due ?? undefined, findings: r.findings ?? [], view: r.view, createdAt: r.created_at, updatedAt: r.updated_at,
});
const toAnswer = (r: Row): Answer => ({
  id: r.id, userId: r.user_id, familyId: r.family_id, questionId: r.question_id, text: r.text,
  sharedWith: r.shared_with, updatedAt: r.updated_at,
});
const toRating = (r: Row): Rating => ({
  userId: r.user_id, familyId: r.family_id, area: r.area, now: r.now_score, hope: r.hope_score, updatedAt: r.updated_at,
});
const toMessage = (r: Row): Message => ({
  id: r.id, familyId: r.family_id, privateTo: r.private_to ?? undefined, fromUserId: r.from_user_id, body: r.body, at: r.at,
});
const toItem = (r: Row): TaskItem => ({ id: r.id, taskId: r.task_id, title: r.title, done: r.done, position: r.position, createdBy: r.created_by });
const toTask = (r: Row): Task => ({
  id: r.id, familyId: r.family_id ?? undefined, assigneeId: r.assignee_id ?? undefined, visibility: r.visibility ?? 'family', title: r.title, due: r.due ?? undefined,
  done: r.done, createdBy: r.created_by, stage: r.stage ?? undefined, templateKey: r.template_key ?? undefined,
  status: r.status ?? (r.done ? 'done' : 'todo'), priority: r.priority ?? 'normal', notes: r.notes ?? '', position: r.position ?? 0,
  doneAt: r.done_at ?? undefined,
  checklist: ((r.task_items ?? []) as Row[]).map(toItem).sort((a, b) => a.position - b.position),
  commentCount: r.task_comments?.[0]?.count ?? 0,
});
/** A task with its checklist and how many comments it has. */
const TASK = '*, task_items(*), task_comments(count)';
const toCourse = (r: Row): Course => ({
  id: r.id, stage: r.stage, title: r.title, summary: r.summary,
  track: r.track ?? undefined, program: r.program ?? undefined, position: r.position ?? 0, hours: r.hours == null ? undefined : Number(r.hours),
  format: r.format ?? 'self', outcomes: r.outcomes ?? '',
});
const toLesson = (r: Row): Lesson => ({
  id: r.id, courseId: r.course_id, order: r.ord, title: r.title, kind: r.kind, body: r.body,
  videoUrl: r.video_url ?? undefined, minutes: r.minutes ?? undefined,
  section: r.section ?? '', resources: r.resources ?? [], quiz: r.quiz ?? [], passMark: r.pass_mark ?? undefined,
});
const toSession = (r: Row): CourseSession => ({
  id: r.id, courseId: r.course_id, familyId: r.family_id ?? undefined, starts: r.starts, minutes: r.minutes, place: r.place, joinUrl: r.join_url ?? undefined, note: r.note,
});
const toAudit = (r: Row): AuditEvent => ({
  id: String(r.id), at: r.at, actorId: r.actor_id, actorName: r.actor_name, familyId: r.family_id ?? undefined,
  action: r.action, target: r.target ?? undefined, targetId: r.target_id ?? undefined,
});
const toOutbox = (r: Row): OutboxEvent => ({ id: String(r.id), at: r.at, kind: r.kind, payload: r.payload, status: r.status });
const toIntro = (r: Row): Introduction => ({
  id: r.id, partnerId: r.partner_id, familyName: r.family_name, contactName: r.contact_name, contactEmail: r.contact_email,
  note: r.note, cohortId: r.cohort_id ?? undefined, status: r.status, createdAt: r.created_at,
});
const toTravel = (r: Row): TravelRequest => ({ id: r.id, familyId: r.family_id, userId: r.user_id, trip: r.trip, details: r.details, status: r.status, opsNote: r.ops_note ?? '', createdAt: r.created_at, updatedAt: r.updated_at });
const toSpecialist = (r: Row): Specialist => ({ id: r.id, name: r.name, area: r.area, summary: r.summary ?? '', askedFor: r.asked_for ?? [], location: r.location ?? '', website: r.website ?? '', commercial: r.commercial ?? null, checkedOn: r.checked_on ?? undefined, active: r.active });
const toSpecialistRequest = (r: Row): SpecialistRequest => ({ id: r.id, specialistId: r.specialist_id, specialistName: r.specialist_name, area: r.area, familyId: r.family_id, familyName: r.family_name,
  userId: r.user_id, userName: r.user_name, need: r.need, shareJourney: r.share_journey, commercialSeen: r.commercial_seen ?? '', status: r.status, opsNote: r.ops_note ?? '', createdAt: r.created_at, updatedAt: r.updated_at });
const toFolder = (r: Row): DocFolder => ({ id: r.id, familyId: r.family_id, parentId: r.parent_id ?? undefined, name: r.name, ord: r.ord ?? 0 });
const toInvitation = (r: Row): Invitation => ({
  code: r.code, userId: r.user_id, createdAt: r.created_at, acceptedAt: r.accepted_at ?? undefined,
});

/** Turn a database refusal into the same errors the screens already handle. */
type Res<T> = { data: T; error: { message: string; code?: string } | null };

function fail(e: { message: string; code?: string }): never {
  if (e.code === '42501' || /row-level security|access denied|permission denied/i.test(e.message)) throw new AccessDenied();
  throw new Error(e.message.replace(/^.*?ERROR:\s*/, ''));
}

/** Rows (or a row) the database allowed. An empty list when there are none. */
function check<T>(res: Res<T>): NonNullable<T> {
  if (res.error) fail(res.error);
  return (res.data ?? []) as NonNullable<T>;
}

/** A single row that may legitimately not exist (or not be visible): null then. */
function maybe(res: Res<Row | null>): Row | null {
  if (res.error) fail(res.error);
  return res.data;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, b64] = dataUrl.split(',');
  const type = /data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

const safeName = (n: string) => n.normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-80) || 'file';
const uuid = () => globalThis.crypto.randomUUID();

export class SupabaseBackend implements PortalApi {
  readonly sb: SupabaseClient;
  private user: User | null = null;
  private pending: Session['pending'];
  private names = new Map<string, string>();

  constructor(url: string, anonKey: string, opts: { persistSession?: boolean } = {}) {
    this.sb = createClient(url, anonKey, {
      auth: { persistSession: opts.persistSession ?? true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  }

  /** Restore a saved sign-in before the app first renders. */
  async init() {
    const { data } = await this.sb.auth.getSession();
    if (data.session) {
      try {
        this.user = await this.loadProfile(data.session.user.id);
        this.pending = await this.twoStepPending(this.user);
      } catch {
        await this.sb.auth.signOut();
      }
    }
  }

  private async loadProfile(id: string): Promise<User> {
    const p = maybe(await this.sb.from('profiles').select('*').eq('id', id).maybeSingle());
    if (!p || p.status !== 'active') throw new AccessDenied('That email and password do not match an active account.');
    return toUser(p);
  }

  private me(): User {
    if (!this.user) throw new AccessDenied('Please sign in.');
    return this.user;
  }

  private role(...roles: User['role'][]): User {
    const u = this.me();
    if (!roles.includes(u.role)) throw new AccessDenied();
    return u;
  }

  // ---------- files ----------

  private async upload(familyId: string, file: FileRef, bucket = BUCKET): Promise<string> {
    if (file.size > MAX_FILE_BYTES) throw new Error('Files over 2 MB cannot be uploaded yet.');
    const path = `${familyId}/${uuid()}-${safeName(file.name)}`;
    check(await this.sb.storage.from(bucket).upload(path, dataUrlToBlob(file.data), { contentType: file.type, upsert: false }));
    return path;
  }

  /** Signed download links, valid for an hour, for rows the database already let us read. */
  private async signed(paths: string[], bucket = BUCKET): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const unique = [...new Set(paths.filter(Boolean))];
    if (!unique.length) return out;
    const { data } = await this.sb.storage.from(bucket).createSignedUrls(unique, SIGNED_URL_SECONDS);
    for (const s of data ?? []) if (s.signedUrl && s.path) out.set(s.path, s.signedUrl);
    return out;
  }

  private fileRef(r: Row, urls: Map<string, string>): FileRef | undefined {
    if (!r.file_path) return undefined;
    return { name: r.file_name ?? 'file', type: r.file_type ?? 'application/octet-stream', size: r.file_size ?? 0, data: urls.get(r.file_path) ?? '' };
  }

  private async toDocs(rows: Row[]): Promise<Doc[]> {
    const urls = await this.signed(rows.map((r) => r.file_path));
    return rows.map((r) => ({
      id: r.id, familyId: r.family_id, title: r.title, kind: r.kind, status: r.status, audience: r.audience, forUserId: r.for_user_id ?? undefined, sharedWithFamily: !!r.shared_with_family, folderId: r.folder_id ?? undefined, version: r.version ?? 1, updatedAt: r.updated_at ?? undefined,
      authorId: r.author_id, body: r.body, file: this.fileRef(r, urls), createdAt: r.created_at, publishedAt: r.published_at ?? undefined,
    }));
  }

  // ---------- auth ----------

  currentSession(): Session | null {
    return this.user ? { user: { ...this.user }, ...(this.pending ? { pending: this.pending } : {}) } : null;
  }

  /** What, if anything, is still needed after the password. The database enforces the same rule. */
  private async twoStepPending(u: User): Promise<Session['pending']> {
    const { data } = await this.sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (data?.currentLevel === 'aal2') return undefined;
    if (data?.nextLevel === 'aal2') return 'two-step';
    return u.role === 'advisor' ? 'two-step-setup' : undefined;
  }

  async twoStepStatus(): Promise<TwoStepStatus> {
    const u = this.me();
    const { data } = await this.sb.auth.mfa.listFactors();
    const app = (data?.totp.length ?? 0) > 0;
    const passkeys = (data?.webauthn ?? []).map((f) => ({ id: f.id, name: f.friendly_name || 'Passkey', createdAt: f.created_at }));
    return { enabled: app || passkeys.length > 0, required: u.role === 'advisor', app, passkeys };
  }

  /** The passkey is tied to this site's address, so it only works on portal.entruvant.com. */
  private rp() {
    return { rpId: location.hostname, rpOrigins: [location.origin] };
  }

  private async passed(): Promise<Session> {
    if (this.pending) {
      this.pending = undefined;
      await this.sb.rpc('record_sign_in');
    }
    return this.currentSession()!;
  }

  async addPasskey(name: string): Promise<Session> {
    this.me();
    if (!window.PublicKeyCredential) throw new Error('This browser cannot create passkeys. Use an authenticator app instead.');
    const { data: f } = await this.sb.auth.mfa.listFactors();
    for (const x of f?.all ?? []) if (x.status !== 'verified') await this.sb.auth.mfa.unenroll({ factorId: x.id });
    const { error } = await this.sb.auth.mfa.webauthn.register({ friendlyName: name.trim().slice(0, 60) || 'Passkey', webauthn: this.rp() });
    if (error) throw new Error(passkeyError(error));
    return this.passed();
  }

  async verifyWithPasskey(id: string): Promise<Session> {
    this.me();
    if (!window.PublicKeyCredential) throw new Error('This browser cannot use passkeys. Use the code from your authenticator app.');
    const { error } = await this.sb.auth.mfa.webauthn.authenticate({ factorId: id, webauthn: this.rp() });
    if (error) throw new Error(passkeyError(error));
    return this.passed();
  }

  async removePasskey(id: string): Promise<void> {
    const s = await this.twoStepStatus();
    if (!s.passkeys.some((p) => p.id === id)) throw new Error('That passkey was not found.');
    if (s.required && !s.app && s.passkeys.length === 1) throw new Error('Entruvant team accounts need a second step. Add another passkey or an authenticator app first.');
    const { error } = await this.sb.auth.mfa.unenroll({ factorId: id });
    if (error) throw new Error('Could not remove the passkey. Please sign in again and retry.');
  }

  async startTwoStepSetup(): Promise<TwoStepSetup> {
    this.me();
    // Clear any set-up that was started and never finished.
    const { data: f } = await this.sb.auth.mfa.listFactors();
    for (const x of f?.all ?? []) if (x.status !== 'verified') await this.sb.auth.mfa.unenroll({ factorId: x.id });
    const { data, error } = await this.sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app', issuer: 'Entruvant' });
    if (error || !data) throw new Error('Could not start set-up. Please try again.');
    const qr = data.totp.qr_code.startsWith('data:') ? data.totp.qr_code : `data:image/svg+xml;utf-8,${encodeURIComponent(data.totp.qr_code)}`;
    return { factorId: data.id, qr, secret: data.totp.secret };
  }

  async verifyTwoStep(code: string, factorId?: string): Promise<Session> {
    this.me();
    let id = factorId;
    if (!id) id = (await this.sb.auth.mfa.listFactors()).data?.totp[0]?.id;
    if (!id) throw new Error('Two-step verification is not set up on this account.');
    const { error } = await this.sb.auth.mfa.challengeAndVerify({ factorId: id, code: code.replace(/\s/g, '') });
    if (error) throw new Error('That code did not work. Use the newest code in your app, and check the time on your phone is set automatically.');
    return this.passed();
  }

  async exportMyData(): Promise<unknown> {
    this.me();
    const data = check(await this.sb.rpc('export_my_data'));
    const notes = check(await this.sb.rpc('export_my_notifications'));
    const chx = await this.sb.rpc('export_my_channel_posts');
    // Community data is added once the community exists on this database; an export never fails for want of it.
    // Added once each exists on this database; an export never fails for want of one.
    const c = await this.sb.rpc('export_my_community');
    const v = await this.sb.rpc('export_my_roadmap_votes');
    const f = await this.sb.rpc('export_my_feature_requests');
    const cal = await this.sb.rpc('export_my_calendar');
    const ac = await this.sb.rpc('export_my_connections');
    const fm = await this.sb.rpc('export_my_forms');
    const pc = await this.sb.rpc('export_my_profile');
    const tm = await this.sb.rpc('export_my_time');
    const fb = await this.sb.rpc('my_ratings');
    const rh = await this.sb.rpc('export_my_rating_history');
    const ex = await this.sb.rpc('export_my_expenses');
    return { ...(ex.error ? {} : { my_expenses: ex.data }), ...(rh.error ? {} : { my_ten_areas_over_time: rh.data }), ...(fb.error ? {} : { my_ratings: fb.data }), ...(tm.error ? {} : { my_time: tm.data }), ...(pc.error ? {} : { my_profile: pc.data }), ...(fm.error ? {} : { my_forms: fm.data }), ...(ac.error ? {} : { my_academy_connections: ac.data }), ...(cal.error ? {} : { my_calendar: cal.data }), ...(chx.error ? {} : { my_channel_posts: chx.data }), ...data, my_notifications: notes, ...(c.error ? {} : { my_community: c.data }), ...(v.error ? {} : { my_roadmap_votes: v.data }), ...(f.error ? {} : { my_feature_requests: f.data }) };
  }

  async requestDeletion(scope: DeletionRequest['scope'], note: string) {
    const u = this.me();
    if (scope === 'family' && u.role !== 'family') throw new AccessDenied();
    check(await this.sb.from('deletion_requests').insert({ requester_name: u.name, family_id: u.familyId ?? null, scope, note: note.trim() }));
  }

  async deletionRequests(): Promise<DeletionRequest[]> {
    this.me();
    const rows = check(await this.sb.from('deletion_requests').select('*').order('created_at', { ascending: false }));
    return rows.map((r: Row) => ({
      id: r.id, requesterName: r.requester_name, familyId: r.family_id ?? undefined, scope: r.scope, note: r.note, status: r.status, createdAt: r.created_at,
    }));
  }

  async closeDeletionRequest(id: string, status: 'done' | 'withdrawn') {
    this.role('advisor');
    const rows = check(await this.sb.from('deletion_requests').update({ status, closed_at: new Date().toISOString() }).eq('id', id).select('id'));
    if (!rows.length) throw new AccessDenied();
  }

  async requestPasswordReset(email: string) {
    await this.sb.functions.invoke('password-reset', { body: { action: 'request', email } });
  }

  async completePasswordReset(token: string, password: string) {
    if (password.length < 10) throw new Error('Use at least 10 characters.');
    await this.callFunction('password-reset', { action: 'complete', token, password });
  }

  async signIn(email: string, password: string): Promise<Session> {
    const { data, error } = await this.sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error || !data.user) throw new AccessDenied('That email and password do not match an active account.');
    try {
      this.user = await this.loadProfile(data.user.id);
      this.pending = await this.twoStepPending(this.user);
    } catch (e) {
      await this.sb.auth.signOut();
      throw e;
    }
    if (!this.pending) await this.sb.rpc('record_sign_in');
    return this.currentSession()!;
  }

  async signOut() {
    this.user = null;
    this.pending = undefined;
    this.names.clear();
    await this.sb.auth.signOut();
  }

  async lookupInvitation(code: string) {
    const rows = check(await this.sb.rpc('lookup_invitation', { c: code })) as Row[];
    return rows?.[0] ? { email: rows[0].email as string, name: rows[0].name as string } : null;
  }

  private async callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.sb.functions.invoke(name, { body });
    if (error) {
      let msg = 'Something went wrong. Please try again.';
      try {
        const j = await (error as { context?: Response }).context?.json();
        if (j?.error) msg = j.error;
      } catch { /* keep the generic message */ }
      throw new Error(msg);
    }
    return data as T;
  }

  async acceptInvitation(code: string, password: string): Promise<Session> {
    if (password.length < 10) throw new Error('Use at least 10 characters.');
    const { email } = await this.callFunction<{ email: string }>('accept-invite', { code, password });
    return this.signIn(email, password);
  }

  // ---------- family ----------

  async myFamily(): Promise<Family> {
    const u = this.role('family');
    return this.family(u.familyId!);
  }

  async familyMembers(familyId: string): Promise<User[]> {
    this.me();
    const rows = check(await this.sb.from('profiles').select('*').eq('family_id', familyId).eq('role', 'family').order('name'));
    return rows.map(toUser);
  }

  async answers(familyId: string): Promise<Answer[]> {
    const u = this.me();
    if (u.role === 'advisor') return (check(await this.sb.rpc('advisor_answers', { fid: familyId })) as Row[]).map(toAnswer);
    if (u.familyId !== familyId) throw new AccessDenied();
    return check(await this.sb.from('answers').select('*').eq('family_id', familyId)).map(toAnswer);
  }

  async answerCounts(familyId: string): Promise<Record<string, number>> {
    const rows = check(await this.sb.rpc('answer_counts', { fid: familyId })) as Row[];
    return Object.fromEntries(rows.map((r) => [r.user_id, Number(r.answered)]));
  }

  async saveAnswer(questionId: string, text: string, sharedWith: ShareLevel): Promise<Answer> {
    const u = this.role('family');
    const row = { user_id: u.id, family_id: u.familyId, question_id: questionId, text, shared_with: sharedWith, updated_at: new Date().toISOString() };
    return toAnswer(check(await this.sb.from('answers').upsert(row, { onConflict: 'user_id,question_id' }).select().single()));
  }

  async ratings(familyId: string): Promise<Rating[]> {
    this.me();
    return check(await this.sb.from('ratings').select('*').eq('family_id', familyId)).map(toRating);
  }

  async saveRating(area: string, now: number, hope: number): Promise<Rating> {
    const u = this.role('family');
    const clamp = (n: number) => Math.max(1, Math.min(10, Math.round(n)));
    const row = { user_id: u.id, family_id: u.familyId, area, now_score: clamp(now), hope_score: clamp(hope), updated_at: new Date().toISOString() };
    return toRating(check(await this.sb.from('ratings').upsert(row, { onConflict: 'user_id,area' }).select().single()));
  }

  async ratingHistory(familyId: string): Promise<RatingCheckIn[]> {
    this.me();
    const r = await this.sb.from('rating_history').select('*').eq('family_id', familyId).order('on_day');
    // Until 0053 is on this database, the latest ratings are the only check-in.
    if (r.error) return (await this.ratings(familyId)).map((x) => ({ userId: x.userId, familyId: x.familyId, area: x.area, day: x.updatedAt.slice(0, 10), now: x.now, hope: x.hope }));
    return (r.data as Row[]).map((x) => ({ userId: x.user_id, familyId: x.family_id, area: x.area, day: x.on_day, now: x.now_score, hope: x.hope_score }));
  }

  async documents(familyId: string): Promise<Doc[]> {
    this.me();
    return this.toDocs(check(await this.sb.from('documents').select('*').eq('family_id', familyId).order('created_at', { ascending: false })));
  }

  async uploadDocument(title: string, file: FileRef, shareWithFamily: boolean): Promise<Doc> {
    const u = this.role('family');
    if (!title.trim()) throw new Error('Give the document a title.');
    const path = await this.upload(u.familyId!, file);
    const row = {
      family_id: u.familyId, title: title.trim(), kind: 'submission', status: 'submitted', audience: shareWithFamily ? 'family' : 'author',
      author_id: u.id, file_path: path, file_name: file.name, file_type: file.type, file_size: file.size,
    };
    return (await this.toDocs([check(await this.sb.from('documents').insert(row).select().single())]))[0];
  }

  async recordDocumentView(docId: string) {
    check(await this.sb.rpc('record_document_view', { doc: docId }));
  }

  async shareMyDocument(docId: string, share: boolean) {
    check(await this.sb.rpc('share_my_document', { doc: docId, share }));
  }

  async myTravel(): Promise<TravelRequest[]> {
    return (check(await this.sb.rpc('my_travel')) as Row[]).map(toTravel);
  }

  async submitTravel(id: string | null, trip: string, details: TravelDetails): Promise<string> {
    return check(await this.sb.rpc('submit_travel', { req: id, trip_: trip, details_: details })) as string;
  }

  async travelRequests(): Promise<TravelRequest[]> {
    return (check(await this.sb.rpc('travel_requests_ops')) as Row[]).map((r) => ({ ...toTravel(r), familyName: r.family_name, userName: r.user_name, userEmail: r.user_email }));
  }

  async setTravelStatus(id: string, status: TravelStatus, note: string) {
    check(await this.sb.rpc('set_travel_status', { req: id, status_: status, note_: note }));
  }

  async specialists(): Promise<Specialist[]> {
    return (check(await this.sb.rpc('specialist_directory')) as Row[]).map(toSpecialist);
  }

  async saveSpecialist(x: Omit<Specialist, 'id'> & { id?: string }): Promise<string> {
    return check(await this.sb.rpc('save_specialist', { sid: x.id ?? null, name_: x.name, area_: x.area, summary_: x.summary, asked_for_: x.askedFor, location_: x.location,
      website_: x.website, commercial_: x.commercial, checked_on_: x.checkedOn || null, active_: x.active })) as string;
  }

  async requestSpecialist(specialistId: string, need: string, shareJourney: boolean, commercialSeen: string): Promise<string> {
    return check(await this.sb.rpc('request_specialist', { sid: specialistId, need_: need, share_journey_: shareJourney, commercial_seen_: commercialSeen })) as string;
  }

  async specialistRequests(): Promise<SpecialistRequest[]> {
    return (check(await this.sb.rpc('specialist_requests_list')) as Row[]).map(toSpecialistRequest);
  }

  async setSpecialistRequest(id: string, status: SpecialistRequestStatus, note: string) {
    check(await this.sb.rpc('set_specialist_request', { req: id, status_: status, note_: note }));
  }

  async partnerWorkspace(pid?: string): Promise<PartnerWorkspace> {
    const [r] = check(await this.sb.rpc('partner_workspace', { pid: pid ?? null })) as Row[];
    if (!r) throw new Error('Not available.');
    return { partnerId: r.partner_id, partnerName: r.partner_name, opportunity: r.opportunity, agreement: r.agreement ?? [], leadId: r.lead_id ?? undefined, leadName: r.lead_name ?? undefined, updatedAt: r.updated_at ?? undefined };
  }

  async savePartnerWorkspace(pid: string, opportunity: string, agreement: PartnerWorkspace['agreement'], leadId: string | null) {
    check(await this.sb.rpc('save_partner_workspace', { pid, opportunity_: opportunity, agreement_: agreement, lead_: leadId }));
  }

  async partnerPlan(pid?: string): Promise<PartnerPlanItem[]> {
    return (check(await this.sb.rpc('partner_plan', { pid: pid ?? null })) as Row[]).map((r) => ({
      id: r.id, title: r.title, owner: r.owner, due: r.due ?? undefined, doneAt: r.done_at ?? undefined, createdByName: r.created_by_name, createdAt: r.created_at, mine: !!r.mine }));
  }

  async savePartnerPlanItem(id: string | null, pid: string | null, title: string, owner: PartnerPlanItem['owner'], due: string | null): Promise<string> {
    return check(await this.sb.rpc('save_partner_plan_item', { item: id, pid, title_: title, owner_: owner, due_: due || null })) as string;
  }

  async setPartnerPlanDone(id: string, done: boolean) {
    check(await this.sb.rpc('set_partner_plan_done', { item: id, done_: done }));
  }

  async deletePartnerPlanItem(id: string) {
    check(await this.sb.rpc('delete_partner_plan_item', { item: id }));
  }

  async partnerImpact(pid?: string): Promise<PartnerImpact> {
    const [r] = check(await this.sb.rpc('partner_impact', { pid: pid ?? null })) as Row[];
    return { introductions: r.introductions, families: r.families, members: r.members, inStage: r.in_stage ?? {}, lessons: r.lessons, badges: r.badges };
  }

  async partnerDocs(pid?: string): Promise<PartnerDoc[]> {
    return (check(await this.sb.rpc('partner_docs_list', { pid: pid ?? null })) as Row[]).map((r) => ({
      id: r.id, partnerId: r.partner_id, title: r.title, kind: r.kind, body: r.body, published: r.published, createdAt: r.created_at, updatedAt: r.updated_at }));
  }

  async savePartnerDoc(id: string | null, pid: string, title: string, kind: PartnerDocKind, body: string, published: boolean): Promise<string> {
    return check(await this.sb.rpc('save_partner_doc', { doc: id, pid, title_: title, kind_: kind, body_: body, published_: published })) as string;
  }

  async deletePartnerDoc(id: string) {
    check(await this.sb.rpc('delete_partner_doc', { doc: id }));
  }

  async staffPartners(): Promise<StaffPartner[]> {
    return (check(await this.sb.rpc('staff_partners')) as Row[]).map((r) => ({ id: r.id, name: r.name, families: r.families, openItems: r.open_items, leadName: r.lead_name === 'Entruvant' ? undefined : r.lead_name }));
  }

  async giftList(): Promise<CharityGift[]> {
    return (check(await this.sb.rpc('gift_list')) as Row[]).map((r) => ({ id: r.id, charityId: r.charity_id, charityName: r.charity_name, familyId: r.family_id ?? undefined,
      familyName: r.family_name ?? undefined, kind: r.kind, purpose: r.purpose ?? '', giftDate: r.gift_date ?? undefined, status: r.status, named: r.named, updatedAt: r.updated_at }));
  }

  async recordGift(id: string | null, charityId: string, familyId: string, kind: CharityGift['kind'], purpose: string, giftDate: string | null): Promise<string> {
    return check(await this.sb.rpc('record_gift', { gid: id, cid: charityId, fid: familyId, kind_: kind, purpose_: purpose, date_: giftDate || null })) as string;
  }

  async setGiftNamed(id: string, named: boolean) {
    check(await this.sb.rpc('set_gift_named', { gid: id, named_: named }));
  }

  async setGiftStatus(id: string, status: CharityGift['status']) {
    check(await this.sb.rpc('set_gift_status', { gid: id, status_: status }));
  }

  async charityUpdates(): Promise<CharityUpdate[]> {
    return (check(await this.sb.rpc('charity_update_list')) as Row[]).map((r) => ({ id: r.id, charityId: r.charity_id, charityName: r.charity_name, title: r.title, body: r.body, createdAt: r.created_at }));
  }

  async postCharityUpdate(title: string, body: string): Promise<string> {
    return check(await this.sb.rpc('post_charity_update', { title_: title, body_: body })) as string;
  }

  async deleteCharityUpdate(id: string) {
    check(await this.sb.rpc('delete_charity_update', { uid_: id }));
  }

  async volunteerRota(): Promise<VolunteerSlot[]> {
    return (check(await this.sb.rpc('volunteer_rota')) as Row[]).map((r) => ({ id: r.id, charityId: r.charity_id, charityName: r.charity_name, title: r.title, startsAt: r.starts_at,
      endsAt: r.ends_at, place: r.place ?? '', spots: r.spots, details: r.details ?? '', taken: r.taken, mine: !!r.mine, volunteers: r.volunteers ?? undefined }));
  }

  async saveVolunteerSlot(id: string | null, x: { title: string; startsAt: string; endsAt: string; place: string; spots: number; details: string }): Promise<string> {
    return check(await this.sb.rpc('save_volunteer_slot', { sid: id, title_: x.title, starts_: x.startsAt, ends_: x.endsAt, place_: x.place, spots_: x.spots, details_: x.details })) as string;
  }

  async deleteVolunteerSlot(id: string) {
    check(await this.sb.rpc('delete_volunteer_slot', { sid: id }));
  }

  async volunteer(slotId: string, on: boolean) {
    check(await this.sb.rpc('volunteer', { sid: slotId, on_: on }));
  }

  async ddItems(charityId?: string): Promise<DdItem[]> {
    const rows = check(await this.sb.rpc('dd_items', { cid: charityId ?? null })) as Row[];
    const urls = await this.signed(rows.map((r) => r.file_path), 'charity');
    return rows.map((r) => ({
      id: r.id, charityId: r.charity_id, item: r.item, title: r.title, link: r.link ?? '', note: r.note ?? '', status: r.status, reviewNote: r.review_note ?? '', updatedAt: r.updated_at, expiresOn: r.expires_on ?? undefined,
      file: r.file_path ? { name: String(r.file_path).split('/').pop()!.replace(/^[0-9a-f-]{36}-/, ''), type: /\.pdf$/i.test(r.file_path) ? 'application/pdf' : 'application/octet-stream', size: 0, data: urls.get(r.file_path) ?? '' } : undefined,
    }));
  }

  async saveDdItem(id: string | null, item: DdItemKind, title: string, file: FileRef | null, link: string, note: string, expiresOn: string | null): Promise<string> {
    const cid = this.role('charity').charityId;
    if (!cid) throw new Error('Only the charity provides its documents.');
    const path = file ? await this.upload(cid, file, 'charity') : null;
    return check(await this.sb.rpc('save_dd_item', { iid: id, item_: item, title_: title, file_path_: path, link_: link, note_: note, expires_: expiresOn || null })) as string;
  }

  async reviewDdItem(id: string, status: DdItem['status'], note: string) {
    check(await this.sb.rpc('review_dd_item', { iid: id, status_: status, note_: note }));
  }

  async staffCharities(): Promise<StaffCharity[]> {
    return (check(await this.sb.rpc('staff_charities')) as Row[]).map((r) => ({ id: r.id, name: r.name, gifts: r.gifts, families: r.families, toReview: r.to_review, approved: r.approved, awaitingReply: r.awaiting_reply }));
  }

  async charityProfile(charityId?: string): Promise<CharityProfile> {
    const r = (check(await this.sb.rpc('charity_profile', { cid: charityId ?? null })) as Row[])[0];
    if (!r) throw new Error('No such charity.');
    return { charityId: r.charity_id, name: r.name, mission: r.mission, registration: r.registration, website: r.website, causes: r.causes, regions: r.regions,
      contactName: r.contact_name, contactEmail: r.contact_email, approved: r.approved, approvedAt: r.approved_at ?? undefined, updatedAt: r.updated_at ?? undefined };
  }

  async saveCharityProfile(charityId: string | null, p: CharityProfileFields) {
    check(await this.sb.rpc('save_charity_profile', { cid: charityId, mission_: p.mission, registration_: p.registration, website_: p.website, causes_: p.causes,
      regions_: p.regions, contact_name_: p.contactName, contact_email_: p.contactEmail }));
  }

  async approveCharity(charityId: string, on: boolean) {
    check(await this.sb.rpc('approve_charity', { cid: charityId, on_: on }));
  }

  async charityMessages(charityId?: string): Promise<CharityMessage[]> {
    return (check(await this.sb.rpc('charity_thread', { cid: charityId ?? null })) as Row[]).map((r) => ({
      id: r.id, body: r.body, createdAt: r.created_at, author: r.author, fromCharity: r.from_charity, mine: r.mine }));
  }

  async postCharityMessage(charityId: string | null, body: string): Promise<string> {
    return check(await this.sb.rpc('post_charity_message', { cid: charityId, body_: body })) as string;
  }

  async requestCharityReport(charityId: string, title: string, dueOn: string, note: string): Promise<string> {
    return check(await this.sb.rpc('request_charity_report', { cid: charityId, title_: title, due_: dueOn, note_: note })) as string;
  }

  async deleteReportRequest(id: string) {
    check(await this.sb.rpc('delete_report_request', { rid: id }));
  }

  async reportRequests(charityId?: string): Promise<ReportRequest[]> {
    return (check(await this.sb.rpc('report_requests', { cid: charityId ?? null })) as Row[]).map((r) => ({
      id: r.id, charityId: r.charity_id, charityName: r.charity_name, title: r.title, note: r.note, dueOn: r.due_on, createdAt: r.created_at, reportId: r.report_id ?? undefined }));
  }

  async postCharityReport(requestId: string | null, title: string, period: string, summary: string, outcomes: ReportOutcome[], link: string): Promise<string> {
    return check(await this.sb.rpc('post_charity_report', { rid: requestId, title_: title, period_: period, summary_: summary, outcomes_: outcomes, link_: link })) as string;
  }

  async charityReports(): Promise<CharityReport[]> {
    return (check(await this.sb.rpc('charity_report_list')) as Row[]).map((r) => ({
      id: r.id, charityId: r.charity_id, charityName: r.charity_name, requestId: r.request_id ?? undefined, title: r.title, period: r.period, summary: r.summary,
      outcomes: r.outcomes ?? [], link: r.link ?? '', createdAt: r.created_at }));
  }

  async requestVisit(v: VisitRequest): Promise<string> {
    return check(await this.sb.rpc('request_visit', { cid: v.charityId, kind_: v.kind, dates_: v.dates, attendees_: v.attendeeIds, needs_: v.needs, consent_: v.consent, photos_ok_: v.photosOk })) as string;
  }

  async visits(): Promise<GivingVisit[]> {
    return (check(await this.sb.rpc('visit_list')) as Row[]).map((r) => ({
      id: r.id, familyId: r.family_id ?? undefined, familyName: r.family_name, charityId: r.charity_id, charityName: r.charity_name, kind: r.kind, dates: r.dates ?? [],
      attendees: r.attendees ?? [], needs: r.needs, photosOk: r.photos_ok, status: r.status, startsAt: r.starts_at ?? undefined, place: r.place, arrival: r.arrival,
      charityNote: r.charity_note, teamNote: r.team_note, sentToCharity: r.sent_to_charity, createdAt: r.created_at }));
  }

  async sendVisitToCharity(id: string, note: string) { check(await this.sb.rpc('send_visit_to_charity', { vid: id, note_: note })); }
  async respondVisit(id: string, accept: boolean, startsAt: string | null, place: string, arrival: string, note: string) {
    check(await this.sb.rpc('respond_visit', { vid: id, accept_: accept, starts_: startsAt, place_: place, arrival_: arrival, note_: note }));
  }
  async cancelVisit(id: string) { check(await this.sb.rpc('cancel_visit', { vid: id })); }
  async completeVisit(id: string) { check(await this.sb.rpc('complete_visit', { vid: id })); }

  async insightMarks(): Promise<InsightMark[]> {
    return (check(await this.sb.rpc('my_insights')) as Row[]).map((r) => ({ slug: r.slug, readAt: r.read_at ?? undefined, savedAt: r.saved_at ?? undefined }));
  }

  async markInsight(slug: string, read?: boolean, saved?: boolean) {
    check(await this.sb.rpc('mark_insight', { slug_: slug, read_: read ?? null, saved_: saved ?? null }));
  }

  async insightCounts(): Promise<InsightCount[]> {
    return check(await this.sb.rpc('insight_counts')) as InsightCount[];
  }

  async featuredInsight(): Promise<string> {
    return (check(await this.sb.rpc('featured_insight')) as string) ?? '';
  }

  async setFeaturedInsight(slug: string) {
    check(await this.sb.rpc('set_featured_insight', { slug_: slug }));
  }

  async documentFolders(familyId: string): Promise<DocFolder[]> {
    const rows = check(await this.sb.rpc('family_folders', { fid: familyId })) as Row[];
    return rows.map(toFolder);
  }

  async documentHistory(docId: string): Promise<DocVersion[]> {
    const rows = check(await this.sb.rpc('document_history', { doc: docId })) as Row[];
    const urls = await this.signed(rows.map((r) => r.file_path));
    return rows.map((r) => ({
      id: r.id, documentId: r.document_id, version: r.version, title: r.title, kind: r.kind, body: r.body,
      file: this.fileRef(r, urls), publishedAt: r.published_at ?? undefined, replacedAt: r.replaced_at,
    }));
  }

  async saveFolder(f: { id?: string; familyId: string; parentId?: string; name: string }): Promise<DocFolder> {
    this.role('advisor');
    if (!f.name.trim()) throw new Error('Give the folder a name.');
    return toFolder(check(await this.sb.rpc('save_folder', { fid: f.familyId, folder: f.id ?? null, parent: f.parentId ?? null, name_: f.name })) as Row);
  }

  async deleteFolder(folderId: string) {
    this.role('advisor');
    check(await this.sb.rpc('delete_folder', { folder: folderId }));
  }

  async fileDocument(docId: string, folderId: string | null) {
    this.role('advisor');
    check(await this.sb.rpc('file_document', { doc: docId, folder: folderId }));
  }

  async messages(familyId: string, privateTo?: string): Promise<Message[]> {
    const u = this.me();
    if (privateTo && u.role === 'family' && privateTo !== u.id) throw new AccessDenied();
    let q = this.sb.from('messages').select('*').eq('family_id', familyId);
    q = privateTo ? q.eq('private_to', privateTo) : q.is('private_to', null);
    return check(await q.order('at')).map(toMessage);
  }

  async sendMessage(familyId: string, body: string, privateTo?: string): Promise<Message> {
    const u = this.me();
    if (!body.trim()) throw new Error('Write a message first.');
    const row = { family_id: familyId, private_to: privateTo ?? null, from_user_id: u.id, body: body.trim() };
    return toMessage(check(await this.sb.from('messages').insert(row).select().single()));
  }

  async tasks(familyId: string): Promise<Task[]> {
    this.me();
    return check(await this.sb.from('tasks').select(TASK).eq('family_id', familyId)).map(toTask);
  }

  async updateTask(taskId: string, patch: TaskPatch): Promise<Task> {
    this.me();
    const row: Row = {};
    if (patch.title !== undefined) { if (!patch.title.trim()) throw new Error('Give the task a title.'); row.title = patch.title.trim(); }
    if (patch.due !== undefined) row.due = patch.due || null;
    if (patch.assigneeId !== undefined) row.assignee_id = patch.assigneeId || null;
    if (patch.priority !== undefined) row.priority = patch.priority;
    if (patch.notes !== undefined) row.notes = patch.notes;
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.position !== undefined) row.position = patch.position;
    const rows = check(await this.sb.from('tasks').update(row).eq('id', taskId).select(TASK));
    if (!rows.length) throw new AccessDenied('This task belongs to someone else.');
    return toTask(rows[0]);
  }

  async addTaskItem(taskId: string, title: string): Promise<TaskItem> {
    const u = this.me();
    if (!title.trim()) throw new Error('Write the item first.');
    return toItem(check(await this.sb.from('task_items').insert({ task_id: taskId, title: title.trim(), created_by: u.id }).select().single()));
  }

  async setTaskItemDone(itemId: string, done: boolean) {
    this.me();
    const rows = check(await this.sb.from('task_items').update({ done }).eq('id', itemId).select('id'));
    if (!rows.length) throw new AccessDenied('This checklist belongs to someone else’s task.');
  }

  async deleteTaskItem(itemId: string) {
    this.me();
    const rows = check(await this.sb.from('task_items').delete().eq('id', itemId).select('id'));
    if (!rows.length) throw new AccessDenied('Only the person who added this item, or your advisor, can remove it.');
  }

  async taskComments(taskId: string): Promise<TaskComment[]> {
    this.me();
    const rows = check(await this.sb.from('task_comments').select('*, author:profiles(name)').eq('task_id', taskId).order('at'));
    return rows.map((r: Row) => ({ id: r.id, taskId: r.task_id, authorId: r.author_id, authorName: r.author?.name ?? 'Someone', body: r.body, at: r.at }));
  }

  async addTaskComment(taskId: string, body: string): Promise<TaskComment> {
    const u = this.me();
    if (!body.trim()) throw new Error('Write a comment first.');
    const r = check(await this.sb.from('task_comments').insert({ task_id: taskId, author_id: u.id, body: body.trim() }).select().single());
    return { id: r.id, taskId: r.task_id, authorId: r.author_id, authorName: u.name, body: r.body, at: r.at };
  }

  async team(): Promise<TeamMember[]> {
    this.role('advisor');
    const { data, error } = await this.sb.rpc('team');
    if (error) fail(error);
    return ((data ?? []) as Row[]).map((r) => ({
      id: r.id, name: r.name, email: r.email, teamRole: r.team_role ?? undefined, status: r.status, twoStep: r.two_step, lastSignIn: r.last_sign_in ?? undefined,
    }));
  }

  // ---------- B2 Giving: the database decides who sees what ----------

  async givingFamilies(): Promise<Family[]> {
    const u = this.role('advisor');
    return check(await this.sb.from('families').select('*').or(`advisor_id.eq.${u.id},giving_advisor_id.eq.${u.id}`).order('name')).map(toFamily);
  }

  async setGivingAdvisor(familyId: string, userId: string | null) {
    this.role('advisor');
    const rows = check(await this.sb.from('families').update({ giving_advisor_id: userId }).eq('id', familyId).select('id'));
    if (!rows.length) throw new AccessDenied('Only the family’s advisor can choose its Giving advisor.');
  }

  async setTracks(familyId: string, tracks: NonNullable<Family['tracks']>) {
    this.role('advisor');
    const rows = check(await this.sb.from('families').update({ tracks }).eq('id', familyId).select('id'));
    if (!rows.length) throw new AccessDenied('Only the family’s advisor can choose its tracks.');
  }

  async givingStrategies(familyId: string): Promise<GivingStrategy[]> {
    this.me();
    return check(await this.sb.from('giving_strategies').select('*, giving_areas(*)').eq('family_id', familyId).order('version', { ascending: false })).map(toStrategy);
  }

  async saveGivingStrategy(g: { id?: string; familyId: string; title: string; purpose: string; principles: string }): Promise<GivingStrategy> {
    const u = this.role('advisor');
    if (!g.title.trim()) throw new Error('Give the strategy a title.');
    const row = { title: g.title.trim(), purpose: g.purpose, principles: g.principles };
    if (g.id) {
      const rows = check(await this.sb.from('giving_strategies').update(row).eq('id', g.id).select('*, giving_areas(*)'));
      if (!rows.length) throw new AccessDenied('Only a draft can be changed.');
      return toStrategy(rows[0]);
    }
    return toStrategy(check(await this.sb.from('giving_strategies').insert({ ...row, family_id: g.familyId, created_by: u.id }).select('*, giving_areas(*)').single()));
  }

  async saveGivingArea(a: Partial<GivingArea> & Pick<GivingArea, 'strategyId' | 'name'>): Promise<GivingArea> {
    this.role('advisor');
    if (!a.name.trim()) throw new Error('Give the focus area a name.');
    const row: Row = { strategy_id: a.strategyId, name: a.name.trim() };
    if (a.percent !== undefined) row.percent = Math.round(a.percent);
    if (a.description !== undefined) row.description = a.description;
    if (a.champions !== undefined) row.champions = a.champions;
    if (a.organisations !== undefined) row.organisations = a.organisations;
    if (a.success !== undefined) row.success = a.success;
    if (a.nextStep !== undefined) row.next_step = a.nextStep;
    if (a.position !== undefined) row.position = a.position;
    if (a.id) {
      const rows = check(await this.sb.from('giving_areas').update(row).eq('id', a.id).select());
      if (!rows.length) throw new AccessDenied('Only a draft can be changed.');
      return toArea(rows[0]);
    }
    return toArea(check(await this.sb.from('giving_areas').insert({ position: Date.now() % 1e9, ...row }).select().single()));
  }

  async deleteGivingArea(areaId: string) {
    this.role('advisor');
    const rows = check(await this.sb.from('giving_areas').delete().eq('id', areaId).select('id'));
    if (!rows.length) throw new AccessDenied('Only a draft can be changed.');
  }

  async shareGivingStrategy(strategyId: string) {
    this.role('advisor');
    const { error } = await this.sb.rpc('share_giving_strategy', { sid: strategyId });
    if (error) fail(error);
  }

  async finaliseGivingStrategy(strategyId: string) {
    this.role('advisor');
    const { error } = await this.sb.rpc('finalise_giving_strategy', { sid: strategyId });
    if (error) fail(error);
  }

  async newGivingDraft(strategyId: string): Promise<string> {
    this.role('advisor');
    const { data, error } = await this.sb.rpc('new_giving_draft', { sid: strategyId });
    if (error) fail(error);
    return data as string;
  }

  async givingReviews(strategyId: string): Promise<GivingReview[]> {
    this.me();
    return check(await this.sb.from('giving_reviews').select('*').eq('strategy_id', strategyId))
      .map((r: Row) => ({ strategyId: r.strategy_id, userId: r.user_id, decision: r.decision, at: r.at }));
  }

  async reviewGivingStrategy(strategyId: string, decision: GivingReview['decision']) {
    const u = this.role('family');
    check(await this.sb.from('giving_reviews').upsert({ strategy_id: strategyId, user_id: u.id, decision, at: new Date().toISOString() }).select());
  }

  async givingComments(strategyId: string): Promise<GivingComment[]> {
    this.me();
    const rows = check(await this.sb.from('giving_comments').select('*, author:profiles(name)').eq('strategy_id', strategyId).order('at'));
    return rows.map((r: Row) => ({ id: r.id, strategyId: r.strategy_id, authorId: r.author_id, authorName: r.author?.name ?? 'Someone', body: r.body, split: r.split ?? undefined, at: r.at }));
  }

  async addGivingComment(strategyId: string, body: string, split?: Record<string, number>): Promise<GivingComment> {
    const u = this.me();
    if (!body.trim()) throw new Error('Write a comment first.');
    const r = check(await this.sb.from('giving_comments').insert({ strategy_id: strategyId, author_id: u.id, body: body.trim(), split: split ?? null }).select().single());
    return { id: r.id, strategyId: r.strategy_id, authorId: r.author_id, authorName: u.name, body: r.body, split: r.split ?? undefined, at: r.at };
  }

  async ddRequests(familyId?: string): Promise<DDRequest[]> {
    this.me();
    let q = this.sb.from('dd_requests').select('*').order('created_at', { ascending: false });
    if (familyId) q = q.eq('family_id', familyId);
    return check(await q).map(toDD);
  }

  async requestDueDiligence(r: DDNew): Promise<DDRequest> {
    const u = this.role('family');
    if (!r.organisation.trim()) throw new Error('Name the organisation.');
    if (!r.areas.length) throw new Error('Choose at least one area to look into.');
    const row = {
      family_id: u.familyId, requested_by: u.id, organisation: r.organisation.trim(), location: r.location.trim(), website: r.website.trim(),
      considering: r.considering.trim(), areas: r.areas, timing: r.timing, share_with: r.shareWith, note: r.note,
    };
    return toDD(check(await this.sb.from('dd_requests').insert(row).select().single()));
  }

  async updateDueDiligence(ddId: string, patch: DDPatch): Promise<DDRequest> {
    this.me();
    const row: Row = {};
    if (patch.stage !== undefined) row.stage = patch.stage;
    if (patch.due !== undefined) row.due = patch.due || null;
    if (patch.findings !== undefined) row.findings = patch.findings;
    if (patch.view !== undefined) row.view = patch.view;
    if (patch.shareWith !== undefined) row.share_with = patch.shareWith;
    const rows = check(await this.sb.from('dd_requests').update(row).eq('id', ddId).select());
    if (!rows.length) throw new AccessDenied();
    return toDD(rows[0]);
  }

  async allMessages(): Promise<Message[]> {
    this.role('advisor');
    return check(await this.sb.from('messages').select('*').order('at', { ascending: false }).limit(500)).map(toMessage);
  }

  async allTasks(): Promise<Task[]> {
    this.role('advisor');
    return check(await this.sb.from('tasks').select(TASK).order('due', { nullsFirst: false })).map(toTask);
  }

  async setTaskDone(taskId: string, done: boolean): Promise<Task> {
    this.me();
    const rows = check(await this.sb.from('tasks').update({ done }).eq('id', taskId).select(TASK));
    if (!rows.length) throw new AccessDenied('This task belongs to someone else.');
    return toTask(rows[0]);
  }

  async addOwnTask(title: string, due?: string): Promise<Task> {
    const u = this.role('family');
    if (!title.trim()) throw new Error('Give the task a title.');
    const f = await this.myFamily();
    const row = { family_id: f.id, assignee_id: u.id, title: title.trim(), due: due || null, created_by: u.id, stage: f.stage };
    return toTask(check(await this.sb.from('tasks').insert(row).select(TASK).single()));
  }

  async userName(userId: string): Promise<string> {
    const me = this.me();
    if (userId === me.id) return me.name;
    const cached = this.names.get(userId);
    if (cached) return cached;
    const r = maybe(await this.sb.from('profiles').select('name').eq('id', userId).maybeSingle());
    if (!r) throw new AccessDenied();
    this.names.set(userId, r.name);
    return r.name;
  }

  async logUsage(area: UsageArea): Promise<void> {
    if (this.user?.role !== 'family') return;
    await this.sb.rpc('log_usage', { a: area });
  }

  async usage(familyId?: string): Promise<UsageEvent[]> {
    const u = this.role('family', 'advisor');
    let q = this.sb.from('usage_events').select('*').order('at', { ascending: false }).limit(2000);
    q = u.role === 'family' ? q.eq('user_id', u.id) : q.eq('family_id', familyId!);
    return check(await q).map((r: Row) => ({ id: String(r.id), userId: r.user_id, familyId: r.family_id, area: r.area, at: r.at }));
  }

  async notifications(): Promise<PortalNotification[]> {
    if (!this.user) return [];
    return check(await this.sb.from('notifications').select('*').order('at', { ascending: false }).limit(100)).map((r: Row) => ({
      id: String(r.id), kind: r.kind, title: r.title, link: r.link, familyId: r.family_id ?? undefined, at: r.at, read: !!r.read_at, cleared: !!r.cleared_at,
    }));
  }

  async markNotificationsRead(ids?: string[]): Promise<void> {
    check(await this.sb.rpc('mark_notifications_read', { ids: ids ? ids.map(Number) : null }));
  }

  async markNotificationsUnread(ids: string[]): Promise<void> {
    check(await this.sb.rpc('mark_notifications_unread', { ids: ids.map(Number) }));
  }

  async clearNotifications(ids?: string[], on = true): Promise<void> {
    check(await this.sb.rpc('clear_notifications', { ids: ids ? ids.map(Number) : null, on_: on }));
  }

  // ---------- Staff channels (0059): all through the database's functions; the tables are closed.
  async channels(): Promise<Channel[]> {
    if (!this.user || this.user.role !== 'advisor') return [];
    return (check(await this.sb.rpc('my_channels')) ?? []) as Channel[];
  }

  async channelFeed(channelId: string): Promise<ChannelPost[]> {
    return ((check(await this.sb.rpc('channel_feed', { ch: channelId })) ?? []) as ChannelPost[])
      .map((p) => ({ ...p, editedAt: p.editedAt ?? undefined, authorId: p.authorId ?? undefined, reactions: p.reactions ?? [], seenBy: p.seenBy ?? [],
        replies: p.replies.map((r) => ({ ...r, authorId: r.authorId ?? undefined, reactions: r.reactions ?? [] })) }));
  }

  async channelPost(channelId: string, title: string, body: string): Promise<string> {
    return check(await this.sb.rpc('channel_post', { ch: channelId, title_: title, body_: body })) as string;
  }

  async channelReply(postId: string, body: string): Promise<string> {
    return check(await this.sb.rpc('channel_reply', { post: postId, body_: body })) as string;
  }

  async channelEditPost(postId: string, title: string, body: string): Promise<void> {
    check(await this.sb.rpc('channel_edit_post', { post: postId, title_: title, body_: body }));
  }

  async channelDelete(target: { postId?: string; replyId?: string }): Promise<void> {
    check(await this.sb.rpc('channel_delete', { post: target.postId ?? null, reply: target.replyId ?? null }));
  }

  async channelReact(target: { postId?: string; replyId?: string }, emoji: string): Promise<boolean> {
    return !!check(await this.sb.rpc('channel_react', { post: target.postId ?? null, reply: target.replyId ?? null, emoji_: emoji }));
  }

  async channelPin(postId: string, on: boolean): Promise<void> {
    check(await this.sb.rpc('channel_pin', { post: postId, on_: on }));
  }

  async channelSeen(channelId: string, muted?: boolean): Promise<void> {
    check(await this.sb.rpc('channel_seen', { ch: channelId, muted_: muted ?? null }));
  }

  async channelSave(c: { id?: string; name: string; about: string; opsOnly: boolean; archived?: boolean }): Promise<string> {
    return check(await this.sb.rpc('channel_save', { ch: c.id ?? null, name_: c.name, about_: c.about, ops_only: c.opsOnly, archived_: !!c.archived })) as string;
  }

  async emailAlerts(): Promise<boolean> {
    const r = maybe(await this.sb.from('notification_settings').select('email').maybeSingle());
    return r ? !!r.email : true;
  }

  async setEmailAlerts(on: boolean): Promise<void> {
    check(await this.sb.rpc('set_email_alerts', { on_: on }));
  }

  // ---------- Roadmap votes ----------

  async myRoadmapVotes(): Promise<RoadmapVote[]> {
    if (this.user?.role !== 'family') return [];
    return (check(await this.sb.rpc('my_roadmap_votes')) as Row[]).map((r) => ({
      itemId: r.item_id, userId: r.user_id, name: r.name, note: r.note ?? undefined, mine: !!r.mine, at: r.created_at,
    }));
  }

  async roadmapVote(itemId: string, on: boolean, note?: string): Promise<void> {
    check(await this.sb.rpc('roadmap_vote', { item: itemId, on_: on, why: note?.trim() || null }));
  }

  async roadmapVoteList(): Promise<RoadmapVoteRow[]> {
    return (check(await this.sb.rpc('roadmap_vote_list')) as Row[]).map((r) => ({
      itemId: r.item_id, userId: r.user_id, name: r.name, familyId: r.family_id, familyName: r.family_name, isTest: !!r.is_test, note: r.note ?? undefined, at: r.created_at,
    }));
  }

  // ---------- Feature requests ----------

  async submitFeatureRequest(title: string, body?: string): Promise<void> {
    check(await this.sb.rpc('submit_feature_request', { t: title, b: body?.trim() || null }));
  }

  async myFeatureRequests(): Promise<FeatureRequest[]> {
    return (check(await this.sb.rpc('my_feature_requests')) as Row[]).map(fr);
  }

  async featureRequestList(): Promise<FeatureRequestRow[]> {
    return (check(await this.sb.rpc('feature_request_list')) as Row[]).map((r) => ({
      ...fr(r), repliedByName: r.replied_by_name ?? undefined, authorId: r.author_id, authorName: r.author_name, authorRole: r.author_role,
      familyId: r.family_id ?? undefined, orgName: r.org_name, isTest: !!r.is_test,
    }));
  }

  async answerFeatureRequest(id: string, status: RequestStatus, reply?: string, roadmapItem?: string): Promise<void> {
    check(await this.sb.rpc('answer_feature_request', { rid: id, s: status, r: reply?.trim() || null, item: roadmapItem?.trim() || null }));
  }

  // ---------- Community ----------

  async communityOpen(): Promise<boolean> {
    return !!check(await this.sb.rpc('community_open'));
  }

  async myHoursPlan(): Promise<PlanLine[]> {
    return (check(await this.sb.rpc('my_hours_plan')) as Row[]).map((r) => ({
      stage: r.stage, item: r.item, allocated: Number(r.allocated), allocatedMax: r.allocated_max == null ? undefined : Number(r.allocated_max), perYear: r.per_year, note: r.note,
    }));
  }

  async hourLines(familyId: string): Promise<HourLine[]> {
    return (check(await this.sb.rpc('team_hour_lines', { fid: familyId })) as Row[]).map((r) => ({
      id: r.id, stage: r.stage, item: r.item, allocated: Number(r.allocated), allocatedMax: r.allocated_max == null ? undefined : Number(r.allocated_max),
      perYear: r.per_year, note: r.note, position: r.pos, logged: Number(r.logged), billable: Number(r.billable),
    }));
  }

  async saveHourLine(id: string | null, familyId: string, l: PlanLine & { position?: number }) {
    check(await this.sb.rpc('save_hour_line', { lid: id, fid: familyId, x: {
      stage: l.stage, item: l.item, allocated: String(l.allocated), allocated_max: l.allocatedMax == null ? '' : String(l.allocatedMax), per_year: l.perYear, note: l.note, position: l.position == null ? '' : String(l.position) } }));
  }

  async deleteHourLine(id: string) { check(await this.sb.rpc('delete_hour_line', { lid: id })); }

  async applyStandardHours(familyId: string, children: number) { check(await this.sb.rpc('apply_standard_hours', { fid: familyId, children })); }

  async logTime(t: NewTime) {
    check(await this.sb.rpc('log_time', { x: { family_id: t.familyId, line_id: t.lineId ?? '', worked_on: t.workedOn, hours: String(t.hours), billable: t.billable, note: t.note } }));
  }

  async deleteTime(id: string) { check(await this.sb.rpc('delete_time', { tid: id })); }

  async timeEntries(familyId: string): Promise<TimeEntry[]> {
    // 0051 adds source, task and draft; before it is on a database, the 0025 list still works.
    let res = await this.sb.rpc('team_time_entries2', { fid: familyId });
    if (res.error && /function .* does not exist|Could not find the function/i.test(res.error.message)) res = await this.sb.rpc('team_time_entries', { fid: familyId });
    return (check(res) as Row[]).map((r) => ({
      id: r.id, lineId: r.line_id ?? undefined, item: r.item ?? undefined, userId: r.user_id, who: r.who, workedOn: r.worked_on, hours: Number(r.hours),
      billable: r.billable, note: r.note, invoicedAt: r.invoiced_at ?? undefined, invoiceRef: r.invoice_ref ?? undefined,
      source: r.source ?? undefined, taskTitle: r.task_title ?? undefined, inDraft: r.in_draft ?? undefined, editable: r.editable ?? undefined,
    }));
  }

  // ---------- Time tracking (0051)
  async saveTime(id: string | null, t: TimeDraft) {
    return String(check(await this.sb.rpc('save_time', { tid: id, x: {
      family_id: t.familyId ?? '', internal: t.familyId ? '' : t.internal ?? '', line_id: t.lineId ?? '', task_id: t.taskId ?? '', worked_on: t.workedOn,
      hours: t.hours == null ? '' : String(t.hours), billable: t.billable, note: t.note, started_at: t.startedAt ?? '', ended_at: t.endedAt ?? '',
      source: t.source ?? '', connection_id: t.connectionId ?? '', booking_id: t.bookingId ?? '', overtime: !!t.overtime, user_id: t.userId ?? '',
      ...salesFields(t) } })));
  }

  async myTime(from: string, to: string, who?: string): Promise<MyTimeEntry[]> {
    return (check(await this.sb.rpc('my_time', { from_: from, to_: to, who: who ?? null })) as Row[]).map((r) => ({
      id: r.id, familyId: r.family_id ?? undefined, familyName: r.family_name ?? undefined, internal: r.internal ?? undefined, lineId: r.line_id ?? undefined,
      item: r.item ?? undefined, taskId: r.task_id ?? undefined, taskTitle: r.task_title ?? undefined, workedOn: r.worked_on, hours: Number(r.hours),
      billable: r.billable, note: r.note, startedAt: r.started_at ?? undefined, endedAt: r.ended_at ?? undefined, source: r.source,
      invoiced: !!r.invoiced, editable: !!r.editable, overtime: !!r.overtime,
      dealRef: r.deal_ref ?? undefined, dealName: r.deal_name ?? undefined, introId: r.intro_id ?? undefined, introName: r.intro_name ?? undefined, salesStep: r.sales_step ?? undefined,
    }));
  }

  async setDayHours(day: string, t: TimeTarget, hours: number) {
    check(await this.sb.rpc('set_day_hours', { day, fid: t.familyId ?? null, internal_: t.familyId ? null : t.internal ?? null, lid: t.lineId ?? null, hrs: hours }));
  }

  async myTimer(): Promise<RunningTimer | null> {
    const r = (await this.sb.rpc('my_timer')) as Res<Row | null>;
    if (r.error) fail(r.error);
    const x = r.data;
    if (!x) return null;
    return { familyId: x.familyId ?? undefined, familyName: x.familyName ?? undefined, internal: x.internal ?? undefined, lineId: x.lineId ?? undefined,
      item: x.item ?? undefined, taskId: x.taskId ?? undefined, taskTitle: x.taskTitle ?? undefined, billable: !!x.billable, note: x.note ?? '', startedAt: x.startedAt,
      dealRef: x.dealRef ?? undefined, dealName: x.dealName ?? undefined, introId: x.introId ?? undefined, introName: x.introName ?? undefined, salesStep: x.salesStep ?? undefined };
  }

  async startTimer(t: TimeTarget & { taskId?: string; billable?: boolean; note?: string }) {
    check(await this.sb.rpc('start_timer', { x: { family_id: t.familyId ?? '', internal: t.internal ?? '', line_id: t.lineId ?? '', task_id: t.taskId ?? '',
      billable: t.billable ?? true, note: t.note ?? '', ...salesFields(t) } }));
  }

  async stopTimer(note?: string) { return Number(check(await this.sb.rpc('stop_timer', { note_: note ?? null }))); }
  async discardTimer() { check(await this.sb.rpc('discard_timer')); }

  async workLog(day: string): Promise<WorkLog> {
    const x = check(await this.sb.rpc('my_work_log', { day })) as Row;
    return {
      connections: (x.connections ?? []).map((c: Row) => ({ ...c, minutes: Number(c.minutes) })), messages: Number(x.messages ?? 0),
      messageFamilies: x.messageFamilies ?? [], tasksDone: (x.tasksDone ?? []).map((k: Row) => ({ id: k.id, title: k.title, familyName: k.familyName ?? undefined })),
      bookings: (x.bookings ?? []).map((b: Row) => ({ id: b.id, familyId: b.familyId ?? undefined, familyName: b.familyName ?? undefined, internal: b.internal ?? undefined,
        lineId: b.lineId ?? undefined, item: b.item ?? undefined, hours: Number(b.hours), note: b.note ?? '', logged: !!b.logged })),
      documents: x.documents ?? [],
    };
  }

  async submitWeek(weekStart: string) { check(await this.sb.rpc('submit_week', { ws: weekStart })); }
  async decideWeek(userId: string, weekStart: string, approve: boolean, note = '') { check(await this.sb.rpc('decide_week', { who: userId, ws: weekStart, approve, note_: note })); }
  async timesheetWeeks(from: string, to: string): Promise<TimesheetWeek[]> {
    return (check(await this.sb.rpc('timesheet_weeks_list', { from_: from, to_: to })) as Row[]).map((r) => ({
      userId: r.user_id, who: r.who, weekStart: r.week_start, status: r.status, submittedAt: r.submitted_at, note: r.note, hours: Number(r.hours) }));
  }

  async requestTimeOff(r: { kind: TimeOffKind; starts: string; ends: string; halfDay: boolean; note: string }) {
    return String(check(await this.sb.rpc('request_time_off', { x: { kind: r.kind, starts: r.starts, ends: r.ends, half_day: r.halfDay, note: r.note } })));
  }
  async decideTimeOff(id: string, approve: boolean) { check(await this.sb.rpc('decide_time_off', { oid: id, approve })); }
  async cancelTimeOff(id: string) { check(await this.sb.rpc('cancel_time_off', { oid: id })); }
  async timeOff(from: string, to: string): Promise<TimeOff[]> {
    return (check(await this.sb.rpc('time_off_list', { from_: from, to_: to })) as Row[]).map((r) => ({
      id: r.id, userId: r.user_id, who: r.who, kind: r.kind, starts: r.starts, ends: r.ends, halfDay: r.half_day, days: Number(r.days), note: r.note, status: r.status }));
  }
  async leaveBalance(userId?: string): Promise<LeaveBalance | null> {
    const x = (await this.sb.rpc('leave_balance', { who: userId ?? null })) as Res<Row | null>;
    if (x.error) fail(x.error);
    return x.data ? { allowance: Number(x.data.allowance), used: Number(x.data.used), requested: Number(x.data.requested) } : null;
  }

  async utilisation(from: string, to: string): Promise<UtilisationRow[]> {
    return (check(await this.sb.rpc('utilisation', { from_: from, to_: to })) as Row[]).map((r) => ({
      userId: r.user_id, who: r.who, teamRole: r.team_role ?? undefined, capacity: Number(r.capacity), timeOff: Number(r.time_off), worked: Number(r.worked),
      billable: Number(r.billable), familyHours: Number(r.family_hours), firmHours: Number(r.firm_hours) }));
  }
  async utilisationForecast(months: number): Promise<ForecastRow[]> {
    return (check(await this.sb.rpc('utilisation_forecast', { months })) as Row[]).map((r) => ({
      month: r.month, userId: r.user_id, who: r.who, capacity: Number(r.capacity), booked: Number(r.booked), connections: Number(r.connections) }));
  }

  async timePolicy(): Promise<TimePolicy | null> {
    const x = (await this.sb.rpc('time_policy')) as Res<Row | null>;
    if (x.error) fail(x.error);
    const p = x.data;
    if (!p) return null;
    return { lockMode: p.lockMode, lockGraceDays: Number(p.lockGraceDays), lockedBefore: p.lockedBefore ?? undefined, lockDate: p.lockDate ?? undefined,
      maxHoursDay: Number(p.maxHoursDay), allowWeekends: !!p.allowWeekends, requireNote: !!p.requireNote, weekHours: Number(p.weekHours), leaveDays: Number(p.leaveDays),
      utilisationTarget: Number(p.utilisationTarget), overtimeAllowed: !!p.overtimeAllowed,
      people: p.people ? (p.people as Row[]).map((q) => ({ userId: q.userId, name: q.name, weekHours: q.weekHours == null ? undefined : Number(q.weekHours),
        leaveDays: q.leaveDays == null ? undefined : Number(q.leaveDays), tracks: !!q.tracks, overtime: !!q.overtime })) : undefined };
  }
  async saveTimePolicy(p: Omit<TimePolicy, 'people' | 'lockDate' | 'overtimeAllowed'>) {
    check(await this.sb.rpc('save_time_policy', { x: { ...p, lockedBefore: p.lockedBefore ?? '' } }));
  }
  async saveTimePerson(userId: string, p: Omit<TimePerson, 'userId' | 'name'>) {
    check(await this.sb.rpc('save_time_person', { who: userId, x: { weekHours: p.weekHours == null ? '' : String(p.weekHours),
      leaveDays: p.leaveDays == null ? '' : String(p.leaveDays), tracks: p.tracks, overtime: p.overtime } }));
  }

  async createInvoiceDraft(familyId: string, from: string, to: string) { return String(check(await this.sb.rpc('create_invoice_draft', { fid: familyId, from_: from, to_: to }))); }
  async invoiceEntry(invoiceId: string, entryId: string, include: boolean) { check(await this.sb.rpc('invoice_entry', { iid: invoiceId, tid: entryId, include })); }
  async issueInvoice(invoiceId: string, ref: string, note: string) { check(await this.sb.rpc('issue_invoice', { iid: invoiceId, ref_: ref, note_: note })); }
  async deleteInvoiceDraft(invoiceId: string) { check(await this.sb.rpc('delete_invoice_draft', { iid: invoiceId })); }
  async invoices(familyId?: string): Promise<InvoiceRow[]> {
    return (check(await this.sb.rpc('invoices_list', { fid: familyId ?? null })) as Row[]).map((r) => ({
      id: r.id, familyId: r.family_id, familyName: r.family_name, periodFrom: r.period_from, periodTo: r.period_to, status: r.status, ref: r.ref ?? undefined,
      note: r.note, createdAt: r.created_at, issuedAt: r.issued_at ?? undefined, hours: Number(r.hours), entries: Number(r.entries),
      currency: r.currency ?? undefined, amount: r.amount === undefined || r.amount === null ? undefined : Number(r.amount), dueOn: r.due_on ?? undefined,
      paidAt: r.paid_at ?? undefined, paidRef: r.paid_ref ?? undefined }));
  }
  async invoiceLines(invoiceId: string): Promise<InvoiceLine[]> {
    return (check(await this.sb.rpc('invoice_lines', { iid: invoiceId })) as Row[]).map((r) => ({
      id: r.id, included: r.included, workedOn: r.worked_on, who: r.who, stage: r.stage ?? undefined, item: r.item ?? undefined, hours: Number(r.hours), note: r.note }));
  }

  async saveBooking(id: string | null, b: BookingDraft) {
    return String(check(await this.sb.rpc('save_booking', { bid: id, x: { user_id: b.userId ?? '', family_id: b.familyId ?? '', internal: b.internal ?? '',
      line_id: b.lineId ?? '', starts: b.starts, ends: b.ends, hours_day: String(b.hoursDay), note: b.note } })));
  }
  async deleteBooking(id: string) { check(await this.sb.rpc('delete_booking', { bid: id })); }
  async bookings(from: string, to: string): Promise<Booking[]> {
    return (check(await this.sb.rpc('bookings_list', { from_: from, to_: to })) as Row[]).map((r) => ({
      id: r.id, userId: r.user_id, who: r.who, familyId: r.family_id ?? undefined, familyName: r.family_name ?? undefined, internal: r.internal ?? undefined,
      lineId: r.line_id ?? undefined, item: r.item ?? undefined, starts: r.starts, ends: r.ends, hoursDay: Number(r.hours_day), note: r.note, mine: !!r.mine }));
  }

  async hoursBudgets(): Promise<HoursBudget[]> {
    return (check(await this.sb.rpc('hours_budgets')) as Row[]).map((r) => ({
      familyId: r.family_id, familyName: r.family_name, stage: r.stage, allocated: Number(r.allocated), allocatedMax: Number(r.allocated_max), yearly: Number(r.yearly),
      used: Number(r.used), usedThisYear: Number(r.used_this_year), unbilled: Number(r.unbilled), inDraft: Number(r.in_draft) }));
  }
  async salesTime(from: string, to: string): Promise<SalesTimeRow[]> {
    const r = (await this.sb.rpc('sales_time', { from_: from, to_: to })) as Res<Row[]>;
    if (r.error) { if (/sales_time/.test(r.error.message ?? '')) return []; fail(r.error); } // 0054 not applied yet
    return (r.data ?? []).map((x) => ({
      dealRef: x.deal_ref ?? undefined, dealName: x.deal_name ?? undefined, introId: x.intro_id ?? undefined, introName: x.intro_name ?? undefined,
      introStatus: x.intro_status ?? undefined, hours: Number(x.hours), steps: Object.fromEntries(Object.entries(x.steps ?? {}).map(([k, v]) => [k, Number(v)])),
      people: x.people ?? [], firstDay: x.first_day, lastDay: x.last_day, entries: Number(x.entries),
    }));
  }

  async timeByPerson(from: string, to: string): Promise<TimeByPerson[]> {
    return (check(await this.sb.rpc('time_by_person', { from_: from, to_: to })) as Row[]).map((r) => ({
      userId: r.user_id, who: r.who, familyId: r.family_id ?? undefined, familyName: r.family_name ?? undefined, internal: r.internal ?? undefined,
      worked: Number(r.worked), billable: Number(r.billable), overtime: Number(r.overtime) }));
  }

  async hoursSummary(): Promise<HoursSummaryRow[]> {
    return (check(await this.sb.rpc('hours_summary')) as Row[]).map((r) => ({
      familyId: r.family_id, familyName: r.family_name, stage: r.stage, allocated: Number(r.allocated), allocatedMax: Number(r.allocated_max),
      logged: Number(r.logged), unbilled: Number(r.unbilled), lastWorked: r.last_worked ?? undefined,
    }));
  }

  async markInvoiced(familyId: string, upto: string, ref: string) {
    return Number(check(await this.sb.rpc('mark_invoiced', { fid: familyId, upto, ref })));
  }

  async myCalendar(): Promise<CalendarEvent[]> {
    return (check(await this.sb.rpc('my_calendar')) as Row[]).map((r) => ({
      id: r.id, kind: r.kind, title: r.title, starts: r.starts, ends: r.ends ?? undefined, place: r.place, dateStatus: r.date_status,
      summary: r.summary, replyBy: r.reply_by ?? undefined, mine: !!r.mine, familiesGoing: Number(r.families_going ?? 0),
      replies: ((r.replies ?? []) as Row[]).map((x) => ({ userId: x.user_id, name: x.name, going: x.going })),
    }));
  }

  async replyEvent(eventId: string, going: boolean | null) {
    check(await this.sb.rpc('reply_event', { eid: eventId, going_: going }));
  }

  async addFamilyEvent(title: string, starts: string, ends?: string, place = '', note = '') {
    check(await this.sb.rpc('add_family_event', { t: title, s: starts, e_: ends || null, pl: place, note }));
  }

  async deleteEvent(eventId: string) {
    check(await this.sb.rpc('delete_event', { eid: eventId }));
  }

  async teamDashboard(): Promise<import('./types').TeamDashboard> {
    const r = check(await this.sb.rpc('team_dashboard')) as import('./types').TeamDashboard;
    return { ...r, hours: r.hours ? { loggedThisWeek: Number(r.hours.loggedThisWeek), billableNotInvoiced: Number(r.hours.billableNotInvoiced) } : null };
  }

  async teamEvents(): Promise<TeamEvent[]> {
    return (check(await this.sb.rpc('team_events')) as Row[]).map((r) => ({
      id: r.id, kind: r.kind, title: r.title, starts: r.starts, ends: r.ends ?? undefined, place: r.place, dateStatus: r.date_status,
      summary: r.summary, replyBy: r.reply_by ?? undefined, familyId: r.family_id ?? undefined, familyName: r.family_name ?? undefined,
      published: r.published, tier: r.tier ?? undefined, room: r.room ?? undefined, access: r.access, cost: r.cost, lead: r.lead, notes: r.notes,
      going: Number(r.going), notGoing: Number(r.not_going),
    }));
  }

  async eventReplies(eventId: string): Promise<EventReplyRow[]> {
    return (check(await this.sb.rpc('event_reply_list', { eid: eventId })) as Row[]).map((r) => ({
      familyName: r.family_name, name: r.name, going: r.going, updatedAt: r.updated_at,
    }));
  }

  async saveEvent(id: string | null, e: EventDraft) {
    const x = {
      kind: e.kind, title: e.title, starts: e.starts, ends: e.ends ?? '', place: e.place ?? '', date_status: e.dateStatus ?? 'confirmed',
      summary: e.summary ?? '', reply_by: e.replyBy ?? '', family_id: e.familyId ?? '', tier: e.tier ? String(e.tier) : '', room: e.room ?? '',
      access: e.access ?? '', cost: e.cost ?? '', lead: e.lead ?? '', notes: e.notes ?? '',
    };
    check(await this.sb.rpc('save_event', { eid: id, x }));
  }

  async publishEvent(id: string, on: boolean) {
    check(await this.sb.rpc('publish_event', { eid: id, on_: on }));
  }

  async communityFeed(): Promise<CommunityPost[]> {
    return (check(await this.sb.rpc('community_feed')) as Row[]).map((r) => ({
      id: r.id, topic: r.topic, audience: r.audience, title: r.title, body: r.body, status: r.status, createdAt: r.created_at,
      author: r.author, mine: r.mine, replies: r.replies, familyName: r.family_name ?? undefined, reviewNote: r.review_note ?? undefined,
    }));
  }

  async communityReplies(postId: string): Promise<CommunityReply[]> {
    return (check(await this.sb.rpc('community_replies_of', { pid: postId })) as Row[]).map((r) => ({
      id: r.id, body: r.body, status: r.status, createdAt: r.created_at, author: r.author, mine: r.mine, reviewNote: r.review_note ?? undefined,
    }));
  }

  async communityPost(p: NewCommunityPost): Promise<void> {
    check(await this.sb.rpc('community_post', { t: p.title, b: p.body, tp: p.topic, aud: p.audience, anon: p.anonymous }));
  }

  async communityReply(postId: string, body: string, anonymous: boolean): Promise<void> {
    check(await this.sb.rpc('community_reply', { pid: postId, b: body, anon: anonymous }));
  }

  async communityReport(kind: 'post' | 'reply', id: string, reason: string): Promise<void> {
    check(await this.sb.rpc('community_report', { kind, rid: id, reason }));
  }

  async communityWithdraw(kind: 'post' | 'reply', id: string): Promise<void> {
    check(await this.sb.rpc('community_withdraw', { kind, rid: id }));
  }

  async communityQueue(): Promise<CommunityQueueItem[]> {
    return (check(await this.sb.rpc('community_queue')) as Row[]).map((r) => ({
      kind: r.kind, id: r.id, postId: r.post_id, title: r.title, body: r.body, author: r.author, familyName: r.family_name ?? undefined,
      createdAt: r.created_at, reports: r.reports, reportReasons: r.report_reasons ?? undefined,
    }));
  }

  async communityModerate(kind: 'post' | 'reply', id: string, decision: 'approved' | 'declined', note?: string): Promise<void> {
    check(await this.sb.rpc('community_moderate', { kind, rid: id, decision, note: note ?? null }));
  }

  // ---------- Admin console ----------

  async adminFamilies(): Promise<AdminFamily[]> {
    return (check(await this.sb.rpc('admin_families')) as Row[]).map((r) => ({
      id: r.id, name: r.name, stage: r.stage, advisorId: r.advisor_id, advisorName: r.advisor_name ?? undefined, givingAdvisorId: r.giving_advisor_id ?? undefined,
      partnerId: r.partner_id ?? undefined, partnerName: r.partner_name ?? undefined, createdAt: r.created_at, members: r.members,
      activeMembers: r.active_members, lastActive: r.last_active ?? undefined, isTest: r.is_test,
    }));
  }

  async adminPeople(): Promise<AdminPerson[]> {
    return (check(await this.sb.rpc('admin_people')) as Row[]).map((r) => ({
      id: r.id, name: r.name, email: r.email, role: r.role, status: r.status, teamRole: r.team_role ?? undefined, relation: r.relation ?? undefined,
      familyId: r.family_id ?? undefined, familyName: r.family_name ?? undefined, partnerName: r.partner_name ?? undefined,
      charityName: r.charity_name ?? undefined, lastSignIn: r.last_sign_in ?? undefined,
      twoStep: r.two_step ?? undefined, expensesDeputy: r.expenses_deputy ?? undefined, invitedAt: r.invited_at ?? undefined,
    }));
  }

  async adminOrgs(): Promise<AdminOrg[]> {
    return (check(await this.sb.rpc('admin_orgs')) as Row[]).map((r) => ({ kind: r.kind, id: r.id, name: r.name, people: r.people, families: r.families }));
  }

  async adminAudit(): Promise<AdminAuditRow[]> {
    return (check(await this.sb.rpc('admin_audit', { max_rows: 500 })) as Row[]).map((r) => ({
      at: r.at, source: r.source, actorName: r.actor_name ?? undefined, action: r.action, familyName: r.family_name ?? undefined, target: r.target ?? undefined,
    }));
  }

  async adminSetTeamRole(userId: string, role: TeamRole): Promise<void> {
    check(await this.sb.rpc('admin_set_team_role', { uid: userId, r: role }));
  }

  async adminSetExpensesDeputy(userId: string, on: boolean): Promise<void> {
    check(await this.sb.rpc('admin_set_expenses_deputy', { uid: userId, on_: on }));
  }

  async adminOverview(): Promise<AdminOverview> {
    const res = await this.sb.rpc('admin_overview');
    if (res.error && /admin_overview/.test(res.error.message)) throw new Error('This page needs the database update for the admin console (0057), which has not been applied yet.');
    const r = check(res) as Row;
    return {
      invited: (r.invited ?? []).map((x: Row) => ({ id: x.id, name: x.name, role: x.role, familyName: x.family_name ?? undefined, invitedAt: x.invited_at ?? undefined })),
      staffWithoutTwoStep: r.staff_without_two_step ?? [],
      deletionRequests: (r.deletion_requests ?? []).map((x: Row) => ({ id: x.id, requesterName: x.requester_name, familyId: x.family_id ?? undefined, familyName: x.family_name ?? undefined, scope: x.scope, createdAt: x.created_at })),
      familiesNobodyIn: r.families_nobody_in ?? [],
      expensesWaiting: Number(r.expenses_waiting ?? 0), expensesToPay: Number(r.expenses_to_pay ?? 0), opsClaimsWaiting: Number(r.ops_claims_waiting ?? 0),
      deputy: r.deputy ?? undefined, opsLeads: Number(r.ops_leads ?? 0), feedbackNew: Number(r.feedback_new ?? 0),
      switchedOff: Number(r.switched_off ?? 0), quietFamilyMembers: Number(r.quiet_family_members ?? 0),
    };
  }

  async adminAuditBetween(from: string, to: string): Promise<AdminAuditRow[]> {
    const res = await this.sb.rpc('admin_audit_between', { from_: from, to_: to });
    if (res.error && /admin_audit_between/.test(res.error.message)) {
      // Before 0057: the newest 2,000 entries, cut to the dates asked for.
      const end = new Date(new Date(`${to}T00:00:00`).getTime() + 86_400_000).toISOString(), start = new Date(`${from}T00:00:00`).toISOString();
      return (check(await this.sb.rpc('admin_audit', { max_rows: 2000 })) as Row[]).filter((r) => r.at >= start && r.at < end).map((r) => ({
        at: r.at, source: r.source, actorName: r.actor_name ?? undefined, action: r.action, familyName: r.family_name ?? undefined, target: r.target ?? undefined,
      }));
    }
    return (check(res) as Row[]).map((r) => ({
      at: r.at, source: r.source, actorName: r.actor_name ?? undefined, action: r.action, familyName: r.family_name ?? undefined, target: r.target ?? undefined,
    }));
  }

  async adminSetAdvisor(familyId: string, userId: string): Promise<void> {
    check(await this.sb.rpc('admin_set_advisor', { fid: familyId, uid: userId }));
  }

  async adminSetStage(familyId: string, stage: Stage): Promise<void> {
    check(await this.sb.rpc('admin_set_stage', { fid: familyId, s: stage }));
  }

  async adminSetAccount(userId: string, on: boolean): Promise<void> {
    check(await this.sb.rpc('admin_set_account', { uid: userId, on_: on }));
  }

  async adminSaveOrg(kind: 'partner' | 'charity', id: string | null, name: string): Promise<void> {
    check(await this.sb.rpc('admin_save_org', { kind, oid: id, nm: name }));
  }

  async adminDeleteTestFamily(familyId: string): Promise<void> {
    check(await this.sb.rpc('admin_delete_test_family', { fid: familyId }));
  }

  async setCommunityOpen(on: boolean): Promise<void> {
    check(await this.sb.rpc('admin_set_community_open', { on_: on }));
  }

  async accessLog(): Promise<AuditEvent[]> {
    const u = this.role('family');
    return check(await this.sb.from('audit_events').select('*').eq('family_id', u.familyId!).order('at', { ascending: false })).map(toAudit);
  }

  // ---------- Academy ----------

  async courses(): Promise<Course[]> {
    this.role('family', 'advisor');
    return check(await this.sb.from('courses').select('*')).map(toCourse).sort((a, b) => stageIndex(a.stage) - stageIndex(b.stage) || (a.position ?? 0) - (b.position ?? 0));
  }

  async lessons(courseId: string): Promise<Lesson[]> {
    this.role('family', 'advisor');
    const c = maybe(await this.sb.from('courses').select('id').eq('id', courseId).maybeSingle());
    if (!c) throw new AccessDenied('This course opens later in your journey.');
    return check(await this.sb.from('lessons').select('*').eq('course_id', courseId).order('ord')).map(toLesson);
  }

  async progress(familyId: string): Promise<LessonProgress[]> {
    this.me();
    const rows = check(await this.sb.from('lesson_progress').select('*').eq('family_id', familyId));
    const urls = await this.signed(rows.map((r) => r.file_path));
    return rows.map((r) => ({
      userId: r.user_id, familyId: r.family_id, lessonId: r.lesson_id, completedAt: r.completed_at,
      response: r.response ?? undefined, file: this.fileRef(r, urls),
    }));
  }

  async completeLesson(lessonId: string, response?: string, file?: FileRef): Promise<LessonProgress> {
    const u = this.role('family');
    const l = maybe(await this.sb.from('lessons').select('kind').eq('id', lessonId).maybeSingle());
    if (!l) throw new AccessDenied();
    if (l.kind === 'assignment' && !response?.trim() && !file) throw new Error('Write a response or attach a file.');
    const fileCols = file
      ? { file_path: await this.upload(u.familyId!, file), file_name: file.name, file_type: file.type, file_size: file.size }
      : {};
    const row: Row = { user_id: u.id, family_id: u.familyId, lesson_id: lessonId, completed_at: new Date().toISOString(), response: response ?? null, ...fileCols };
    check(await this.sb.from('lesson_progress').upsert(row, { onConflict: 'user_id,lesson_id' }));
    return { userId: u.id, familyId: u.familyId!, lessonId, completedAt: row.completed_at, response, file };
  }

  async myCourse(courseId: string): Promise<MyCourse> {
    this.role('family');
    return check(await this.sb.rpc('my_course', { cid: courseId })) as MyCourse;
  }

  async lastLesson() {
    if (this.me().role !== 'family') return null;
    const r = check(await this.sb.rpc('my_last_lesson'))[0];
    return r ? { lessonId: r.lesson_id, courseId: r.course_id, seconds: r.seconds, at: r.at } : null;
  }

  async touchLesson(lessonId: string, seconds = 0): Promise<void> {
    if (this.me().role !== 'family') return;
    check(await this.sb.rpc('touch_lesson', { lid: lessonId, secs: Math.max(0, Math.round(seconds)) }));
  }

  async saveLessonNote(lessonId: string, body: string): Promise<void> {
    this.me();
    check(await this.sb.rpc('save_lesson_note', { lid: lessonId, body }));
  }

  async addLessonComment(lessonId: string, body: string, familyId?: string): Promise<void> {
    this.role('family', 'advisor');
    if (!body.trim()) throw new Error('Write something first.');
    check(await this.sb.rpc('add_lesson_comment', { lid: lessonId, body, fid: familyId ?? null }));
  }

  async deleteLessonComment(id: string): Promise<void> {
    this.me();
    check(await this.sb.rpc('delete_lesson_comment', { id_: id }));
  }

  async submitQuiz(lessonId: string, choices: number[]): Promise<QuizResult> {
    this.role('family');
    return check(await this.sb.rpc('submit_quiz', { lid: lessonId, choices })) as QuizResult;
  }

  // ---------- advisor ----------

  async myFamilies(): Promise<Family[]> {
    const u = this.role('advisor');
    return check(await this.sb.from('families').select('*').eq('advisor_id', u.id).order('name')).map(toFamily);
  }

  async family(familyId: string): Promise<Family> {
    this.me();
    const r = maybe(await this.sb.from('families').select('*').eq('id', familyId).maybeSingle());
    if (!r) throw new AccessDenied();
    return toFamily(r);
  }

  async createFamily(name: string): Promise<Family> {
    const u = this.role('advisor');
    if (!name.trim()) throw new Error('Give the family a name.');
    return toFamily(check(await this.sb.from('families').insert({ name: name.trim(), advisor_id: u.id }).select().single()));
  }

  async setStage(familyId: string, stage: Stage): Promise<Family> {
    this.role('advisor');
    const rows = check(await this.sb.from('families').update({ stage }).eq('id', familyId).select());
    if (!rows.length) throw new AccessDenied();
    return toFamily(rows[0]);
  }

  async inviteMember(familyId: string, name: string, email: string, relation: string): Promise<Invitation> {
    this.role('advisor');
    if (!name.trim() || !EMAIL.test(email.trim())) throw new Error('Enter a name and a valid email.');
    return this.callFunction<Invitation>('invite-member', { familyId, name, email, relation });
  }

  async invitations(familyId: string) {
    this.role('advisor');
    const rows = check(await this.sb.from('invitations').select('*, user:profiles!inner(*)').eq('user.family_id', familyId));
    return rows.map((r: Row) => ({ ...toInvitation(r), user: toUser(r.user) }));
  }

  async saveDocument(doc: Partial<Doc> & { familyId: string; title: string; body: string; kind: Doc['kind'] }): Promise<Doc> {
    const u = this.role('advisor');
    const newFile = doc.file && doc.file.data.startsWith('data:') ? doc.file : undefined;
    const fileCols = newFile
      ? { file_path: await this.upload(doc.familyId, newFile), file_name: newFile.name, file_type: newFile.type, file_size: newFile.size }
      : {};
    const fields = { title: doc.title, body: doc.body, kind: doc.kind, for_user_id: doc.forUserId ?? null, ...fileCols, ...(doc.folderId !== undefined ? { folder_id: doc.folderId || null } : {}) };
    const res = doc.id
      ? await this.sb.from('documents').update(fields).eq('id', doc.id).eq('family_id', doc.familyId).select()
      : await this.sb.from('documents').insert({ ...fields, family_id: doc.familyId, status: 'draft', audience: 'family', author_id: u.id }).select();
    const rows = check(res);
    if (!rows.length) throw new AccessDenied();
    return (await this.toDocs(rows))[0];
  }

  async publishDocument(docId: string): Promise<Doc> {
    this.role('advisor');
    const rows = check(await this.sb.from('documents').update({ status: 'published', published_at: new Date().toISOString() })
      .eq('id', docId).eq('status', 'draft').select());
    if (!rows.length) throw new Error('Only drafts can be published.');
    return (await this.toDocs(rows))[0];
  }

  async addTask(familyId: string, title: string, assigneeId?: string, due?: string, priority: TaskPriority = 'normal'): Promise<Task> {
    const u = this.role('advisor');
    if (!title.trim()) throw new Error('Give the task a title.');
    const f = await this.family(familyId);
    const row = { family_id: familyId, title: title.trim(), assignee_id: assigneeId || null, due: due || null, created_by: u.id, stage: f.stage, priority };
    return toTask(check(await this.sb.from('tasks').insert(row).select(TASK).single()));
  }

  async createTask(t: NewTask): Promise<Task> {
    const u = this.role('advisor');
    if (!t.title.trim()) throw new Error('Give the task a title.');
    const stage = t.familyId ? t.stage ?? (await this.family(t.familyId)).stage : null;
    const row = {
      family_id: t.familyId || null, title: t.title.trim(), notes: t.notes?.trim() ?? '', assignee_id: t.assigneeId || null, due: t.due || null,
      created_by: u.id, stage, priority: t.priority ?? 'normal', visibility: t.familyId ? t.visibility : 'team', email_assignee: !!t.emailAssignee,
    };
    return toTask(check(await this.sb.from('tasks').insert(row).select(TASK).single()));
  }

  async activity(familyId: string): Promise<AuditEvent[]> {
    this.role('advisor');
    return check(await this.sb.from('audit_events').select('*').eq('family_id', familyId).order('at', { ascending: false })).map(toAudit);
  }

  async saveCourse(c: Partial<Course> & Pick<Course, 'title' | 'summary' | 'stage'>): Promise<Course> {
    this.role('advisor');
    if (!c.title.trim()) throw new Error('Give the course a title.');
    const row = {
      ...(c.id ? { id: c.id } : {}), title: c.title.trim(), summary: c.summary, stage: c.stage,
      ...(c.format ? { format: c.format } : {}), ...(c.outcomes !== undefined ? { outcomes: c.outcomes } : {}),
    };
    return toCourse(check(await this.sb.from('courses').upsert(row).select().single()));
  }

  async saveLesson(l: Partial<Lesson> & Pick<Lesson, 'courseId' | 'title' | 'kind' | 'body'>): Promise<Lesson> {
    this.role('advisor');
    if (!l.title.trim()) throw new Error('Give the lesson a title.');
    let ord = l.order;
    if (!l.id) {
      const last = check(await this.sb.from('lessons').select('ord').eq('course_id', l.courseId).order('ord', { ascending: false }).limit(1));
      ord = (last[0]?.ord ?? 0) + 1;
    }
    const row: Row = {
      ...(l.id ? { id: l.id } : { ord }), course_id: l.courseId, title: l.title.trim(), kind: l.kind, body: l.body,
      video_url: l.videoUrl || null, minutes: l.minutes || null,
      section: (l.section ?? '').trim(), resources: cleanResources(l.resources), quiz: cleanQuiz(l.quiz, l.kind), pass_mark: l.kind === 'quiz' ? l.passMark ?? null : null,
    };
    return toLesson(check(await this.sb.from('lessons').upsert(row).select().single()));
  }

  async deleteLesson(id: string): Promise<void> {
    this.role('advisor');
    check(await this.sb.from('lessons').delete().eq('id', id));
  }

  async moveLesson(id: string, dir: -1 | 1): Promise<void> {
    this.role('advisor');
    const me = maybe(await this.sb.from('lessons').select('id, course_id, ord').eq('id', id).maybeSingle());
    if (!me) throw new AccessDenied();
    const all = check(await this.sb.from('lessons').select('id, ord').eq('course_id', me.course_id).order('ord'));
    const i = all.findIndex((x) => x.id === id);
    const j = i + dir;
    if (j < 0 || j >= all.length) return;
    // Renumber the whole course so equal or missing numbers never get stuck.
    [all[i], all[j]] = [all[j], all[i]];
    for (const [k, x] of all.entries()) if (x.ord !== k + 1) check(await this.sb.from('lessons').update({ ord: k + 1 }).eq('id', x.id));
  }

  async quizKey(lessonId: string): Promise<number[]> {
    this.role('advisor');
    return (check(await this.sb.rpc('quiz_key', { lid: lessonId })) as number[] | null) ?? [];
  }

  async saveQuizKey(lessonId: string, answers: number[]): Promise<void> {
    this.role('advisor');
    check(await this.sb.rpc('save_quiz_key', { lid: lessonId, answers }));
  }

  async giveFeedback(userId: string, lessonId: string, body: string): Promise<void> {
    this.role('advisor');
    if (!body.trim()) throw new Error('Write your feedback first.');
    check(await this.sb.rpc('give_feedback', { uid: userId, lid: lessonId, body }));
  }

  async teamAcademy(familyId: string): Promise<TeamAcademy> {
    this.role('advisor');
    return check(await this.sb.rpc('team_academy', { fid: familyId })) as TeamAcademy;
  }

  async memberProfile(userId: string): Promise<MemberProfile> {
    this.me();
    const r = check(await this.sb.rpc('member_profile', { uid: userId })) as MemberProfile & { relation: string | null; public: boolean | null };
    return { ...r, relation: r.relation ?? undefined, public: r.public ?? undefined };
  }

  async saveMyProfile(about: string, isPublic: boolean): Promise<void> {
    this.role('family');
    if (about.trim().length > 280) throw new Error('Keep it to 280 characters.');
    check(await this.sb.rpc('save_my_profile', { about_: about.trim(), public_: isPublic }));
  }

  async profileCard(userId: string): Promise<ProfileCard> {
    this.me();
    const r = check(await this.sb.rpc('profile_card', { uid: userId })) as Row;
    const urls = await this.signed([r.photoPath], 'avatars');
    const u = <T,>(v: T | null) => v ?? undefined;
    return { ...r, teamRole: u(r.teamRole), relation: u(r.relation), email: u(r.email), statusUntil: u(r.statusUntil), public: u(r.public),
      org: u(r.org), familyId: u(r.familyId), advises: u(r.advises), openTasks: u(r.openTasks), photo: r.photoPath ? urls.get(r.photoPath) : undefined,
      pronunciation: r.pronunciation ?? '', languages: r.languages ?? [], expertise: r.expertise ?? [], linkedin: r.linkedin ?? '', workDays: r.workDays ?? [],
      startDate: u(r.startDate), reportsTo: u(r.reportsTo), workStart: u(r.workStart), workEnd: u(r.workEnd) } as ProfileCard;
  }

  async saveMyCard(card: ProfileCardFields): Promise<void> {
    this.me();
    if (card.about.trim().length > 280) throw new Error('Keep the line about you to 280 characters.');
    if (card.linkedin.trim() && !LINKEDIN.test(card.linkedin.trim())) throw new Error('Use the address of a LinkedIn profile, like https://www.linkedin.com/in/your-name');
    check(await this.sb.rpc('save_my_card', { card: { ...card, statusUntil: card.status.trim() ? card.statusUntil ?? '' : '',
      startDate: card.startDate ?? '', reportsTo: card.reportsTo ?? '', workStart: card.workStart ?? '', workEnd: card.workEnd ?? '', linkedin: card.linkedin.trim() } }));
  }

  async teamPeople(): Promise<{ id: string; name: string }[]> {
    this.me();
    return check(await this.sb.rpc('team_people')) as { id: string; name: string }[];
  }

  async setMyPhoto(jpegDataUrl: string | null): Promise<void> {
    const me = this.me();
    if (!jpegDataUrl) { check(await this.sb.rpc('set_my_photo', { path: null })); this.photoCache.clear(); return; }
    if (!jpegDataUrl.startsWith('data:image/jpeg') || jpegDataUrl.length > 400_000) throw new Error('That photograph could not be used.');
    const path = `${me.id}/${uuid()}.jpg`;
    check(await this.sb.storage.from('avatars').upload(path, dataUrlToBlob(jpegDataUrl), { contentType: 'image/jpeg', upsert: false }));
    check(await this.sb.rpc('set_my_photo', { path }));
    this.photoCache.clear();
  }

  private photoCache = new Map<string, string | null>();
  async photosFor(userIds: string[]): Promise<Record<string, string>> {
    this.me();
    const want = [...new Set(userIds)].filter((id) => !this.photoCache.has(id)).slice(0, 200);
    if (want.length) {
      const rows = check(await this.sb.rpc('people_photos', { uids: want })) as Row[];
      const urls = await this.signed(rows.map((r) => r.photo_path), 'avatars');
      for (const id of want) this.photoCache.set(id, null);
      for (const r of rows) this.photoCache.set(r.user_id, urls.get(r.photo_path) ?? null);
    }
    const out: Record<string, string> = {};
    for (const id of userIds) { const v = this.photoCache.get(id); if (v) out[id] = v; }
    return out;
  }

  async familyBadges(familyId: string): Promise<FamilyBadge[]> {
    this.me();
    const rows = check(await this.sb.rpc('family_badges', { fid: familyId })) as { user_id: string; name: string; course_id: string; title: string; earned_at: string }[];
    return rows.map((r) => ({ userId: r.user_id, name: r.name, courseId: r.course_id, title: r.title, earnedAt: r.earned_at }));
  }

  async courseSessions(courseId: string): Promise<CourseSession[]> {
    this.role('advisor');
    return check(await this.sb.rpc('course_sessions_for', { cid: courseId })).map(toSession);
  }

  async saveCourseSession(x: Partial<CourseSession> & Pick<CourseSession, 'courseId' | 'starts'>): Promise<string> {
    this.role('advisor');
    return check(await this.sb.rpc('save_course_session', { x: {
      id: x.id ?? null, course_id: x.courseId, family_id: x.familyId ?? null, starts: x.starts, minutes: x.minutes ?? 60,
      place: x.place ?? '', join_url: x.joinUrl ?? '', note: x.note ?? '',
    } })) as string;
  }

  async deleteCourseSession(id: string): Promise<void> {
    this.role('advisor');
    check(await this.sb.rpc('delete_course_session', { sid: id }));
  }

  // ---- Forms (0049)
  async staffForms(): Promise<FormDef[]> {
    this.role('advisor');
    return (check(await this.sb.rpc('staff_forms')) as Row[]).map((r) => ({
      id: r.id, title: r.title, intro: r.intro, questions: r.questions, archived: r.archived, createdByName: r.created_by_name ?? '', updatedAt: r.updated_at, sent: Number(r.sent),
    }));
  }

  async saveForm(id: string | null, title: string, intro: string, questions: FormQuestion[]): Promise<string> {
    this.role('advisor');
    if (!title.trim()) throw new Error('Give the form a title.');
    return check(await this.sb.rpc('save_form', { fid: id, title_: title, intro_: intro, questions_: questions })) as string;
  }

  async archiveForm(id: string, archived: boolean): Promise<void> {
    this.role('advisor');
    check(await this.sb.rpc('archive_form', { fid: id, on_: archived }));
  }

  async sendForm(formId: string, familyId: string, members: string[] | null, due: string | null, message: string, emailThem: boolean): Promise<string> {
    this.role('advisor');
    return check(await this.sb.rpc('send_form', { fid: formId, family: familyId, members: members?.length ? members : null, due_: due || null, message_: message, email_: emailThem })) as string;
  }

  async formSends(o: { familyId?: string; sendId?: string; withAnswers?: boolean } = {}): Promise<FormSend[]> {
    this.role('advisor');
    return (check(await this.sb.rpc('form_sends_for', { family: o.familyId ?? null, sid: o.sendId ?? null, with_answers: !!o.withAnswers })) as Row[]).map((r) => ({
      id: r.id, formId: r.form_id ?? undefined, familyId: r.family_id, familyName: r.family_name, title: r.title, intro: r.intro, questions: r.questions,
      message: r.message, due: r.due ?? undefined, sentByName: r.sent_by_name ?? '', sentAt: r.sent_at, closed: r.closed,
      recipients: (r.recipients as Row[]).map((x) => ({ userId: x.user_id, name: x.name, status: x.status, updatedAt: x.updated_at ?? undefined, submittedAt: x.submitted_at ?? undefined, answers: x.answers ?? undefined })),
    }));
  }

  async closeFormSend(id: string, closed: boolean): Promise<void> {
    this.role('advisor');
    check(await this.sb.rpc('close_form_send', { sid: id, on_: closed }));
  }

  async giveRating(kind: FeedbackKind, target: string, rating: number, comment: string): Promise<void> {
    this.me();
    check(await this.sb.rpc('give_rating', { kind_: kind, target_: target, rating_: rating, comment_: comment }));
  }

  async myRatings(): Promise<MyFeedback[]> {
    this.me();
    return (check(await this.sb.rpc('my_ratings')) as Row[]).map(fbRow);
  }

  async teamRatings(): Promise<TeamFeedback[]> {
    this.role('advisor');
    return (check(await this.sb.rpc('team_ratings')) as Row[]).map((r) => ({
      ...fbRow(r), userId: r.user_id, name: r.name, role: r.role, familyId: r.family_id ?? undefined, familyName: r.family_name ?? undefined,
      status: r.status, note: r.note ?? '', handledByName: r.handled_by_name ?? undefined, handledAt: r.handled_at ?? undefined,
    }));
  }

  async handleFeedback(id: string, status: FeedbackStatus, note: string): Promise<void> {
    this.role('advisor');
    check(await this.sb.rpc('handle_feedback', { fid: id, status_: status, note_: note }));
  }

  // ---------- Expenses (0056)
  private async toExpenses(rows: Row[]): Promise<Expense[]> {
    const urls = await this.signed(rows.map((r) => r.receipt_path), 'receipts');
    return rows.map((r) => ({
      id: r.id, userId: r.user_id ?? undefined, claimantName: r.claimant_name, familyId: r.family_id ?? undefined, familyName: r.family_name ?? undefined,
      spentOn: r.spent_on, category: r.category, description: r.description, merchant: r.merchant ?? '', amount: Number(r.amount), currency: r.currency,
      receipt: r.receipt_path ? { name: r.receipt_name ?? 'receipt', type: r.receipt_type ?? 'application/octet-stream', size: r.receipt_size ?? 0, data: urls.get(r.receipt_path) ?? '' } : null,
      receiptPath: r.receipt_path ?? undefined, noReceiptReason: r.no_receipt_reason ?? '', status: r.status, submittedAt: r.submitted_at ?? undefined,
      reviewedByName: r.reviewed_by_name ?? undefined, reviewedAt: r.reviewed_at ?? undefined, reviewNote: r.review_note ?? '',
      paidByName: r.paid_by_name ?? undefined, paidAt: r.paid_at ?? undefined, paidRef: r.paid_ref ?? '', createdAt: r.created_at, updatedAt: r.updated_at,
      mine: r.mine ?? undefined, canDecide: r.can_decide ?? undefined,
    }));
  }

  async myExpenses(): Promise<Expense[]> {
    this.role('advisor');
    const res = await this.sb.rpc('my_expenses');
    if (res.error && /my_expenses/.test(res.error.message)) return []; // not yet on this database
    return this.toExpenses(check(res) as Row[]);
  }

  async saveExpense(id: string | null, d: ExpenseDraft): Promise<string> {
    const me = this.role('advisor');
    let path = d.receiptPath ?? null;
    let file = d.receipt ?? null;
    if (!file) path = null;
    else if (file.data.startsWith('data:')) {
      if (file.size > 10 * 1024 * 1024) throw new Error('Receipts over 10 MB cannot be uploaded.');
      path = `${me.id}/${uuid()}-${safeName(file.name)}`;
      check(await this.sb.storage.from('receipts').upload(path, dataUrlToBlob(file.data), { contentType: file.type, upsert: false }));
    } else if (!path) file = null;
    return check(await this.sb.rpc('save_expense', { eid: id, x: {
      spent_on: d.spentOn, category: d.category, description: d.description, merchant: d.merchant, amount: d.amount, currency: d.currency,
      family_id: d.familyId ?? '', receipt_path: path ?? '', receipt_name: file?.name ?? '', receipt_type: file?.type ?? '', receipt_size: file ? String(file.size) : '',
      no_receipt_reason: d.noReceiptReason,
    } })) as string;
  }

  async deleteExpense(id: string): Promise<void> { this.role('advisor'); check(await this.sb.rpc('delete_expense', { eid: id })); }
  async submitExpenses(ids: string[]): Promise<number> { this.role('advisor'); return check(await this.sb.rpc('submit_expenses', { ids })) as number; }
  async withdrawExpense(id: string): Promise<void> { this.role('advisor'); check(await this.sb.rpc('withdraw_expense', { eid: id })); }
  async teamExpenses(): Promise<Expense[]> {
    this.role('advisor');
    const res = await this.sb.rpc('team_expenses');
    if (res.error && /team_expenses/.test(res.error.message)) return [];
    return this.toExpenses(check(res) as Row[]);
  }
  async reviewExpense(id: string, decision: 'approve' | 'return', note: string): Promise<void> {
    this.role('advisor'); check(await this.sb.rpc('review_expense', { eid: id, decision, note_: note }));
  }
  async payExpenses(ids: string[], ref: string): Promise<number> { this.role('advisor'); return check(await this.sb.rpc('pay_expenses', { ids, ref })) as number; }

  // ---------- Finance (0058)
  async rateCard(): Promise<Rate[]> {
    this.role('advisor');
    const res = await this.sb.rpc('rate_card_list');
    if (res.error && /rate_card_list/.test(res.error.message)) return [];
    return (check(res) as Row[]).map((r) => ({ id: r.id, name: r.name, stage: r.stage ?? undefined, unit: r.unit, role: r.role ?? undefined,
      hours: r.hours === null ? undefined : Number(r.hours), price: Number(r.price), note: r.note, active: r.active, position: r.position }));
  }
  async saveRate(id: string | null, d: RateDraft): Promise<string> {
    this.role('advisor');
    return check(await this.sb.rpc('save_rate', { rid: id, x: { name: d.name, stage: d.stage ?? '', unit: d.unit, role: d.role ?? '', hours: d.hours ?? '',
      price: d.price, note: d.note, active: d.active, position: d.position } })) as string;
  }
  async deleteRate(id: string): Promise<void> { this.role('advisor'); check(await this.sb.rpc('delete_rate', { rid: id })); }
  async financeSettings(): Promise<Partial<FinanceSettings> | null> {
    if (this.me()?.role !== 'advisor') return null;
    const res = await this.sb.rpc('finance_settings_get');
    if (res.error && /finance_settings_get/.test(res.error.message)) return null;
    const r = check(res) as Row | null;
    if (!r) return null;
    const n = (v: unknown) => (v === undefined || v === null ? undefined : Number(v));
    const out: Partial<FinanceSettings> = { currency: r.currency, discountNeedsOpsOver: n(r.discount_needs_ops_over) };
    if ('default_rate' in r) Object.assign(out, { defaultRate: n(r.default_rate), overheadMonth: n(r.overhead_month), vatRate: n(r.vat_rate), paymentDays: n(r.payment_days),
      invoiceApprovedTimeOnly: r.invoice_approved_time_only, expenseReceiptOver: n(r.expense_receipt_over), expenseNoteOver: n(r.expense_note_over), budgetWarnPct: n(r.budget_warn_pct) });
    return out;
  }
  async saveFinanceSettings(p: Partial<FinanceSettings>): Promise<void> {
    this.role('advisor');
    const x: Row = {};
    const map: [keyof FinanceSettings, string][] = [['currency', 'currency'], ['defaultRate', 'default_rate'], ['overheadMonth', 'overhead_month'], ['vatRate', 'vat_rate'],
      ['paymentDays', 'payment_days'], ['discountNeedsOpsOver', 'discount_needs_ops_over'], ['invoiceApprovedTimeOnly', 'invoice_approved_time_only'], ['budgetWarnPct', 'budget_warn_pct']];
    for (const [k, col] of map) if (p[k] !== undefined) x[col] = p[k];
    if ('expenseReceiptOver' in p) x.expense_receipt_over = p.expenseReceiptOver ?? '';
    if ('expenseNoteOver' in p) x.expense_note_over = p.expenseNoteOver ?? '';
    check(await this.sb.rpc('save_finance_settings', { x }));
  }
  private toProposal(r: Row): Proposal {
    return { id: r.id, familyId: r.family_id ?? undefined, familyName: r.family_name ?? undefined, prospect: r.prospect ?? '', title: r.title, intro: r.intro, terms: r.terms,
      currency: r.currency, discountPct: Number(r.discount_pct), validUntil: r.valid_until ?? undefined, status: r.status, version: r.version, total: Number(r.total),
      sentAt: r.sent_at ?? undefined, sentByName: r.sent_by_name ?? undefined, decidedName: r.decided_name ?? undefined, decidedAt: r.decided_at ?? undefined,
      declineReason: r.decline_reason ?? '',
      lines: (r.lines as Row[]).map((l): QuoteLine => ({ id: l.id, stage: l.stage, item: l.item, billing: l.billing, role: l.role ?? undefined, hours: Number(l.hours),
        rate: Number(l.rate), fixedAmount: Number(l.fixed_amount), discountPct: Number(l.discount_pct), perYear: l.per_year, note: l.note, total: Number(l.total) })) };
  }
  async quotes(): Promise<Quote[]> {
    this.role('advisor');
    const res = await this.sb.rpc('quotes_list');
    if (res.error && /quotes_list/.test(res.error.message)) return [];
    return (check(res) as Row[]).map((r) => ({ ...this.toProposal(r), dealRef: r.deal_ref ?? undefined, parentId: r.parent_id ?? undefined, toUsers: r.to_users ?? [],
      toNames: r.to_names ?? [], discountOkByName: r.discount_ok_by_name ?? undefined, createdByName: r.created_by_name ?? undefined, createdAt: r.created_at,
      updatedAt: r.updated_at, maxDiscount: Number(r.max_discount) }));
  }
  async saveQuote(id: string | null, d: QuoteDraft): Promise<string> {
    this.role('advisor');
    return check(await this.sb.rpc('save_quote', { qid: id, x: { family_id: d.familyId ?? '', prospect: d.prospect, deal_ref: d.dealRef ?? '', title: d.title, intro: d.intro,
      terms: d.terms, currency: d.currency, discount_pct: d.discountPct, valid_until: d.validUntil ?? '',
      lines: d.lines.map((l) => ({ stage: l.stage, item: l.item, billing: l.billing, role: l.role ?? '', hours: l.hours, rate: l.rate, fixed_amount: l.fixedAmount,
        discount_pct: l.discountPct, per_year: l.perYear, note: l.note })) } })) as string;
  }
  async duplicateQuote(id: string): Promise<string> { this.role('advisor'); return check(await this.sb.rpc('duplicate_quote', { qid: id })) as string; }
  async deleteQuote(id: string): Promise<void> { this.role('advisor'); check(await this.sb.rpc('delete_quote', { qid: id })); }
  async approveQuoteDiscount(id: string): Promise<void> { this.role('advisor'); check(await this.sb.rpc('approve_quote_discount', { qid: id })); }
  async sendQuote(id: string, memberIds: string[]): Promise<void> { this.role('advisor'); check(await this.sb.rpc('send_quote', { qid: id, members: memberIds })); }
  async withdrawQuote(id: string): Promise<void> { this.role('advisor'); check(await this.sb.rpc('withdraw_quote', { qid: id })); }
  async myProposals(): Promise<Proposal[]> {
    this.role('family');
    const res = await this.sb.rpc('my_proposals');
    if (res.error && /my_proposals/.test(res.error.message)) return [];
    return (check(res) as Row[]).map((r) => this.toProposal(r));
  }
  async decideProposal(id: string, accept: boolean, reason: string): Promise<void> {
    this.role('family'); check(await this.sb.rpc('decide_proposal', { qid: id, accept, reason }));
  }
  async budgets(): Promise<FamilyBudget[]> {
    this.role('advisor');
    const res = await this.sb.rpc('budgets_list');
    if (res.error && /budgets_list/.test(res.error.message)) return [];
    return (check(res) as Row[]).map((r) => ({ familyId: r.family_id, familyName: r.family_name, stage: r.stage, hours: Number(r.hours), amount: Number(r.amount),
      currency: r.currency, warnPct: r.warn_pct, cap: r.cap, used: Number(r.used), warnedAt: r.warned_at ?? undefined, quoteTitle: r.quote_title ?? undefined }));
  }
  async saveBudget(familyId: string, stage: Stage, d: BudgetDraft): Promise<void> {
    this.role('advisor');
    check(await this.sb.rpc('save_budget', { fid: familyId, st: stage, x: { hours: d.hours, amount: d.amount, currency: d.currency ?? '', warn_pct: d.warnPct, cap: d.cap } }));
  }
  async deleteBudget(familyId: string, stage: Stage): Promise<void> { this.role('advisor'); check(await this.sb.rpc('delete_budget', { fid: familyId, st: stage })); }
  async saveLineRate(lineId: string, d: LineRate): Promise<void> {
    this.role('advisor');
    check(await this.sb.rpc('save_line_rate', { lid: lineId, x: { billing: d.billing, rate: d.rate, fixed_amount: d.fixedAmount, currency: d.currency ?? '' } }));
  }
  async saveStaffCost(userId: string, d: { from: string; costHour: number; overtimeHour?: number }): Promise<void> {
    this.role('advisor');
    check(await this.sb.rpc('save_staff_cost', { who: userId, x: { effective_from: d.from, cost_hour: d.costHour, overtime_hour: d.overtimeHour ?? '' } }));
  }
  async deleteStaffCost(userId: string, from: string): Promise<void> { this.role('advisor'); check(await this.sb.rpc('delete_staff_cost', { who: userId, from_: from })); }
  async saveOverheadMonth(month: string, amount: number | null, note: string): Promise<void> {
    this.role('advisor'); check(await this.sb.rpc('save_overhead_month', { m: month, amount_: amount, note_: note }));
  }
  async financeData(): Promise<FinanceData | null> {
    if (this.me()?.role !== 'advisor') return null;
    const res = await this.sb.rpc('finance_data');
    if (res.error && /finance_data/.test(res.error.message)) return null;
    const r = check(res) as Row | null;
    if (!r) return null;
    const s = r.settings, n = (v: unknown) => (v === undefined || v === null ? undefined : Number(v));
    return {
      settings: { currency: s.currency, defaultRate: Number(s.default_rate), overheadMonth: Number(s.overhead_month), vatRate: Number(s.vat_rate), paymentDays: s.payment_days,
        discountNeedsOpsOver: Number(s.discount_needs_ops_over), invoiceApprovedTimeOnly: s.invoice_approved_time_only, expenseReceiptOver: n(s.expense_receipt_over),
        expenseNoteOver: n(s.expense_note_over), budgetWarnPct: s.budget_warn_pct },
      families: r.families,
      lines: (r.lines as Row[]).map((l) => ({ id: l.id, familyId: l.family_id, stage: l.stage, item: l.item, allocated: Number(l.allocated), billing: l.billing,
        rate: n(l.rate), fixedAmount: Number(l.fixed_amount), hasRate: l.has_rate })),
      time: (r.time as Row[]).map((t) => ({ familyId: t.family_id ?? undefined, lineId: t.line_id ?? undefined, userId: t.user_id, month: t.month, overtime: t.overtime,
        billable: t.billable, hours: Number(t.hours) })),
      costs: (r.costs as Row[]).map((c) => ({ userId: c.user_id, name: c.name, from: c.from, costHour: Number(c.cost_hour), overtimeHour: n(c.overtime_hour) })),
      overheads: (r.overheads as Row[]).map((o) => ({ month: o.month, amount: Number(o.amount), note: o.note })),
      bookings: (r.bookings as Row[]).map((b) => ({ familyId: b.family_id, lineId: b.line_id ?? undefined, starts: b.starts, ends: b.ends, hoursDay: Number(b.hours_day) })),
      quotes: (r.quotes as Row[]).map((q) => ({ id: q.id, familyId: q.family_id ?? undefined, name: q.name, status: q.status, total: Number(q.total), sentAt: q.sent_at ?? undefined })),
      invoices: (r.invoices as Row[]).map((i) => ({ familyId: i.family_id, issuedAt: i.issued_at ?? undefined, amount: n(i.amount), paidAt: i.paid_at ?? undefined })),
      people: (r.people as Row[]).map((p) => ({ id: p.id, name: p.name, teamRole: p.team_role ?? undefined })),
    };
  }
  async invoiceDetail(invoiceId: string): Promise<InvoiceDetail | null> {
    this.role('advisor');
    const r = check(await this.sb.rpc('invoice_detail', { iid: invoiceId })) as Row | null;
    if (!r) return null;
    return { id: r.id, currency: r.currency, amount: Number(r.amount), dueOn: r.due_on ?? undefined, paidAt: r.paid_at ?? undefined, paidRef: r.paid_ref ?? '', vatRate: Number(r.vat_rate),
      time: (r.time as Row[]).map((t) => ({ id: t.id, workedOn: t.worked_on, who: t.who, item: t.item ?? undefined, stage: t.stage ?? undefined, hours: Number(t.hours), rate: Number(t.rate), amount: Number(t.amount) })),
      extras: (r.extras as Row[]).map((x) => ({ id: x.id, description: x.description, amount: Number(x.amount) })),
      fixed: (r.fixed as Row[]).map((f) => ({ lineId: f.line_id, item: f.item, stage: f.stage, fixedAmount: Number(f.fixed_amount), invoiced: Number(f.invoiced) })) };
  }
  async saveInvoiceExtra(invoiceId: string, d: { description: string; amount: number; lineId?: string }): Promise<string> {
    this.role('advisor');
    return check(await this.sb.rpc('save_invoice_extra', { iid: invoiceId, x: { description: d.description, amount: d.amount, line_id: d.lineId ?? '' } })) as string;
  }
  async deleteInvoiceExtra(id: string): Promise<void> { this.role('advisor'); check(await this.sb.rpc('delete_invoice_extra', { xid: id })); }
  async markInvoicePaid(invoiceId: string, ref: string | null): Promise<void> { this.role('advisor'); check(await this.sb.rpc('mark_invoice_paid', { iid: invoiceId, ref_: ref })); }

  async myForms(): Promise<MyForm[]> {
    this.role('family');
    return (check(await this.sb.rpc('my_forms')) as Row[]).map((r) => ({
      id: r.id, title: r.title, intro: r.intro, questions: r.questions, message: r.message, due: r.due ?? undefined, sentByName: r.sent_by_name ?? '',
      sentAt: r.sent_at, closed: r.closed, status: r.status, answers: r.answers ?? {}, updatedAt: r.updated_at ?? undefined, submittedAt: r.submitted_at ?? undefined,
    }));
  }

  async saveFormAnswers(sendId: string, answers: FormAnswers, submit: boolean): Promise<void> {
    this.role('family');
    check(await this.sb.rpc('save_form_answers', { sid: sendId, answers_: answers, submit }));
  }

  assistantOn(): boolean {
    return import.meta.env.VITE_ASSISTANT === 'on';
  }

  async ask(turns: AssistantTurn[]): Promise<AssistantReply> {
    this.role('family', 'advisor');
    return this.callFunction<AssistantReply>('assistant', { messages: turns });
  }

  async myConnections(): Promise<Connection[]> {
    this.role('family');
    return (check(await this.sb.rpc('my_connections')) as Row[]).map(toConnection);
  }

  async saveConnectionPrep(id: string, moved: string, stalled: string, help: string): Promise<void> {
    this.role('family');
    check(await this.sb.rpc('save_connection_prep', { cid: id, moved_: moved, stalled_: stalled, help_: help }));
  }

  async staffConnections(familyId?: string): Promise<StaffConnection[]> {
    this.role('advisor');
    return (check(await this.sb.rpc('staff_connections', { fid: familyId ?? null })) as Row[]).map((r) => ({
      ...toConnection(r), familyName: r.family_name, memberName: r.member_name, runnerId: r.runner_id ?? undefined, privateNotes: r.private_notes ?? '',
    }));
  }

  async scheduleConnections(x: ConnectionSeries): Promise<number> {
    this.role('advisor');
    return check(await this.sb.rpc('schedule_connections', {
      member: x.memberId, first_at: x.firstAt, minutes_: x.minutes, place_: x.place, join_url_: x.joinUrl, runner: x.runnerId ?? null, n: x.count,
    })) as number;
  }

  async updateConnection(id: string, p: ConnectionPatch): Promise<void> {
    this.role('advisor');
    const x: Record<string, unknown> = {};
    if (p.startsAt !== undefined) x.starts_at = p.startsAt;
    if (p.minutes !== undefined) x.minutes = p.minutes;
    if (p.place !== undefined) x.place = p.place;
    if (p.joinUrl !== undefined) x.join_url = p.joinUrl;
    if (p.runnerId !== undefined) x.runner_id = p.runnerId ?? '';
    if (p.status !== undefined) x.status = p.status;
    if (p.agenda !== undefined) x.agenda = p.agenda;
    check(await this.sb.rpc('update_connection', { cid: id, x }));
  }

  async recordConnection(id: string, r: ConnectionRecord): Promise<void> {
    this.role('advisor');
    check(await this.sb.rpc('record_connection', { cid: id, x: {
      status: r.status, progress: r.progress ?? '', shared_notes: r.sharedNotes, private_notes: r.privateNotes, next_steps: r.nextSteps, development: r.development,
    } }));
  }

  async pipeline(pipelineId?: string): Promise<Pipeline> {
    this.role('advisor');
    return this.callFunction<Pipeline>('hubspot-pipeline', { pipelineId });
  }

  async calls(from: string, to: string): Promise<CallDay> {
    this.role('advisor');
    return this.callFunction<CallDay>('hubspot-calls', { from, to });
  }
  async salesReminders(): Promise<SalesReminders> {
    this.role('advisor');
    return this.callFunction<SalesReminders>('hubspot-reminders', {});
  }


  async deal(dealId: string): Promise<DealDetail> {
    this.role('advisor');
    return this.callFunction<DealDetail>('hubspot-deal', { dealId });
  }

  async accessPreview(dealId: string): Promise<AccessPreview> {
    this.role('advisor');
    return this.callFunction<AccessPreview>('send-access', { action: 'preview', dealId });
  }

  async sendAccess(dealId: string, contactId: string, familyName: string) {
    this.role('advisor');
    return this.callFunction<{ familyId: string; email: string; emailed: boolean; code: string }>('send-access', { action: 'send', dealId, contactId, familyName });
  }

  async outbox(): Promise<OutboxEvent[]> {
    this.role('advisor');
    return check(await this.sb.from('outbox').select('*').order('at', { ascending: false }).limit(200)).map(toOutbox);
  }

  // ---------- partner: totals and stages only ----------

  async cohortSummaries(): Promise<CohortSummary[]> {
    const u = this.role('partner');
    const rows = check(await this.sb.rpc('cohort_summaries')) as Row[];
    return rows.map((r) => ({
      cohort: { id: r.cohort_id, partnerId: u.partnerId!, name: r.name, season: r.season, seats: r.seats, status: r.status },
      registered: Number(r.registered), snapshotsComplete: Number(r.snapshots_complete), inDiscovery: Number(r.in_discovery),
    }));
  }

  async partnerFamilies(): Promise<PartnerFamilyView[]> {
    this.role('partner');
    return (check(await this.sb.rpc('partner_families')) as Row[]).map((r) => ({ familyName: r.family_name, stage: r.stage, since: r.since }));
  }

  async introductions(): Promise<Introduction[]> {
    const u = this.role('partner');
    return check(await this.sb.from('introductions').select('*').eq('partner_id', u.partnerId!).order('created_at', { ascending: false })).map(toIntro);
  }

  async submitIntroduction(i: Pick<Introduction, 'familyName' | 'contactName' | 'contactEmail' | 'note' | 'cohortId'>) {
    const u = this.role('partner');
    if (!i.familyName.trim() || !i.contactName.trim() || !EMAIL.test(i.contactEmail.trim())) {
      throw new Error('Enter the family, a contact name and a valid email.');
    }
    const row = {
      partner_id: u.partnerId, family_name: i.familyName.trim(), contact_name: i.contactName.trim(),
      contact_email: i.contactEmail.trim(), note: i.note ?? '', cohort_id: i.cohortId || null,
    };
    return toIntro(check(await this.sb.from('introductions').insert(row).select().single()));
  }

  async allIntroductions(): Promise<Introduction[]> {
    this.role('advisor');
    return check(await this.sb.from('introductions').select('*').order('created_at', { ascending: false })).map(toIntro);
  }

  async setIntroductionStatus(id: string, status: Introduction['status']) {
    this.role('advisor');
    const rows = check(await this.sb.from('introductions').update({ status }).eq('id', id).select());
    if (!rows.length) throw new AccessDenied();
    return toIntro(rows[0]);
  }
}

const fr = (r: Row): FeatureRequest => ({
  id: r.id, title: r.title, body: r.body ?? undefined, status: r.status, roadmapItem: r.roadmap_item ?? undefined,
  reply: r.reply ?? undefined, repliedAt: r.replied_at ?? undefined, at: r.created_at,
});

/** Plain words for what went wrong with a passkey. Cancelling is the common case. */
function passkeyError(e: { name?: string; message?: string; code?: string }): string {
  const t = `${e.name ?? ''} ${e.code ?? ''} ${e.message ?? ''}`;
  if (/NotAllowed|cancel|abort|timed out/i.test(t)) return 'The passkey request was cancelled or timed out. Please try again.';
  if (/InvalidState|already registered|EXCLUDED/i.test(t)) return 'This device already has a passkey for your account.';
  if (/not enabled|disabled|unsupported/i.test(t)) return 'Passkeys are not switched on yet. Use your authenticator app for now.';
  return 'The passkey did not work. Please try again, or use your authenticator app.';
}

function toConnection(r: Row): Connection {
  return {
    id: r.id, familyId: r.family_id, memberId: r.member_id, runnerName: r.runner_name ?? '', startsAt: r.starts_at, minutes: r.minutes,
    place: r.place ?? '', joinUrl: r.join_url ?? '', status: r.status, agenda: (r.agenda ?? []) as string[],
    prepMoved: r.prep_moved ?? '', prepStalled: r.prep_stalled ?? '', prepHelp: r.prep_help ?? '', prepAt: r.prep_at ?? undefined,
    progress: r.progress ?? undefined, sharedNotes: r.shared_notes ?? '', nextSteps: r.next_steps ?? '', development: r.development ?? '', recordedAt: r.recorded_at ?? undefined,
  };
}

const fbRow = (r: Row): MyFeedback => ({
  id: r.id, kind: r.kind, target: r.target, targetTitle: r.target_title, rating: r.rating, comment: r.comment ?? '', createdAt: r.created_at, updatedAt: r.updated_at,
});

/** 0054: the prospect and step travel only with sales time; the server drops them on anything else. */
function salesFields(t: TimeTarget) {
  const sales = !t.familyId && t.internal === 'sales';
  return { deal_ref: sales ? t.dealRef ?? '' : '', deal_name: sales && t.dealRef ? t.dealName ?? '' : '', intro_id: sales ? t.introId ?? '' : '', sales_step: sales ? t.salesStep ?? '' : '' };
}
