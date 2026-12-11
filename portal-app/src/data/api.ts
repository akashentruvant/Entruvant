import type { CharityGift, CharityUpdate, VolunteerSlot, DdItem, DdItemKind, StaffCharity, CharityProfile, CharityProfileFields, CharityMessage, ReportRequest, ReportOutcome, CharityReport, GivingVisit, VisitRequest } from './types';
import type { PartnerWorkspace, PartnerPlanItem, PartnerImpact, PartnerDoc, PartnerDocKind, StaffPartner } from './types';
import type { Expense, ExpenseDraft, AdminOverview, TeamRole, Rate, RateDraft, FinanceSettings, Quote, QuoteDraft, Proposal, FamilyBudget, BudgetDraft, LineRate, InvoiceDetail, FinanceData, Stage as FinStage } from './types';
import type { InsightMark, InsightCount } from '../insightTypes';
import type { FeedbackKind, FeedbackStatus, MyFeedback, TeamFeedback } from './types';
import type { Specialist, SpecialistRequest, SpecialistRequestStatus, FeatureRequest, FeatureRequestRow, RequestStatus, RoadmapVote, RoadmapVoteRow,
  Answer,
  AuditEvent,
  CohortSummary,
  Course,
  Doc,
  DocFolder,
  TravelDetails,
  TravelRequest,
  TravelStatus,
  DocVersion,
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
  PartnerFamilyView,
  Rating, RatingCheckIn,
  Session,
  Stage,
  Task,
  User,
  ShareLevel,
  TwoStepSetup,
  TwoStepStatus,
  DeletionRequest,
  Pipeline,
  GivingStrategy, GivingArea, GivingReview, GivingComment, DDRequest, DDNew, DDPatch,
  TeamMember,
  TaskPriority,
  TaskComment,
  TaskItem,
  TaskPatch,
  NewTask,
  AccessPreview,
  DealDetail,
  UsageArea,
  UsageEvent, PortalNotification, Channel, ChannelPost, AdminFamily, AdminPerson, AdminOrg, AdminAuditRow, CommunityPost, CommunityReply, CommunityQueueItem, NewCommunityPost,
  Connection, StaffConnection, ConnectionSeries, ConnectionRecord, ConnectionPatch, AssistantTurn, AssistantReply, FormDef, FormQuestion, FormSend, MyForm, FormAnswers,
  CalendarEvent, TeamEvent, EventReplyRow, EventDraft, PlanLine, HourLine, TimeEntry, NewTime, HoursSummaryRow,
  MyTimeEntry, TimeDraft, TimeTarget, RunningTimer, WorkLog, TimesheetWeek, TimeOff, TimeOffKind, LeaveBalance, UtilisationRow, TimePolicy, TimePerson,
  InvoiceRow, InvoiceLine, Booking, BookingDraft, ForecastRow, HoursBudget, TimeByPerson, SalesTimeRow, SalesReminders,
  CallDay, MemberProfile, FamilyBadge, ProfileCard, ProfileCardFields } from './types';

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

export const MAX_FILE_BYTES = 2 * 1024 * 1024;

export interface PortalApi {
  // Auth
  currentSession(): Session | null;
  signIn(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  lookupInvitation(code: string): Promise<{ email: string; name: string } | null>;
  acceptInvitation(code: string, password: string): Promise<Session>;
  /** Emails a reset link if the account exists. Always resolves, so it never reveals who has an account. */
  requestPasswordReset(email: string): Promise<void>;
  /** Sets a new password from an emailed link and ends every session. Sign in again afterwards. */
  completePasswordReset(token: string, password: string): Promise<void>;
  /** Two-step verification with an authenticator app or a passkey. Required for staff; optional for everyone else. */
  twoStepStatus(): Promise<TwoStepStatus>;
  startTwoStepSetup(): Promise<TwoStepSetup>;
  /** Checks a 6-digit code: for a new set-up when factorId is given, otherwise to finish signing in. */
  verifyTwoStep(code: string, factorId?: string): Promise<Session>;
  /** Creates a passkey on this device (the browser asks for Face ID, Touch ID, Windows Hello or a key). Counts as the second step for this sign-in. */
  addPasskey(name: string): Promise<Session>;
  /** Finishes signing in with a passkey. */
  verifyWithPasskey(id: string): Promise<Session>;
  /** Staff cannot remove their last second step. */
  removePasskey(id: string): Promise<void>;

  // Your information
  /** Everything the signed-in person can see, as one document. Logged. */
  exportMyData(): Promise<unknown>;
  requestDeletion(scope: DeletionRequest['scope'], note: string): Promise<void>;
  /** Your own requests; for advisors, those from the families they advise. */
  deletionRequests(): Promise<DeletionRequest[]>;
  closeDeletionRequest(id: string, status: 'done' | 'withdrawn'): Promise<void>;

  // Family (members and their advisor)
  myFamily(): Promise<Family>;
  familyMembers(familyId: string): Promise<User[]>;
  answers(familyId: string): Promise<Answer[]>;
  /** How many questions each member has answered. Counts only, no content, not logged. */
  answerCounts(familyId: string): Promise<Record<string, number>>;
  saveAnswer(questionId: string, text: string, sharedWith: ShareLevel): Promise<Answer>;
  ratings(familyId: string): Promise<Rating[]>;
  saveRating(area: string, now: number, hope: number): Promise<Rating>;
  /** Every check-in, oldest first: the person's own, or (for their adviser) the family's. */
  ratingHistory(familyId: string): Promise<RatingCheckIn[]>;
  documents(familyId: string): Promise<Doc[]>;
  uploadDocument(title: string, file: FileRef, shareWithFamily: boolean): Promise<Doc>;
  recordDocumentView(docId: string): Promise<void>;
  /** The person a published document is for shares it with their family, or takes it back. */
  shareMyDocument(docId: string, share: boolean): Promise<void>;
  /** The family's folders as the caller may see them: all for the advisor; for a member, only folders holding something they may read. */
  documentFolders(familyId: string): Promise<DocFolder[]>;
  /** Family member: your own travel requests. */
  myTravel(): Promise<TravelRequest[]>;
  /** Family member: send travel preferences, or change them until Ops has booked. Goes to Ops. */
  submitTravel(id: string | null, trip: string, details: TravelDetails): Promise<string>;
  /** Ops only: every travel request, with who sent it. */
  travelRequests(): Promise<TravelRequest[]>;
  /** Ops only: move a request on; the person is told when it is being arranged and when booked. */
  setTravelStatus(id: string, status: TravelStatus, note: string): Promise<void>;
  /** Specialists (D5): active firms for families; every firm for staff. */
  specialists(): Promise<Specialist[]>;
  /** Operations only. */
  saveSpecialist(s: Omit<Specialist, 'id'> & { id?: string }): Promise<string>;
  /** A family member asks for an introduction. commercialSeen must repeat the firm's disclosure word for word. */
  requestSpecialist(specialistId: string, need: string, shareJourney: boolean, commercialSeen: string): Promise<string>;
  /** The member's own requests; a family's advisor sees its families'; Operations sees all. */
  specialistRequests(): Promise<SpecialistRequest[]>;
  /** Operations only. Introduced or declined tells the member. */
  setSpecialistRequest(id: string, status: SpecialistRequestStatus, note: string): Promise<void>;
  /** Partner portal (D1). pid is ignored for a partner, who always gets their own partnership. */
  partnerWorkspace(pid?: string): Promise<PartnerWorkspace>;
  /** Sales and Operations only. */
  savePartnerWorkspace(pid: string, opportunity: string, agreement: PartnerWorkspace['agreement'], leadId: string | null): Promise<void>;
  partnerPlan(pid?: string): Promise<PartnerPlanItem[]>;
  savePartnerPlanItem(id: string | null, pid: string | null, title: string, owner: PartnerPlanItem['owner'], due: string | null): Promise<string>;
  setPartnerPlanDone(id: string, done: boolean): Promise<void>;
  deletePartnerPlanItem(id: string): Promise<void>;
  partnerImpact(pid?: string): Promise<PartnerImpact>;
  /** Partners see published documents only. */
  partnerDocs(pid?: string): Promise<PartnerDoc[]>;
  savePartnerDoc(id: string | null, pid: string, title: string, kind: PartnerDocKind, body: string, published: boolean): Promise<string>;
  deletePartnerDoc(id: string): Promise<void>;
  staffPartners(): Promise<StaffPartner[]>;
  /** Charity portal (D2). Gifts as the caller may see them: a charity its own, a family its own, Giving staff theirs. No amounts. */
  giftList(): Promise<CharityGift[]>;
  /** Giving staff only. */
  recordGift(id: string | null, charityId: string, familyId: string, kind: CharityGift['kind'], purpose: string, giftDate: string | null): Promise<string>;
  /** A family member decides whether the charity sees the family's name on this gift. */
  setGiftNamed(id: string, named: boolean): Promise<void>;
  /** The charity marks received or thanked; Giving staff any status. */
  setGiftStatus(id: string, status: CharityGift['status']): Promise<void>;
  charityUpdates(): Promise<CharityUpdate[]>;
  postCharityUpdate(title: string, body: string): Promise<string>;
  deleteCharityUpdate(id: string): Promise<void>;
  volunteerRota(): Promise<VolunteerSlot[]>;
  saveVolunteerSlot(id: string | null, s: { title: string; startsAt: string; endsAt: string; place: string; spots: number; details: string }): Promise<string>;
  deleteVolunteerSlot(id: string): Promise<void>;
  volunteer(slotId: string, on: boolean): Promise<void>;
  /** The charity its own; the Giving team any (pass charityId). */
  ddItems(charityId?: string): Promise<DdItem[]>;
  saveDdItem(id: string | null, item: DdItemKind, title: string, file: FileRef | null, link: string, note: string, expiresOn: string | null): Promise<string>;
  /** The charity's own profile (no id), or one a donor family or staff may see. */
  charityProfile(charityId?: string): Promise<CharityProfile>;
  /** The charity, or the Giving team for any charity. */
  saveCharityProfile(charityId: string | null, p: CharityProfileFields): Promise<void>;
  /** Giving team: approve a charity's due diligence, or pause the approval. */
  approveCharity(charityId: string, on: boolean): Promise<void>;
  /** The thread between a charity and the Giving team. */
  charityMessages(charityId?: string): Promise<CharityMessage[]>;
  postCharityMessage(charityId: string | null, body: string): Promise<string>;
  /** Giving team: ask a charity for an impact report by a date. */
  requestCharityReport(charityId: string, title: string, dueOn: string, note: string): Promise<string>;
  deleteReportRequest(id: string): Promise<void>;
  /** The charity's own requests, or (Giving team) one charity's or all. */
  reportRequests(charityId?: string): Promise<ReportRequest[]>;
  /** The charity writes a report, answering a request or not. Outcomes, never money. */
  postCharityReport(requestId: string | null, title: string, period: string, summary: string, outcomes: ReportOutcome[], link: string): Promise<string>;
  charityReports(): Promise<CharityReport[]>;
  /** A family member asks to give in person to a charity the family gives to. */
  requestVisit(r: VisitRequest): Promise<string>;
  visits(): Promise<GivingVisit[]>;
  sendVisitToCharity(id: string, note: string): Promise<void>;
  respondVisit(id: string, accept: boolean, startsAt: string | null, place: string, arrival: string, note: string): Promise<void>;
  cancelVisit(id: string): Promise<void>;
  completeVisit(id: string): Promise<void>;
  reviewDdItem(id: string, status: DdItem['status'], note: string): Promise<void>;
  staffCharities(): Promise<StaffCharity[]>;
  /** Insights (D4): my own read and saved marks. */
  insightMarks(): Promise<InsightMark[]>;
  /** read/saved: true sets, false clears, undefined leaves as is. */
  markInsight(slug: string, read?: boolean, saved?: boolean): Promise<void>;
  /** Staff: how many family members read and saved each article. */
  insightCounts(): Promise<InsightCount[]>;
  featuredInsight(): Promise<string>;
  /** Operations only. Empty string means the newest article. */
  setFeaturedInsight(slug: string): Promise<void>;
  /** Earlier versions of a document, newest first, for anyone who may read it. */
  documentHistory(docId: string): Promise<DocVersion[]>;
  /** privateTo undefined = family thread; a member's id = that member's private thread with the advisor. */
  messages(familyId: string, privateTo?: string): Promise<Message[]>;
  sendMessage(familyId: string, body: string, privateTo?: string): Promise<Message>;
  tasks(familyId: string): Promise<Task[]>;
  setTaskDone(taskId: string, done: boolean): Promise<Task>;
  addOwnTask(title: string, due?: string): Promise<Task>;
  /** Move, re-order or edit a task (the database decides what each person may change). */
  updateTask(taskId: string, patch: TaskPatch): Promise<Task>;
  addTaskItem(taskId: string, title: string): Promise<TaskItem>;
  setTaskItemDone(itemId: string, done: boolean): Promise<void>;
  deleteTaskItem(itemId: string): Promise<void>;
  taskComments(taskId: string): Promise<TaskComment[]>;
  addTaskComment(taskId: string, body: string): Promise<TaskComment>;
  userName(userId: string): Promise<string>;
  /** Who at Entruvant has looked at or changed my family's information. */
  accessLog(): Promise<AuditEvent[]>;
  /** Record that a family member opened the portal or a section of it. Does nothing for anyone else. */
  logUsage(area: UsageArea): Promise<void>;
  /** Portal use: a family's, for its advisor; your own, for a family member. Last 12 months, newest first. */
  usage(familyId?: string): Promise<UsageEvent[]>;
  /** Your notifications, newest first (last 60). */
  notifications(): Promise<PortalNotification[]>;
  /** Mark some (ids) or all of yours as read. */
  markNotificationsRead(ids?: string[]): Promise<void>;
  /** Mark some of yours unread again (not cleared ones). */
  markNotificationsUnread(ids: string[]): Promise<void>;
  /** Clear some (ids) or all of yours out of the way (they become read); on = false brings the given ones back. */
  clearNotifications(ids?: string[], on?: boolean): Promise<void>;

  // Staff channels (0059): topic boards for the team only. Anyone else gets nothing and cannot post.
  /** Your channels, in order, each with posts since you last read it. Empty for anyone not on the team. */
  channels(): Promise<Channel[]>;
  /** A channel's posts, pinned first then newest, each with its replies. */
  channelFeed(channelId: string): Promise<ChannelPost[]>;
  channelPost(channelId: string, title: string, body: string): Promise<string>;
  channelReply(postId: string, body: string): Promise<string>;
  /** Your own posts only. */
  channelEditPost(postId: string, title: string, body: string): Promise<void>;
  /** Your own post or reply; Operations can remove any. */
  channelDelete(target: { postId?: string; replyId?: string }): Promise<void>;
  /** Operations only. */
  channelPin(postId: string, on: boolean): Promise<void>;
  /** Add a reaction to a post or a reply, or take it back if it is already yours. True when it is now on. */
  channelReact(target: { postId?: string; replyId?: string }, emoji: string): Promise<boolean>;
  /** Mark a channel read; with muted, mute or unmute it instead. */
  channelSeen(channelId: string, muted?: boolean): Promise<void>;
  /** Operations: add (id undefined) or change a channel. */
  channelSave(c: { id?: string; name: string; about: string; opsOnly: boolean; archived?: boolean }): Promise<string>;
  /** Whether you get an email when something is waiting (never what it is). */
  emailAlerts(): Promise<boolean>;
  setEmailAlerts(on: boolean): Promise<void>;

  // Roadmap votes: family members vote on items not built yet; families see only their own family's votes.
  myRoadmapVotes(): Promise<RoadmapVote[]>;
  /** Vote (or change your note), or take the vote back. Family members only. */
  roadmapVote(itemId: string, on: boolean, note?: string): Promise<void>;
  /** Every vote, with the family. Team only. */
  roadmapVoteList(): Promise<RoadmapVoteRow[]>;

  // Feature requests: anyone suggests; each person sees only their own; the team sees and answers all.
  submitFeatureRequest(title: string, body?: string): Promise<void>;
  myFeatureRequests(): Promise<FeatureRequest[]>;
  featureRequestList(): Promise<FeatureRequestRow[]>;
  answerFeatureRequest(id: string, status: RequestStatus, reply?: string, roadmapItem?: string): Promise<void>;

  // Community (families once it is open; staff always)
  communityOpen(): Promise<boolean>;
  communityFeed(): Promise<CommunityPost[]>;
  communityReplies(postId: string): Promise<CommunityReply[]>;
  communityPost(p: NewCommunityPost): Promise<void>;
  communityReply(postId: string, body: string, anonymous: boolean): Promise<void>;
  communityReport(kind: 'post' | 'reply', id: string, reason: string): Promise<void>;
  communityWithdraw(kind: 'post' | 'reply', id: string): Promise<void>;
  /** Staff: what is waiting for approval, and reported items. */
  communityQueue(): Promise<CommunityQueueItem[]>;
  communityModerate(kind: 'post' | 'reply', id: string, decision: 'approved' | 'declined', note?: string): Promise<void>;

  // Calendar: published gatherings and Entruvant events, plus the family's own dates.
  myCalendar(): Promise<CalendarEvent[]>;
  /** Answer for yourself; null takes the answer back. */
  replyEvent(eventId: string, going: boolean | null): Promise<void>;
  addFamilyEvent(title: string, starts: string, ends?: string, place?: string, note?: string): Promise<void>;
  deleteEvent(eventId: string): Promise<void>;
  /** Team: every event with planning notes and reply counts. */
  teamEvents(): Promise<TeamEvent[]>;
  /** F8: the Monday dashboard (team only, two-step). */
  teamDashboard(): Promise<import('./types').TeamDashboard>;
  eventReplies(eventId: string): Promise<EventReplyRow[]>;
  saveEvent(id: string | null, e: EventDraft): Promise<void>;
  publishEvent(id: string, on: boolean): Promise<void>;

  // Hours: the family's plan (allocated hours by stage); the team's log; invoicing (Ops lead)
  myHoursPlan(): Promise<PlanLine[]>;
  hourLines(familyId: string): Promise<HourLine[]>;
  saveHourLine(id: string | null, familyId: string, l: PlanLine & { position?: number }): Promise<void>;
  deleteHourLine(id: string): Promise<void>;
  applyStandardHours(familyId: string, children: number): Promise<void>;
  logTime(t: NewTime): Promise<void>;
  deleteTime(id: string): Promise<void>;
  timeEntries(familyId: string): Promise<TimeEntry[]>;
  hoursSummary(): Promise<HoursSummaryRow[]>;
  /** Marks billable time up to the date as invoiced; returns the hours marked. */
  markInvoiced(familyId: string, upto: string, ref: string): Promise<number>;

  // Time tracking (0051). Everyone their own; the Ops lead everyone's. Families never.
  saveTime(id: string | null, t: TimeDraft): Promise<string>;
  myTime(from: string, to: string, who?: string): Promise<MyTimeEntry[]>;
  /** A timesheet cell: make the day's timesheet time for this target add up to the hours. */
  setDayHours(day: string, target: TimeTarget, hours: number): Promise<void>;
  myTimer(): Promise<RunningTimer | null>;
  startTimer(t: TimeTarget & { taskId?: string; billable?: boolean; note?: string }): Promise<void>;
  /** Saves the running timer as an entry; returns the hours saved. */
  stopTimer(note?: string): Promise<number>;
  discardTimer(): Promise<void>;
  workLog(day: string): Promise<WorkLog>;
  submitWeek(weekStart: string): Promise<void>;
  decideWeek(userId: string, weekStart: string, approve: boolean, note?: string): Promise<void>;
  timesheetWeeks(from: string, to: string): Promise<TimesheetWeek[]>;
  requestTimeOff(r: { kind: TimeOffKind; starts: string; ends: string; halfDay: boolean; note: string }): Promise<string>;
  decideTimeOff(id: string, approve: boolean): Promise<void>;
  cancelTimeOff(id: string): Promise<void>;
  timeOff(from: string, to: string): Promise<TimeOff[]>;
  leaveBalance(userId?: string): Promise<LeaveBalance | null>;
  utilisation(from: string, to: string): Promise<UtilisationRow[]>;
  utilisationForecast(months: number): Promise<ForecastRow[]>;
  timePolicy(): Promise<TimePolicy | null>;
  saveTimePolicy(p: Omit<TimePolicy, 'people' | 'lockDate' | 'overtimeAllowed'>): Promise<void>;
  saveTimePerson(userId: string, p: Omit<TimePerson, 'userId' | 'name'>): Promise<void>;
  createInvoiceDraft(familyId: string, from: string, to: string): Promise<string>;
  invoiceEntry(invoiceId: string, entryId: string, include: boolean): Promise<void>;
  issueInvoice(invoiceId: string, ref: string, note: string): Promise<void>;
  deleteInvoiceDraft(invoiceId: string): Promise<void>;
  invoices(familyId?: string): Promise<InvoiceRow[]>;
  invoiceLines(invoiceId: string): Promise<InvoiceLine[]>;
  saveBooking(id: string | null, b: BookingDraft): Promise<string>;
  deleteBooking(id: string): Promise<void>;
  bookings(from: string, to: string): Promise<Booking[]>;
  hoursBudgets(): Promise<HoursBudget[]>;
  timeByPerson(from: string, to: string): Promise<TimeByPerson[]>;
  /** 0054: sales time per prospect. Your own; the Ops lead sees everyone's. */
  salesTime(from: string, to: string): Promise<SalesTimeRow[]>;

  // Admin console (Ops lead only)
  adminFamilies(): Promise<AdminFamily[]>;
  adminPeople(): Promise<AdminPerson[]>;
  adminOrgs(): Promise<AdminOrg[]>;
  adminAudit(): Promise<AdminAuditRow[]>;
  adminSetAdvisor(familyId: string, userId: string): Promise<void>;
  adminSetStage(familyId: string, stage: Stage): Promise<void>;
  adminSetAccount(userId: string, on: boolean): Promise<void>;
  adminSaveOrg(kind: 'partner' | 'charity', id: string | null, name: string): Promise<void>;
  adminDeleteTestFamily(familyId: string): Promise<void>;
  /** 0057. Nobody takes away their own Ops role; there is always one active Ops lead. */
  adminSetTeamRole(userId: string, role: TeamRole): Promise<void>;
  /** 0057. The deputy decides the Ops lead's own expense claims, and sees no other claims. */
  adminSetExpensesDeputy(userId: string, on: boolean): Promise<void>;
  adminOverview(): Promise<AdminOverview>;
  /** The access log and admin log between two dates (YYYY-MM-DD), at most 5,000 rows. */
  adminAuditBetween(from: string, to: string): Promise<AdminAuditRow[]>;
  setCommunityOpen(on: boolean): Promise<void>;

  // Forms (0049). The team writes and sends; a recipient answers their own; answers are read by the family's advisor or the sender.
  staffForms(): Promise<FormDef[]>;
  saveForm(id: string | null, title: string, intro: string, questions: FormQuestion[]): Promise<string>;
  archiveForm(id: string, archived: boolean): Promise<void>;
  /** Members: none or empty for every active member of the family. emailThem: one email each, never saying what. */
  sendForm(formId: string, familyId: string, members: string[] | null, due: string | null, message: string, emailThem: boolean): Promise<string>;
  /** Sent forms the caller may see; answers only with withAnswers (logged in the family's access log). */
  formSends(opts?: { familyId?: string; sendId?: string; withAnswers?: boolean }): Promise<FormSend[]>;
  closeFormSend(id: string, closed: boolean): Promise<void>;
  myForms(): Promise<MyForm[]>;
  saveFormAnswers(sendId: string, answers: FormAnswers, submit: boolean): Promise<void>;

  // Ratings and feedback (0052). Families rate courses, published documents and stages; anyone rates the portal.
  /** One rating per person per thing; giving it again replaces the earlier one. Operations is told there is feedback, never what. */
  giveRating(kind: FeedbackKind, target: string, rating: number, comment: string): Promise<void>;
  myRatings(): Promise<MyFeedback[]>;
  /** Operations: everything. An adviser: their own families'. */
  teamRatings(): Promise<TeamFeedback[]>;
  handleFeedback(id: string, status: FeedbackStatus, note: string): Promise<void>;

  // Expenses (0056). Staff claim back what they spent; Operations approves and marks paid. Nobody decides their own.
  myExpenses(): Promise<Expense[]>;
  /** Saves a claim not yet submitted (or sent back). Returns its id. */
  saveExpense(id: string | null, d: ExpenseDraft): Promise<string>;
  deleteExpense(id: string): Promise<void>;
  /** Each needs a receipt or a reason there is none. Operations is told there are claims, never how much. */
  submitExpenses(ids: string[]): Promise<number>;
  withdrawExpense(id: string): Promise<void>;
  /** Operations: every submitted claim. */
  teamExpenses(): Promise<Expense[]>;
  reviewExpense(id: string, decision: 'approve' | 'return', note: string): Promise<void>;
  payExpenses(ids: string[], ref: string): Promise<number>;

  // Finance (0058). Money is for Operations; Sales sees the rate card and builds quotes; a family sees only a proposal sent to them by name.
  /** G2. Sales and Operations read it; Operations keeps it. */
  rateCard(): Promise<Rate[]>;
  saveRate(id: string | null, d: RateDraft): Promise<string>;
  deleteRate(id: string): Promise<void>;
  /** Operations: all of it. Sales: the currency and the discount policy only. Anyone else: null. */
  financeSettings(): Promise<Partial<FinanceSettings> | null>;
  saveFinanceSettings(p: Partial<FinanceSettings>): Promise<void>;
  /** G1. Sales and Operations. */
  quotes(): Promise<Quote[]>;
  saveQuote(id: string | null, d: QuoteDraft): Promise<string>;
  duplicateQuote(id: string): Promise<string>;
  deleteQuote(id: string): Promise<void>;
  /** Operations agrees a discount above the policy, so Sales can send it. */
  approveQuoteDiscount(id: string): Promise<void>;
  /** To chosen members of the family who have signed in. They are told there is a proposal, never the price. */
  sendQuote(id: string, memberIds: string[]): Promise<void>;
  withdrawQuote(id: string): Promise<void>;
  /** A family member: proposals sent to them by name. */
  myProposals(): Promise<Proposal[]>;
  /** Accepting sets up the family's plan and budgets. */
  decideProposal(id: string, accept: boolean, reason: string): Promise<void>;
  /** G3. Operations. */
  budgets(): Promise<FamilyBudget[]>;
  saveBudget(familyId: string, stage: FinStage, d: BudgetDraft): Promise<void>;
  deleteBudget(familyId: string, stage: FinStage): Promise<void>;
  saveLineRate(lineId: string, d: LineRate): Promise<void>;
  /** G4. Operations. */
  saveStaffCost(userId: string, d: { from: string; costHour: number; overtimeHour?: number }): Promise<void>;
  deleteStaffCost(userId: string, from: string): Promise<void>;
  /** null amount goes back to the usual monthly figure. */
  saveOverheadMonth(month: string, amount: number | null, note: string): Promise<void>;
  /** G4, G6. Operations: the raw figures; src/finance.ts works out revenue, profit and forecast. */
  financeData(): Promise<FinanceData | null>;
  /** G7. Operations. */
  invoiceDetail(invoiceId: string): Promise<InvoiceDetail | null>;
  saveInvoiceExtra(invoiceId: string, d: { description: string; amount: number; lineId?: string }): Promise<string>;
  deleteInvoiceExtra(id: string): Promise<void>;
  /** null ref clears it. */
  markInvoicePaid(invoiceId: string, ref: string | null): Promise<void>;

  // Assistant (Phase C): families and the team. Answers only from what the person asking may see.
  /** Whether the assistant is switched on for this portal. */
  assistantOn(): boolean;
  /** The conversation so far, ending with the new question. */
  ask(turns: AssistantTurn[]): Promise<AssistantReply>;

  // Academy
  courses(familyId?: string): Promise<Course[]>;
  lessons(courseId: string): Promise<Lesson[]>;
  progress(familyId: string): Promise<LessonProgress[]>;
  completeLesson(lessonId: string, response?: string, file?: FileRef): Promise<LessonProgress>;
  /** Your notes, place, scores and feedback in a course, your family's discussion of it, and its sessions. */
  myCourse(courseId: string): Promise<MyCourse>;
  /** The lesson you were last in, for "Continue learning". */
  lastLesson(): Promise<{ lessonId: string; courseId: string; seconds: number; at: string } | null>;
  /** Remembers where you are in a lesson (seconds into a video). */
  touchLesson(lessonId: string, seconds?: number): Promise<void>;
  /** Private notes: only you ever read them. Empty removes the note. */
  saveLessonNote(lessonId: string, body: string): Promise<void>;
  /** Discussion with your family and advisor. Advisors pass the family. */
  addLessonComment(lessonId: string, body: string, familyId?: string): Promise<void>;
  deleteLessonComment(id: string): Promise<void>;
  /** Marks a knowledge check on the server; completes the lesson at or above its pass mark. */
  submitQuiz(lessonId: string, choices: number[]): Promise<QuizResult>;
  /** Your own monthly connections, oldest first. Cancelled ones and private notes never come back. */
  myConnections(): Promise<Connection[]>;
  /** Before a connection: what has moved, what has stalled, where you would like help. */
  saveConnectionPrep(id: string, moved: string, stalled: string, help: string): Promise<void>;

  // Advisor
  myFamilies(): Promise<Family[]>;
  family(familyId: string): Promise<Family>;
  createFamily(name: string): Promise<Family>;
  setStage(familyId: string, stage: Stage): Promise<Family>;
  inviteMember(familyId: string, name: string, email: string, relation: string): Promise<Invitation>;
  invitations(familyId: string): Promise<(Invitation & { user: User })[]>;
  saveDocument(doc: Partial<Doc> & { familyId: string; title: string; body: string; kind: Doc['kind'] }): Promise<Doc>;
  publishDocument(docId: string): Promise<Doc>;
  /** Advisor: create or rename a folder (one level of subfolders). */
  saveFolder(f: { id?: string; familyId: string; parentId?: string; name: string }): Promise<DocFolder>;
  /** Advisor: remove an empty folder. */
  deleteFolder(folderId: string): Promise<void>;
  /** Advisor: file any of the family's documents, uploads included, or unfile it with null. */
  fileDocument(docId: string, folderId: string | null): Promise<void>;
  addTask(familyId: string, title: string, assigneeId?: string, due?: string, priority?: TaskPriority): Promise<Task>;
  /** Staff: a task for a family member, a colleague, or the whole family; team-only or visible to the family. */
  createTask(t: NewTask): Promise<Task>;
  // ---- B2 Giving. Staff = the family's advisor or its Giving advisor.
  /** Families whose giving this staff member works on (as advisor or Giving advisor). */
  givingFamilies(): Promise<Family[]>;
  setGivingAdvisor(familyId: string, userId: string | null): Promise<void>;
  /** The family's advisor chooses which Discovery tracks it walks. */
  setTracks(familyId: string, tracks: NonNullable<Family['tracks']>): Promise<void>;
  /** Strategies the caller may see (families: shared and final only), newest draft first, with focus areas. */
  givingStrategies(familyId: string): Promise<GivingStrategy[]>;
  /** Staff: start the family's first draft, or update a draft's words. */
  saveGivingStrategy(s: { id?: string; familyId: string; title: string; purpose: string; principles: string }): Promise<GivingStrategy>;
  saveGivingArea(a: Partial<GivingArea> & Pick<GivingArea, 'strategyId' | 'name'>): Promise<GivingArea>;
  deleteGivingArea(areaId: string): Promise<void>;
  shareGivingStrategy(strategyId: string): Promise<void>;
  finaliseGivingStrategy(strategyId: string): Promise<void>;
  newGivingDraft(strategyId: string): Promise<string>;
  givingReviews(strategyId: string): Promise<GivingReview[]>;
  reviewGivingStrategy(strategyId: string, decision: GivingReview['decision']): Promise<void>;
  givingComments(strategyId: string): Promise<GivingComment[]>;
  addGivingComment(strategyId: string, body: string, split?: Record<string, number>): Promise<GivingComment>;
  /** Due diligence requests the caller may see; staff see every request for their families. */
  ddRequests(familyId?: string): Promise<DDRequest[]>;
  requestDueDiligence(r: DDNew): Promise<DDRequest>;
  updateDueDiligence(id: string, patch: DDPatch): Promise<DDRequest>;
  /** The Entruvant team, with roles, two-step and last sign-in (staff only). */
  team(): Promise<TeamMember[]>;
  /** Every message in every family this advisor looks after, newest first. */
  allMessages(): Promise<Message[]>;
  /** Every task in every family this advisor looks after. */
  allTasks(): Promise<Task[]>;
  activity(familyId: string): Promise<AuditEvent[]>;
  saveCourse(c: Partial<Course> & Pick<Course, 'title' | 'summary' | 'stage'>): Promise<Course>;
  saveLesson(l: Partial<Lesson> & Pick<Lesson, 'courseId' | 'title' | 'kind' | 'body'>): Promise<Lesson>;
  deleteLesson(id: string): Promise<void>;
  /** Moves a lesson up (-1) or down (1) within its course. */
  moveLesson(id: string, dir: -1 | 1): Promise<void>;
  /** Knowledge check answers (option index per question), team only. */
  quizKey(lessonId: string): Promise<number[]>;
  saveQuizKey(lessonId: string, answers: number[]): Promise<void>;
  /** Feedback on one member's assignment; only they and the advisor see it. */
  giveFeedback(userId: string, lessonId: string, body: string): Promise<void>;
  teamAcademy(familyId: string): Promise<TeamAcademy>;
  /** A member's profile and badges: themselves, their family, their advisor; other families only if the member made it public. */
  memberProfile(userId: string): Promise<MemberProfile>;
  /** Family members only: a short line about yourself, and whether other Entruvant families may see your profile. */
  saveMyProfile(about: string, isPublic: boolean): Promise<void>;
  /** B22: anyone's profile card, as far as the caller may see it. */
  profileCard(userId: string): Promise<ProfileCard>;
  /** Your own card. "public" only counts for family members. */
  saveMyCard(card: ProfileCardFields): Promise<void>;
  /** The team, for the "Reports to" choice. Empty for anyone who is not on the team. */
  teamPeople(): Promise<{ id: string; name: string }[]>;
  /** Your photograph: a JPEG data URL the app has already shrunk, or null to remove it. */
  setMyPhoto(jpegDataUrl: string | null): Promise<void>;
  /** Photograph links for people in a list; only those the caller may see. */
  photosFor(userIds: string[]): Promise<Record<string, string>>;
  /** Every badge in a family, for the family and its advisor. */
  familyBadges(familyId: string): Promise<FamilyBadge[]>;
  courseSessions(courseId: string): Promise<CourseSession[]>;
  saveCourseSession(s: Partial<CourseSession> & Pick<CourseSession, 'courseId' | 'starts'>): Promise<string>;
  deleteCourseSession(id: string): Promise<void>;
  /** Connections the caller runs or advises on, for one family or all. Private notes included. */
  staffConnections(familyId?: string): Promise<StaffConnection[]>;
  /** The family's advisor schedules a participant's year (up to 12 monthly connections). */
  scheduleConnections(s: ConnectionSeries): Promise<number>;
  /** Move, cancel, reassign or set the agenda. */
  updateConnection(id: string, patch: ConnectionPatch): Promise<void>;
  /** Afterwards: held or missed, progress, notes for the participant and private notes. */
  recordConnection(id: string, r: ConnectionRecord): Promise<void>;
  outbox(): Promise<OutboxEvent[]>;
  /** A HubSpot deal pipeline (Entruvant team only); with no id, the busiest one. */
  pipeline(pipelineId?: string): Promise<Pipeline>;
  /** Calls booked in HubSpot between two times (Entruvant team only). */
  calls(from: string, to: string): Promise<CallDay>;
  /** Everything HubSpot holds about one deal (Entruvant team only). */
  /** Your HubSpot tasks, meetings and contacts' key dates, read live (staff). */
  salesReminders(): Promise<SalesReminders>;
  deal(dealId: string): Promise<DealDetail>;
  /** Who would be invited from this HubSpot deal. */
  accessPreview(dealId: string): Promise<AccessPreview>;
  /** Create the family from a HubSpot deal and email the contact their invitation. */
  sendAccess(dealId: string, contactId: string, familyName: string): Promise<{ familyId: string; email: string; emailed: boolean; code: string }>;

  // Partner
  cohortSummaries(): Promise<CohortSummary[]>;
  partnerFamilies(): Promise<PartnerFamilyView[]>;
  introductions(): Promise<Introduction[]>;
  submitIntroduction(i: Pick<Introduction, 'familyName' | 'contactName' | 'contactEmail' | 'note' | 'cohortId'>): Promise<Introduction>;

  // Advisor view of partner introductions
  allIntroductions(): Promise<Introduction[]>;
  setIntroductionStatus(id: string, status: Introduction['status']): Promise<Introduction>;
}
