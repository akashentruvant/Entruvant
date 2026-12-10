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
  { id: 'A', name: 'Staff can use it', when: 'by 19 Dec' },
  { id: 'B', name: 'Release 1 modules', when: '9 Dec – 16 Jan' },
  { id: 'C', name: 'AI assistant', when: 'prototype 12–23 Jan, then TechVision tests' },
  { id: 'D', name: 'Release 2', when: 'partners late Jan; the rest Feb–March' },
  { id: 'E', name: 'TechVision: finishing and security', when: 'mid-Jan – end Feb; before any real family signs in' },
  { id: 'F', name: 'Our own CRM', when: 'write to HubSpot early Jan; decide by end of March' },
  { id: 'G', name: 'Finance', when: 'quotes first (Feb), then budgets and profit (March–April)' },
];

export const ROADMAP: RItem[] = [
  // ---------------- A
  { id: 'A1', project: 'A', title: 'Staff accounts', status: 'done', horizon: 'shipped', owner: 'Akash', for: ['team'], detail: 'Accounts for Akash, Bob, Lawrence and Heath, each with a role.' },
  { id: 'A3', project: 'A', title: 'Password reset', status: 'done', horizon: 'shipped', for: ['team', 'family', 'partner'], detail: 'Emailed one-hour link; signs out every session; logged.',
    family: { title: 'Reset your own password', detail: 'From the sign-in page, by email.' }, partner: { title: 'Reset your own password', detail: 'From the sign-in page, by email.' } },
  { id: 'A4', project: 'A', title: 'Two-step verification', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Authenticator app; required for staff, offered to everyone; enforced by the database.',
    family: { title: 'Two-step verification', detail: 'Extra protection for your account, under Security.' } },
  { id: 'A5', project: 'A', title: 'Google and Microsoft sign-in', status: 'parked', horizon: 'later', for: ['team'], detail: 'Parked 8 Dec. Matched to the invited email if picked up again.' },
  { id: 'A7', project: 'A', title: 'Separate test database', status: 'planned', horizon: 'now', target: '9–12 Dec', owner: 'Claude', for: ['team'], detail: 'Tests never touch live data.' },
  { id: 'A8', project: 'A', title: 'Download my information, deletion requests', status: 'done', horizon: 'shipped', for: ['team', 'family'], detail: 'Families download everything; deletion requests go to their advisor; the 7-year access log is kept.',
    family: { title: 'Your information, your choice', detail: 'Download everything we hold about you, or ask for it to be deleted.' } },
  { id: 'A9', project: 'A', title: 'Code moved to an Entruvant GitHub organisation', status: 'planned', horizon: 'now', target: '19 Dec', owner: 'Akash', for: ['team'], detail: 'Five minutes for Akash; needed before TechVision starts.' },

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
  { id: 'B3', project: 'B', title: 'Academy: video, notes, knowledge checks, certificates', status: 'planned', horizon: 'next', target: '5–16 Jan', owner: 'Bob', for: ['team', 'family'], detail: 'Private video hosting, notes, knowledge checks, live session booking, certificates.',
    family: { title: 'A richer Academy', detail: 'Videos, your own notes, short knowledge checks, booking live sessions, and certificates.' } },
  { id: 'B4', project: 'B', title: 'Documents: versions, folders (journey, giving, coming next), PDF', status: 'planned', horizon: 'now', target: '15–19 Dec', for: ['team', 'family'], detail: 'Versions, folders, PDF download (including the final Giving Strategy).',
    family: { title: 'Documents in folders, as PDFs', detail: 'Earlier versions kept, folders, and PDF downloads.' } },
  { id: 'B5', project: 'B', title: 'Ten areas over time', status: 'planned', horizon: 'now', target: '15–19 Dec', for: ['team', 'family'], detail: 'Today vs in a year shown over time; answers save as you type.',
    family: { title: 'Your ten areas over time', detail: 'See how each area moves, and answers that save as you type.' } },
  { id: 'B6', project: 'B', title: 'Notifications', status: 'done', horizon: 'shipped', target: '9–12 Dec', for: ['team', 'family', 'partner'], detail: 'Notification centre and email alerts, with no private content in emails.',
    family: { title: 'Notifications', detail: 'A heads-up when something needs you. Emails never contain anything private.' }, partner: { title: 'Notifications', detail: 'A heads-up when an introduction moves on.' } },
  { id: 'B7', project: 'B', title: 'Calendar files for sessions and gatherings', status: 'planned', horizon: 'now', target: '15–19 Dec', for: ['team', 'family'], detail: 'Add sessions and gatherings to any calendar.',
    family: { title: 'Sessions in your calendar', detail: 'Add sessions and gatherings to your own calendar in one tap.' } },
  { id: 'B8', project: 'B', title: 'Admin console', status: 'planned', horizon: 'now', target: '15–19 Dec', owner: 'Akash', for: ['team'], detail: 'Create families and members, manage partners and charities, full audit log view, change staff roles.' },
  { id: 'B9', project: 'B', title: 'Home: Today per role; family week at a glance', status: 'in_progress', horizon: 'now', for: ['team', 'family'], detail: 'Staff side done 8 Dec. Family home: the week at a glance, ready for the assistant.',
    family: { title: 'A clearer home page', detail: 'Your week at a glance: what is next, what is new, who is waiting on you.' } },
  { id: 'B10', project: 'B', title: 'Phone and accessibility', status: 'in_progress', horizon: 'now', target: '22–23 Dec', for: ['team', 'family', 'partner'], detail: 'Phone layout done 8 Dec. Still to do: our own WCAG 2.1 AA pass, installable on the home screen.',
    family: { title: 'The portal on your phone', detail: 'Done: a proper phone layout. Next: add it to your home screen like an app.' }, partner: { title: 'The portal on your phone', detail: 'Done: a proper phone layout. Next: add it to your home screen.' } },
  { id: 'B11', project: 'B', title: 'What’s new and this roadmap', status: 'done', horizon: 'shipped', for: ['team', 'family', 'partner'], detail: 'Changelog and roadmap, each person seeing what affects them.',
    family: { title: 'What’s new and what’s coming', detail: 'See what has changed and what is planned for you.' }, partner: { title: 'What’s new and what’s coming', detail: 'See what has changed and what is planned for partners.' } },
  { id: 'B18', project: 'B', title: 'Roadmap votes', status: 'in_progress', horizon: 'now', target: '9 Dec', owner: 'Akash', for: ['team', 'family'], detail: 'Family members vote on roadmap items not yet done, with an optional reason; the team sees every vote by family on Feature requests.',
    family: { title: 'Tell us what you would use', detail: 'Open anything on this roadmap that is not built yet and tell us you would use it, with a line on why if you like. Only your family and the Entruvant team see your vote.' } },
  { id: 'B19', project: 'B', title: 'Answers: twelve questions and three ways to share', status: 'planned', horizon: 'next', target: '15–19 Dec', for: ['team', 'family'], detail: 'Question list with Open / Answered. Private; the point without my name (advisor paraphrases); my own words to chosen family members.',
    family: { title: 'More say over who reads your answers', detail: 'See all twelve questions at once. For each answer choose: private, the point without your name, or your own words for the family members you pick.' } },
  { id: 'B20', project: 'B', title: 'My journey page', status: 'planned', horizon: 'next', target: '15–19 Dec', for: ['team', 'family'], detail: 'The seven stages in full on their own page, with what is done and links to entruvant.com.',
    family: { title: 'My journey', detail: 'A page for your whole journey: every stage, what it involves and what you have already done.' } },
  { id: 'B22', project: 'B', title: 'Profile photos', status: 'planned', horizon: 'later', target: 'Jan', for: ['team', 'family'], detail: 'Optional photo beside your name, private storage, removable; initials otherwise.',
    family: { title: 'Your photo', detail: 'Add a photo beside your name if you would like one. Remove it at any time.' } },

  // ---------------- C
  { id: 'C1', project: 'C', title: 'Assistant on every page', status: 'planned', horizon: 'next', target: '12–23 Jan', for: ['team', 'family'], detail: 'Answers only from what the signed-in person may see, using their own permissions.',
    family: { title: 'An assistant that knows your journey', detail: 'Ask questions about your journey and documents. It only ever sees what you can see.' } },
  { id: 'C2', project: 'C', title: 'No-training, no-retention AI provider', status: 'planned', horizon: 'next', target: '12–23 Jan', for: ['team'], detail: 'Named in the subprocessor register.' },
  { id: 'C3', project: 'C', title: 'Assistant logging and safety', status: 'planned', horizon: 'next', target: '12–23 Jan', for: ['team'], detail: 'Every answer logged; defences against instructions hidden in documents and messages.' },

  // ---------------- D
  { id: 'D1', project: 'D', title: 'Partner portal, full', status: 'planned', horizon: 'next', target: '19–30 Jan', owner: 'Heath', for: ['team', 'partner'], detail: 'Opportunity, cohorts, joint plan and tasks, impact, agreement outline, co-branded documents.',
    partner: { title: 'The full partnership in one place', detail: 'Cohorts, a joint plan with shared tasks, impact reporting and co-branded materials.' } },
  { id: 'D2', project: 'D', title: 'Charity portal', status: 'planned', horizon: 'later', target: 'Feb', owner: 'Lawrence', for: ['team', 'family'], detail: 'Gifts and pledges, volunteer rota, due diligence documents, updates to donors; families choose whether to be named.',
    family: { title: 'Hear from the organisations you support', detail: 'Updates from charities you give to. You choose whether they know your name.' } },
  { id: 'D3', project: 'D', title: 'Community', status: 'exploring', horizon: 'later', target: 'March', for: ['team', 'family'], detail: 'Moderated forum, groups, family-only posts, gatherings.',
    family: { title: 'Community', detail: 'Meet other Entruvant families: groups, gatherings and conversations, moderated.' } },
  { id: 'D4', project: 'D', title: 'Insights', status: 'exploring', horizon: 'later', target: 'March', for: ['team', 'family'], detail: 'entruvant.com articles in the portal, recommended by stage, read and saved.',
    family: { title: 'Insights', detail: 'Our articles on legacy, succession and stewardship inside the portal, with the ones that fit where your family is on the journey picked out for you.' } },
  { id: 'D5', project: 'D', title: 'Specialists', status: 'exploring', horizon: 'later', target: 'March', owner: 'Akash', for: ['team', 'family'], detail: 'Vetted firms by area; Ask for an introduction makes a task for Akash; commercial relationships disclosed first.',
    family: { title: 'Trusted specialists', detail: 'Firms we have met and checked, from cyber security to tax. Ask us for an introduction; we tell you about any commercial relationship first and share nothing without your say.' } },

  // ---------------- E
  { id: 'E1', project: 'E', title: 'Independent penetration test', status: 'planned', horizon: 'next', target: 'mid-Jan – end Feb', owner: 'TechVision', for: ['team'], detail: 'Criticals fixed in 7 days, highs in 30.' },
  { id: 'E2', project: 'E', title: 'Review of database rules and server functions', status: 'planned', horizon: 'next', target: 'mid-Jan – end Feb', owner: 'TechVision', for: ['team'], detail: 'Plus an adversarial test of the assistant.' },
  { id: 'E3', project: 'E', title: 'Extra encryption and key rotation', status: 'planned', horizon: 'next', target: 'mid-Jan – end Feb', owner: 'TechVision', for: ['team'], detail: 'For answers, ratings and anything sensitive.' },
  { id: 'E5', project: 'E', title: 'Backups and restore tests', status: 'planned', horizon: 'now', target: 'before first family, early March', owner: 'Akash', for: ['team'], detail: 'Supabase Pro, point-in-time recovery, quarterly restore test, status page.' },
  { id: 'E8', project: 'E', title: 'Session controls and passkeys', status: 'planned', horizon: 'later', owner: 'TechVision', for: ['team', 'family'], detail: 'See and end your own sessions, new-device alerts, step-up checks, passkeys.',
    family: { title: 'More control over your sign-ins', detail: 'See and end your sessions, alerts on new devices, and passkeys.' } },
  { id: 'E11', project: 'E', title: 'Independent accessibility audit', status: 'planned', horizon: 'later', owner: 'TechVision', for: ['team'], detail: 'WCAG 2.1 AA.' },

  // ---------------- F
  { id: 'F1', project: 'F', title: 'HubSpot pipeline in the portal', status: 'done', horizon: 'shipped', for: ['team'], detail: 'Pipeline board and deal page, live from HubSpot.' },
  { id: 'F2', project: 'F', title: 'Write to HubSpot from the portal', status: 'planned', horizon: 'next', target: '5–9 Jan', owner: 'Heath', for: ['team'], detail: 'Move stages, add notes, log calls and meetings, create tasks, edit key fields.' },
  { id: 'F3', project: 'F', title: 'Our own records, mirrored', status: 'exploring', horizon: 'later', target: 'Feb', for: ['team'], detail: 'People, organisations and deals in our database, synced both ways; search across everything.' },
  { id: 'F4', project: 'F', title: 'Relationship timeline per family', status: 'exploring', horizon: 'later', target: 'Feb', for: ['team'], detail: 'CRM activity joined with the portal journey, partners, charities and introductions.' },
  { id: 'F5', project: 'F', title: 'Decide: keep or drop HubSpot', status: 'planned', horizon: 'later', target: 'end of March', owner: 'Akash', for: ['team'], detail: 'If F2–F4 cover daily work, drop to the free tier or keep HubSpot for email only.' },
  { id: 'F8', project: 'F', title: 'Management dashboard', status: 'exploring', horizon: 'later', target: 'Q2', owner: 'Akash', for: ['team'], detail: 'One page for the team each Monday: pipeline and conversion (HubSpot), families by stage and how long they have been there, families that look stuck, Academy and Discovery progress, giving activity and charity readiness (counts, never amounts), partner introductions. Numbers chosen from Heath, Bob and Lawrence\u2019s answers (question A5). Counts only: never what a family wrote. Needs F3 for anything beyond the pipeline.' },
  // ---------------- G: Finance. Amounts seen by the Ops lead (and Heath for quotes) only; never by families except their own proposal; never Giving amounts.
  { id: 'G1', project: 'G', title: 'Quotes and proposals', status: 'planned', horizon: 'next', target: 'Feb', owner: 'Heath', for: ['team', 'family'], detail: 'Heath builds a scenario from the standard journey (stages, hours, fees), with discounts and placeholders by role; duplicates it to compare; turns it into a letter-headed proposal the family reads and accepts in the portal. Accepting sets up the family’s plan, fees and bookings.',
    family: { title: 'Your proposal in the portal', detail: 'Read your proposal, ask questions and accept it, all in one place.' } },
  { id: 'G2', project: 'G', title: 'Rate cards', status: 'planned', horizon: 'later', target: 'March', owner: 'Akash', for: ['team'], detail: 'Standard services and prices kept once and pulled into any quote.' },
  { id: 'G3', project: 'G', title: 'Family budgets: fixed fee, time and materials, non-billable', status: 'planned', horizon: 'later', target: 'March', for: ['team'], detail: 'Each family’s budget by stage, from the accepted proposal; a warning before a budget runs out; caps that stop more time being logged.' },
  { id: 'G4', project: 'G', title: 'Cost rates, overheads and profitability', status: 'planned', horizon: 'later', target: 'March', owner: 'Akash', for: ['team'], detail: 'Each person’s cost an hour plus the firm’s overheads; profit and margin by family, stage and month; overtime at its own rate.' },
  { id: 'G5', project: 'G', title: 'Expenses', status: 'planned', horizon: 'later', target: 'April', for: ['team'], detail: 'Travel, venues and specialists logged against a family, with receipts, approval and reimbursement.' },
  { id: 'G6', project: 'G', title: 'Revenue recognition and forecast revenue', status: 'planned', horizon: 'later', target: 'April', for: ['team'], detail: 'Revenue spread across the months work is delivered; forecast revenue by family and month from accepted proposals and the pipeline.' },
  { id: 'G7', project: 'G', title: 'Invoices with amounts, linked to the accounts system', status: 'exploring', horizon: 'later', target: 'April', owner: 'Akash', for: ['team'], detail: 'Invoice drafts from the Hours page carry amounts and go to the accounts system; payments come back.' },
  { id: 'G8', project: 'G', title: 'Approval policies for time and expenses', status: 'planned', horizon: 'later', target: 'April', for: ['team'], detail: 'Who signs off on time and expenses, so only approved work reaches budgets and invoices.' },
];
