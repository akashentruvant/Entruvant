// The product roadmap. The team sees everything, with targets and owners.
// Families and partners see only items marked for them, in their own words,
// as Now / Next / Later: no dates, so nothing reads as a promise.
// Keep in step with PLAN.md and the changelog (src/changelog.ts).

import type { Audience } from './changelog';

export type RStatus = 'done' | 'in_progress' | 'planned' | 'exploring' | 'parked';
export type Horizon = 'now' | 'next' | 'later' | 'shipped';

export interface RItem {
  id: string;
  title: string;
  project: string;
  status: RStatus;
  horizon: Horizon;
  /** Team only. */
  target?: string;
  owner?: string;
  detail: string;
  /** Who it affects. The team always sees it. */
  for: Audience[];
  /** Wording for families / partners, if different from the title and detail. */
  family?: { title: string; detail: string };
  partner?: { title: string; detail: string };
}

export const PROJECTS: { id: string; name: string; when: string }[] = [
  { id: 'A', name: 'Staff can use it', when: 'done, except moving the code to an Entruvant GitHub organisation' },
  { id: 'B', name: 'Release 1 modules', when: 'mostly live by 10 Dec; Giving journey strand from 5 Jan' },
  { id: 'C', name: 'AI assistant', when: 'prototype built 10 Dec on TEST; off for families until zero retention and TechVision\u2019s review' },
  { id: 'D', name: 'Release 2', when: 'built and live 9 Dec, Community closed to families' },
  { id: 'E', name: 'TechVision: finishing and security', when: 'mid-Jan – end Feb; before any real family signs in (needs A9 first)' },
  { id: 'F', name: 'Our own CRM', when: 'write to HubSpot early Jan; decide by end of March' },
  { id: 'G', name: 'Finance', when: 'expenses built 10 Dec; quotes in Feb; budgets and profit March–April' },
];

export const ROADMAP: RItem[] = [
  // ---------------- A
  { id: 'A1', project: 'A', title: 'Staff accounts', status: 'done', horizon: 'shipped', owner: 'Akash', for: ['team'], detail: 'Accounts for Akash, Bob, Lawrence and Heath, each with a role.' },
  { id: 'A3', project: 'A', title: 'Password reset', status: 'done', horizon: 'shipped', for: ['team', 'family', 'partner'], detail: 'Emailed one-hour link; signs out every session; logged.',
    family: { title: 'Reset your own password', detail: 'From the sign-in page, by email.' }, partner: { title: 'Reset your own password', detail: 'From the sign-in page, by email.' } },
  { id: 'A4', project: 'A', title: 'Two-step verification', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Authenticator app; required for staff, offered to everyone; enforced by the database.',
    family: { title: 'Two-step verification', detail: 'Extra protection for your account, under Security.' } },
  { id: 'A5', project: 'A', title: 'Google and Microsoft sign-in', status: 'parked', horizon: 'later', for: ['team'], detail: 'Parked 8 Dec. Matched to the invited email if picked up again.' },
  { id: 'A7', project: 'A', title: 'Separate test database', status: 'done', horizon: 'shipped', owner: 'Claude', for: ['team'], detail: 'Done 9 Dec: a TEST project built from the code alone; live checks run there by default.' },
  { id: 'A8', project: 'A', title: 'Download my information, deletion requests', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Families download everything; deletion requests go to their advisor; the 7-year access log is kept.',
    family: { title: 'Your information, your choice', detail: 'Download everything we hold about you, or ask for it to be deleted.' } },
  { id: 'A9', project: 'A', title: 'Code moved to an Entruvant GitHub organisation', status: 'planned', horizon: 'now', target: 'overdue (was 12 Dec)', owner: 'Akash', for: ['team'], detail: 'Five minutes for Akash; needed before TechVision starts. Still the one open item from project A.' },

  // ---------------- B
  { id: 'B1', project: 'B', title: 'Tasks: shared board and list', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Status, priority, notes, checklists, comments, drag and drop; advisor view across all families.',
    family: { title: 'Tasks you work on together', detail: 'Board and list, checklists and comments with your family and advisor.' } },
  { id: 'B2', project: 'B', title: 'Giving: strategy, review, split, due diligence', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Draft, shared and final versions; family review and suggested split; due diligence requests to the Giving advisor.',
    family: { title: 'Your Giving Strategy', detail: 'Read, comment on and review your Giving Strategy, and ask us to look into an organisation before you give.' } },
  { id: 'B2.8', project: 'B', title: 'Giving strand inside each journey stage', status: 'exploring', horizon: 'next', target: '5–9 Jan, if path agreed', owner: 'Lawrence', for: ['team', 'family'], detail: 'From Lawrence’s critical path: Overview, Discovery 1 and 2, Cornerstone presentation, Blueprint strategy, Cadence, Mantle. Waiting for the team to agree the path.',
    family: { title: 'Giving as part of your journey', detail: 'Giving conversations woven into each stage, rather than a separate process.' } },
  { id: 'B2.9', project: 'B', title: 'Giving Discovery questions', status: 'exploring', horizon: 'next', target: '5–9 Jan, if path agreed', owner: 'Lawrence', for: ['team', 'family'], detail: 'Questions per member with sharing levels; summaries sent back for corrections; “no attribution” for the Cornerstone presentation.',
    family: { title: 'Giving Discovery in the portal', detail: 'Answer giving questions privately, and correct our summary before anyone else sees it.' } },
  { id: 'B2.10', project: 'B', title: 'Giving self-checklist over time', status: 'exploring', horizon: 'next', target: '5–9 Jan, if path agreed', for: ['team', 'family'], detail: 'Rated each quarter or half-year at Cadence.',
    family: { title: 'See your giving progress over time', detail: 'A short check-in each quarter or half-year.' } },
  { id: 'B3', project: 'B', title: 'Academy: video, knowledge checks, certificates, badges', status: 'done', horizon: 'shipped', owner: 'Bob', for: ['team', 'family'], detail: 'Academy 2, live 9 Dec: sections, video with resume, knowledge checks, live sessions, certificates and course badges.',
    family: { title: 'A richer Academy', detail: 'Videos that remember where you stopped, short knowledge checks, live sessions, certificates and a badge for each course you finish.' } },
  { id: 'B4', project: 'B', title: 'Documents: folders, search, versions, PDF', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 9–10 Dec: folders and subfolders, search, kept versions, a PDF viewer, sharing a personal document with the family, print to PDF, the Giving Strategy as a PDF.',
    family: { title: 'Documents in folders, as PDFs', detail: 'Folders, search, earlier versions kept, and every document readable or downloadable as a PDF.' } },
  { id: 'B5', project: 'B', title: 'Ten areas over time', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Every check-in kept: first and latest, which areas moved, hopes from a year ago reached, a chart per area; sliders save as they move. Seen by the person and their advisers only. Migration 0053.',
    family: { title: 'Your ten areas over time', detail: 'See how each area has moved since you began, and whether you reached what you hoped for a year ago.' } },
  { id: 'B6', project: 'B', title: 'Notifications', status: 'done', horizon: 'shipped', for: ['team', 'family', 'partner'], detail: 'Notification centre and email alerts, with no private content in emails.',
    family: { title: 'Notifications', detail: 'A heads-up when something needs you. Emails never contain anything private.' }, partner: { title: 'Notifications', detail: 'A heads-up when an introduction moves on.' } },
  { id: 'B7', project: 'B', title: 'Calendar: gatherings, events and family dates', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 9 Dec: one calendar per family with gatherings, Entruvant events and the family’s own dates; month view; add to any calendar.',
    family: { title: 'Sessions in your calendar', detail: 'Add sessions and gatherings to your own calendar in one tap.' } },
  { id: 'B8', project: 'B', title: 'Admin console', status: 'done', horizon: 'shipped', owner: 'Akash', for: ['team'], detail: 'Live 9 Dec: create families and members, partners and charities, audit log, the build log. Second part live 10 Dec: Needs attention, team roles, an expenses deputy, two-step per account, the log by dates with download.' },
  { id: 'B9', project: 'B', title: 'Home: a desk per role; family week at a glance', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Staff: a desk per role on This week (headline figures and a ranked Do next), 8–10 Dec. Family: the week at a glance.',
    family: { title: 'A clearer home page', detail: 'Your week at a glance: what is next, what is new, who is waiting on you.' } },
  { id: 'B10', project: 'B', title: 'Phone and accessibility', status: 'in_progress', horizon: 'now', target: 'phone done; WCAG pass and home-screen install 22–23 Dec', for: ['team', 'family', 'partner'], detail: 'Phone layout 8 Dec; 10 Dec: no page scrolls sideways, tables of figures in even columns, buttons in line with their fields. Still to do: our own WCAG 2.1 AA pass, and installable on the home screen.',
    family: { title: 'The portal on your phone', detail: 'Done: a proper phone layout. Next: add it to your home screen like an app.' }, partner: { title: 'The portal on your phone', detail: 'Done: a proper phone layout. Next: add it to your home screen.' } },
  { id: 'B11', project: 'B', title: 'What’s new and this roadmap', status: 'done', horizon: 'shipped', for: ['team', 'family', 'partner'], detail: 'Changelog and roadmap, each person seeing what affects them.',
    family: { title: 'What’s new and what’s coming', detail: 'See what has changed and what is planned for you.' }, partner: { title: 'What’s new and what’s coming', detail: 'See what has changed and what is planned for partners.' } },
  { id: 'B18', project: 'B', title: 'Roadmap votes', status: 'done', horizon: 'shipped', owner: 'Akash', for: ['team', 'family'], detail: 'Live 9 Dec: family members say they would use an item not yet built, with a line on why; the team sees every vote.',
    family: { title: 'Tell us what you would use', detail: 'Open anything on this roadmap that is not built yet and tell us you would use it, with a line on why if you like. Only your family and the Entruvant team see your vote.' } },
  { id: 'B19', project: 'B', title: 'Answers: twelve questions and three ways to share', status: 'planned', horizon: 'next', target: 'Jan', for: ['team', 'family'], detail: 'Question list with Open / Answered. Private; the point without my name (advisor paraphrases); my own words to chosen family members.',
    family: { title: 'More say over who reads your answers', detail: 'See all twelve questions at once. For each answer choose: private, the point without your name, or your own words for the family members you pick.' } },
  { id: 'B20', project: 'B', title: 'My journey page', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Built 10 Dec: the seven stages in full, what each involves and what the family has done.',
    family: { title: 'My journey', detail: 'A page for your whole journey: every stage, what it involves and what you have already done.' } },
  { id: 'B22', project: 'B', title: 'Profiles for everyone', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 10 Dec: a profile for everyone (photo in private storage, removable), with what each person chooses to share.',
    family: { title: 'Your profile and photo', detail: 'Add a photo and a few lines about yourself if you would like. Remove them at any time.' } },

  // ---------------- B, added 10 Dec (built 9–10 Dec)
  { id: 'B23', project: 'B', title: 'Discovery in three tracks', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 9 Dec: Family, Business and Giving Discovery, each 100 questions in ten areas, with sharing per answer.',
    family: { title: 'Discovery in three tracks', detail: 'Family, Business and Giving Discovery: answer at your own pace and choose who reads each answer.' } },
  { id: 'B23F', project: 'B', title: 'Forms and questionnaires', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 10 Dec: staff write a form once and send it to a family or chosen members; answers kept and exported.',
    family: { title: 'Questionnaires from your advisor', detail: 'Short forms sent to you in the portal, saved as you go.' } },
  { id: 'B24', project: 'B', title: 'Hours and time tracking', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 9–10 Dec: each family\u2019s plan of hours; timer, day view, weekly timesheets, approvals, time off, utilisation, forecast, bookings, invoice drafts (hours only). Ops tabs built 10 Dec, release waiting.',
    family: { title: 'The time set aside for your family', detail: 'See the hours planned for each part of your journey.' } },
  { id: 'B28', project: 'B', title: 'Month calendar', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 9 Dec: a month grid for family and team calendars.',
    family: { title: 'Your calendar by the month', detail: 'See the month at a glance, with each day\u2019s events below.' } },
  { id: 'B29', project: 'B', title: 'Academy badges and member profiles', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 9 Dec: a badge per course finished; a short profile per family member.',
    family: { title: 'Course badges', detail: 'A badge for every course you finish, kept on your profile.' } },
  { id: 'B30', project: 'B', title: 'Travel preferences', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 9 Dec: a form per person per trip with set choices; no passport details.',
    family: { title: 'Travel preferences', detail: 'Tell us once how you like to travel for each gathering. We never ask for passport details here.' } },
  { id: 'B31', project: 'B', title: 'Ratings and feedback', status: 'done', horizon: 'shipped', for: ['team', 'family', 'partner'], detail: 'Live 10 Dec: families rate courses, documents and finished stages; anyone rates the portal; a Feedback inbox for the team.',
    family: { title: 'Tell us how we are doing', detail: 'Rate courses, documents and each stage once finished. Only your advisor and our Operations lead read it.' },
    partner: { title: 'Tell us how we are doing', detail: 'Rate the portal from the Suggest a feature page.' } },
  { id: 'B32', project: 'B', title: 'Sales time and HubSpot reminders', status: 'in_progress', horizon: 'now', target: 'live 10 Dec; HubSpot reminders live, key dates off', owner: 'Heath', for: ['team'], detail: 'Sales time by prospect and step, and time to convert; HubSpot tasks, meetings and key dates on the Sales desk (read live, never notes); Ops can give a task to any family. Migrations 0054–0055; needs the HubSpot key to read tasks.' },
  { id: 'B34', project: 'B', title: 'Docs', status: 'done', horizon: 'shipped', owner: 'Akash', for: ['team', 'family', 'partner'], detail: 'Live 10 Dec: docs inside the portal for each kind of account (families, partners, charities, the team), in sections with search, contents and previous and next. Each person sees only their own guide; the team reads them all.',
    family: { title: 'Docs', detail: 'A guide to every part of your portal, with search, from the menu.' },
    partner: { title: 'Docs', detail: 'A guide to your partner portal, with search, from the menu.' } },
  // ---------------- C
  { id: 'C1', project: 'C', title: 'Assistant on every page', status: 'in_progress', horizon: 'next', target: 'prototype on TEST; off until C2 and E2', for: ['team', 'family'], detail: 'Prototype built 10 Dec: answers from portal data first, reading only what the person may see; switched off for real families until zero retention (C2) and TechVision’s review (E2).',
    family: { title: 'An assistant that knows your journey', detail: 'Ask questions about your journey and documents. It only ever sees what you can see.' } },
  { id: 'C2', project: 'C', title: 'No-training, no-retention AI provider', status: 'planned', horizon: 'now', target: 'before any family uses the assistant', owner: 'Akash', for: ['team'], detail: 'Anthropic does not train on our data; zero retention needs a signed agreement with Anthropic. Open.' },
  { id: 'C3', project: 'C', title: 'Assistant logging and safety', status: 'in_progress', horizon: 'now', target: 'built 10 Dec; TechVision to test', for: ['team'], detail: 'Built 10 Dec: every answer logged for 90 days, read-only tools, limits per round and per day.' },

  // ---------------- D
  { id: 'D1', project: 'D', title: 'Partner portal, full', status: 'done', horizon: 'shipped', owner: 'Heath', for: ['team', 'partner'], detail: 'Live 9 Dec: opportunity, cohorts, joint plan and tasks, impact, co-branded documents, agreement outline.',
    partner: { title: 'The full partnership in one place', detail: 'Cohorts, a joint plan with shared tasks, impact reporting and co-branded materials.' } },
  { id: 'D2', project: 'D', title: 'Charity portal', status: 'done', horizon: 'shipped', owner: 'Lawrence', for: ['team', 'family'], detail: 'Live 9 Dec (phases 1 and 2): gifts with no amounts, volunteer rota, due diligence documents, updates and reports to donors; anonymous unless the family names itself.',
    family: { title: 'Hear from the organisations you support', detail: 'Updates from charities you give to. You choose whether they know your name.' } },
  { id: 'D3', project: 'D', title: 'Community', status: 'in_progress', horizon: 'next', target: 'built; closed to families until moderation is staffed', for: ['team', 'family'], detail: 'Built 9 Dec: forum, groups, family-only posts, gatherings, moderation. Switched off for families from the admin console.',
    family: { title: 'Community', detail: 'Meet other Entruvant families: groups, gatherings and conversations, moderated.' } },
  { id: 'D4', project: 'D', title: 'Insights', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Live 9 Dec: entruvant.com articles inside the portal, featured, recommended by stage, saved.',
    family: { title: 'Insights', detail: 'Our articles on legacy, succession and stewardship inside the portal, with the ones that fit where your family is on the journey picked out for you.' } },
  { id: 'D5', project: 'D', title: 'Specialists', status: 'done', horizon: 'shipped', owner: 'Akash', for: ['team', 'family'], detail: 'Live 9 Dec: vetted firms by category; a request goes to Ops and the family’s advisor; commercial relationships disclosed first.',
    family: { title: 'Trusted specialists', detail: 'Firms we have met and checked, from cyber security to tax. Ask us for an introduction; we tell you about any commercial relationship first and share nothing without your say.' } },

  // ---------------- E
  { id: 'E1', project: 'E', title: 'Independent penetration test', status: 'planned', horizon: 'next', target: 'mid-Jan – end Feb', owner: 'TechVision', for: ['team'], detail: 'Criticals fixed in 7 days, highs in 30.' },
  { id: 'E2', project: 'E', title: 'Review of database rules and server functions', status: 'planned', horizon: 'next', target: 'mid-Jan – end Feb', owner: 'TechVision', for: ['team'], detail: 'Plus an adversarial test of the assistant.' },
  { id: 'E3', project: 'E', title: 'Extra encryption and key rotation', status: 'planned', horizon: 'next', target: 'mid-Jan – end Feb', owner: 'TechVision', for: ['team'], detail: 'For answers, ratings and anything sensitive.' },
  { id: 'E5', project: 'E', title: 'Backups and restore tests', status: 'planned', horizon: 'now', target: 'before first family, early March', owner: 'Akash', for: ['team'], detail: 'Supabase Pro, point-in-time recovery, quarterly restore test, status page.' },
  { id: 'E8', project: 'E', title: 'Session controls and passkeys', status: 'planned', horizon: 'later', owner: 'TechVision', for: ['team', 'family'], detail: 'Passkeys built 9 Dec and waiting on Supabase support. Still to do: see and end your sessions, new-device alerts, step-up checks.',
    family: { title: 'More control over your sign-ins', detail: 'See and end your sessions, alerts on new devices, and passkeys.' } },
  { id: 'E11', project: 'E', title: 'Independent accessibility audit', status: 'planned', horizon: 'later', owner: 'TechVision', for: ['team'], detail: 'WCAG 2.1 AA.' },

  // ---------------- F
  { id: 'F1', project: 'F', title: 'HubSpot pipeline in the portal', status: 'done', horizon: 'shipped', for: ['team'], detail: 'Pipeline board and deal page, live from HubSpot.' },
  { id: 'F2', project: 'F', title: 'Write to HubSpot from the portal', status: 'planned', horizon: 'next', target: '5–9 Jan', owner: 'Heath', for: ['team'], detail: 'Move stages, add notes, log calls and meetings, create tasks, edit key fields.' },
  { id: 'F3', project: 'F', title: 'Our own records, mirrored', status: 'exploring', horizon: 'later', target: 'Feb', for: ['team'], detail: 'People, organisations and deals in our database, synced both ways; search across everything.' },
  { id: 'F4', project: 'F', title: 'Relationship timeline per family', status: 'exploring', horizon: 'later', target: 'Feb', for: ['team'], detail: 'CRM activity joined with the portal journey, partners, charities and introductions.' },
  { id: 'F5', project: 'F', title: 'Decide: keep or drop HubSpot', status: 'planned', horizon: 'later', target: 'end of March', owner: 'Akash', for: ['team'], detail: 'If F2–F4 cover daily work, drop to the free tier or keep HubSpot for email only.' },
  { id: 'F8', project: 'F', title: 'Management dashboard', status: 'in_progress', horizon: 'now', target: 'first part built 10 Dec', owner: 'Akash', for: ['team'], detail: 'One page for the team each Monday: pipeline and conversion (HubSpot), families by stage and how long they have been there, families that look stuck, Academy and Discovery progress, giving activity and charity readiness (counts, never amounts), partner introductions. Numbers chosen from Heath, Bob and Lawrence\u2019s answers (question A5). Counts only: never what a family wrote. Needs F3 for anything beyond the pipeline.' },
  // ---------------- G: Finance. Amounts seen by the Ops lead (and Heath for quotes) only; never by families except their own proposal; never Giving amounts.
  { id: 'G1', project: 'G', title: 'Quotes and proposals', status: 'in_progress', horizon: 'now', target: 'built 10 Dec; to TEST and live with 0058', owner: 'Heath', for: ['team', 'family'], detail: 'Built 10 Dec: Sales and Operations build a quote from the rate card (stages, hours, fixed or hourly, discounts by line or whole), duplicate it as a new version, and send it to chosen family members, who read and accept or decline it in the portal. Discounts above the Sales limit need Operations. Accepting sets up the plan, line rates and stage budgets. Migration 0058.',
    family: { title: 'Your proposal in the portal', detail: 'Read your proposal, ask questions and accept it, all in one place.' } },
  { id: 'G2', project: 'G', title: 'Rate cards', status: 'in_progress', horizon: 'now', target: 'built 10 Dec; to TEST and live with 0058', owner: 'Akash', for: ['team'], detail: 'Built 10 Dec: services and prices kept once (Operations edits, Sales reads) and pulled into any quote; changing a price never changes a quote already made.' },
  { id: 'G3', project: 'G', title: 'Family budgets: fixed fee, time and materials, non-billable', status: 'in_progress', horizon: 'now', target: 'built 10 Dec; to TEST and live with 0058', for: ['team'], detail: 'Built 10 Dec: a budget per stage from the accepted proposal; Operations told once at the warning level; a cap refuses more billable time except from Operations; per-line rates (fixed, hourly, included).' },
  { id: 'G4', project: 'G', title: 'Cost rates, overheads and profitability', status: 'in_progress', horizon: 'now', target: 'built 10 Dec; to TEST and live with 0058', owner: 'Akash', for: ['team'], detail: 'Built 10 Dec: each person’s cost an hour from a date, with overtime; overheads by month; profit and margin by month, family and stage; warnings for missing cost rates.' },
  { id: 'G5', project: 'G', title: 'Expenses', status: 'in_progress', horizon: 'now', target: 'first part live 10 Dec', owner: 'Akash', for: ['team'], detail: 'Built 10 Dec: staff claim what they spent, with a receipt or a reason; Operations approves or sends back, then marks paid. Amounts seen by the claimant and Operations only; nobody decides their own claim. Migration 0056.' },
  { id: 'G6', project: 'G', title: 'Revenue recognition and forecast revenue', status: 'in_progress', horizon: 'now', target: 'built 10 Dec; to TEST and live with 0058', for: ['team'], detail: 'Built 10 Dec: revenue counted as work is done (hourly at its rate, fixed fees by share of hours); forecast of agreed revenue over six months, spread by booked time; proposals waiting listed apart.' },
  { id: 'G7', project: 'G', title: 'Invoices with amounts, linked to the accounts system', status: 'in_progress', horizon: 'now', target: 'built 10 Dec; accounts link waits on the system', owner: 'Akash', for: ['team'], detail: 'Built 10 Dec: invoice drafts carry amounts (time at line rates, fixed-fee instalments, other charges, VAT), a due date and a paid mark, with a file for the accounts system. A direct link waits for the choice of accounts system.' },
  { id: 'G8', project: 'G', title: 'Approval policies for time and expenses', status: 'in_progress', horizon: 'now', target: 'built 10 Dec; to TEST and live with 0058', for: ['team'], detail: 'Built 10 Dec: invoice approved timesheet weeks only (optional), a receipt above a set amount, a note to approve claims above a set amount, the Sales discount limit; nobody approves their own.' },
];
