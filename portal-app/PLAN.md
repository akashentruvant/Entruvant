# Entruvant portal: build plan

Last updated 8 December 2026 (dates re-estimated after two build sessions). Owner: Akash Thakrar.
Source of scope: *Entruvant Platform Scoping Document* (14 pages).

**Who builds what (decided 8 Dec 2026).** Entruvant builds as much as possible in-house. TechVision is
engaged for a fixed list of finishing and security work (Phase E), priced separately, with the
penetration test priced on its own. The scoping document's "What exists today" section must be
updated before it goes to TechVision, so they price the gap and not a rebuild.

## Realistic dates (re-estimated 8 Dec 2026)

Two sessions delivered Phase A, B1, B2, the staff console, team tasks and F1: roughly what the original
plan gave to January and February. So build dates below are pulled in hard. What is now slow is not
code: TechVision's review (E), Bob's Academy content (B3), the team agreeing the Giving path (B2.8–B2.10),
people actually using it, and the break from 24 Dec to 2 Jan. Those dates move much less.

Confidence: **High** = only our build; **Medium** = needs a decision or content from the team;
**Low** = depends on someone outside Entruvant.

| When | What | Confidence |
|---|---|---|
| 9–12 Dec | A7 test database; B6 notifications (live 9 Dec). Added 9 Dec: B14 motion kit, B15 family usage, F1a calls today (built) | High |
| 15–19 Dec | B4 documents (versions, folders, PDF, incl. B2.6) with B19 answer sharing, B20 My journey, B21 folders; B5 ten areas over time; B7 calendar files; B8 admin console | High |
| 15–19 Dec | Team using it daily: every staff member signed in with two-step, real tasks and pipeline | Medium |
| 22–23 Dec | B10 our own WCAG 2.1 AA pass, home-screen install; scoping document updated and sent to TechVision | High / Medium |
| 24 Dec–2 Jan | Break. Nothing planned | – |
| 5–9 Jan | F2 write to HubSpot from the portal; B2.8–B2.10 Giving journey, if the path is agreed by then | High / Medium |
| 5–16 Jan | B3 Academy platform (video, notes, checks, booking, certificates); content as Bob delivers it | High (platform) / Medium (content) |
| 12–23 Jan | C1–C3 AI assistant prototype | High (build) / Low (provider terms) |
| 19–30 Jan | D1 partner portal, in time for CEF follow-up after 9 Jan | Medium |
| mid-Jan–end Feb | E TechVision: quote, penetration test, fixes (criticals 7 days, highs 30) | Low |
| Feb | D2 charity portal; F3–F4 own records and relationship views | Medium |
| early March | **First real family signs in**, once E1 criticals and highs are fixed and E5 backups are on | Low |
| March | D3 community, D4 insights, D5 specialists; F5 HubSpot cut-over decision | Medium |

## Done

| Area | What exists | Proof |
|---|---|---|
| Demo portal | Every family, advisor and partner screen, on invented data | entruvant-portal.pages.dev |
| Live database | Supabase, Canada region (ca-central-1), row-level security on every table | 243 database checks |
| Sign-in | Invitation only, no public sign-up; one-time codes; advisor sends invitations from the console | 19 live checks |
| Privacy | Families never see each other; private member–advisor threads; drafts hidden until published | Live checks |
| Answer sharing | Three levels per answer: only me / me and my advisor / my family and advisor. "Only me" hidden from advisors in the database | Live checks |
| Access log | Advisor reads of answers, document views, uploads, publishing, invitations, stage changes, sign-ins. Families see who viewed their information. Nobody can edit or forge it | Live checks |
| Files | Private storage, 25 MB limit, 1-hour download links, a file is exactly as private as its record | Live checks |
| HubSpot | Each family → company + "Family Journey" deal; each member → contact. Stage follows the portal. Names, emails, stages only. Runs every 5 minutes | Tested end to end 8 Dec |
| Pipeline in the portal | Every HubSpot pipeline as a board (staff only); each deal opens inside the portal with all its fields, people, organisation and activity, read live and never stored; "Send access" turns a deal into a family and emails the invitation | Live checks 8 Dec |
| Staff console | Today page per role (Akash Ops & Tech, Lawrence Giving, Heath Sales & Relationships, Bob Delivery; roles choose the home page, not access), Inbox across families, Tasks across families, Team page with two-step status | Live 8 Dec |
| Hosting | Cloudflare Pages, auto-deploys from GitHub; entruvant.com DNS on Cloudflare | Live |

## Phase A: staff can use it (we build; finish by 12 Dec)

| # | Work | Who |
|---|---|---|
| A1 | Staff accounts for Akash, Bob, Lawrence, Heath | **Done 8 Dec** (codes handed out by Akash) |
| A2 | Email sending from entruvant.com via Resend (portal@entruvant.com) | **Done 8 Dec**, test invitation delivered |
| A3 | Password reset (emailed one-hour link, signs out every session, logged) | **Done 8 Dec** |
| A4 | Two-step verification (authenticator app; required for staff, offered to everyone; enforced by the database) | **Done 8 Dec** |
| A5 | Google and Microsoft sign-in, matched to the invited email | **Parked** (8 Dec) |
| A6 | portal.entruvant.com | **Done 8 Dec** |
| A7 | Separate test database, so tests never touch live | **Done 9 Dec:** Entruvant TEST (gyowyhdjqmizuhuqjlbg), built from the files only; `scripts/test-live.sh` uses it by default, `--live` for live; `scripts/compare-projects.py` checks the two match. Found drift: fixed in 0030 and 0031, live 9 Dec; live and TEST now identical |
| A8 | Download my information; deletion requests to the advisor; deletion script that keeps the 7-year access log | **Done 8 Dec** |
| A9 | Repository moved to an Entruvant GitHub organisation | You, 5 minutes, by 12 Dec |

## Phase B: Release 1 modules (we build; was 4 Jan–13 Feb, now 9 Dec–16 Jan)

Each module is broken into sub-tasks. B1 was started early (8 Dec).

### B1 Tasks: shared board and list (scoping document: owners, due dates, priority, checklists, comments, drag and drop)

| # | Sub-task | Status |
|---|---|---|
| B1.1 | Data: status (to do, in progress, done), priority, notes, order; checklist items; comments | **Done 8 Dec** |
| B1.2 | Access rules: members move and tick their own and whole-family tasks, edit only what they created; comments readable by the family and advisor, never editable; two-step enforced; included in "Download my information" | **Done 8 Dec**, 30 database checks, 1 live check |
| B1.3 | Family board and list, with drag and drop and a non-drag way to move cards (phones, keyboards) | **Done 8 Dec** |
| B1.4 | Task panel: notes, priority, due date, owner, checklist, comments | **Done 8 Dec** |
| B1.5 | Advisor board per family, with priority and owner on new tasks | **Done 8 Dec** |
| B1.6 | Advisor tasks across all families (overdue / this week / open) | **Done 8 Dec** |
| B1.7 | Partner joint-plan tasks | Built 9 Dec with D1 (migration 0036) |
| B1.8 | Email alerts on new comments and due dates | **Built 9 Dec** (migration 0020, 15 database checks, 351 in all): every morning at 07:41 UTC, a bell notification the day before a task is due and the day after it was due if not done, to whoever the task is for (the whole family for whole-family tasks; the setter too when overdue); once per due date. Comments now reach the whole family on whole-family tasks and the family's advisor when a family member writes. Emails follow B6: only how many things are waiting. Team-only tasks never reach a family | Live 9 Dec (migration 0020 applied) |

### B2 Giving, broken down

| # | Work | Status |
|---|---|---|
| B2.1 | Data: Giving Strategy versions (draft, shared, final), focus areas with a percentage split, family reviews, comments with a suggested split, due diligence requests with stages and findings. Percentages only: no amounts stored, nothing sent to HubSpot | **Done 8 Dec** |
| B2.2 | Access rules: each family has a Giving advisor (Lawrence by default) who sees its giving work and members' names, nothing else; families never see drafts; only a draft can be edited; a split must total 100% to share; members review a shared draft; a requester can withdraw until research starts; two-step enforced; included in "Download my information" | **Done 8 Dec**, about 55 database checks, 1 live check |
| B2.3 | Family Giving page: purpose, principles, split, focus areas, review, suggest a different split, comments, due diligence requests and progress | **Done 8 Dec** |
| B2.4 | Staff Giving workspace (family Giving tab and /advisor/giving): draft editor with preview, share, make final, new versions, due diligence stages and findings, Giving advisor choice | **Done 8 Dec** |
| B2.5 | Giving console and Today's Giving tab for Lawrence | **Done 8 Dec** |
| B2.6 | PDF of the final strategy | **Built 10 Dec**: /print/strategy (letter-headed A4 sheet, any version, marked draft, shared or agreed; the browser saves the PDF, nothing kept on a server) |
| B2.7 | Email alerts when a draft is shared or a report is ready | With B6 (notifications) |
| B2.8 | Giving journey inside the family's journey (from Lawrence's critical path, 8 Dec): a Giving strand at each stage (Overview, Discovery 1 principal, Discovery 2 other generations, Cornerstone presentation, Blueprint strategy, Cadence check-ins, Mantle) with stage tasks for Lawrence | Proposed; build 5–9 Jan if the path is agreed by 2 Jan |
| B2.9 | Giving Discovery questions per member, with the existing sharing levels; summaries sent back for corrections; "no attribution" option for the Cornerstone presentation | Proposed; with B2.8 |
| B2.10 | Cadence: the family's giving self-checklist, rated each quarter or half-year, shown over time | Proposed; with B2.8 |

### Other Release 1 modules (to be broken down the same way before each starts)

| # | Module | Missing today / target |
|---|---|---|
| B3 | Academy | **Academy 2 built 9 Dec** (migration 0027, 42 database checks): sections, video player (YouTube, Vimeo, Loom, Cloudflare Stream, .mp4 with resume), knowledge checks marked on the server, resources, private notes, family-only discussion, advisor feedback on assignments, live sessions per course, certificates, continue learning; course builder and family Academy tab. **Monthly connections built and live 10 Dec** (migration 0042, 31 database checks): a standing monthly appointment per participant scheduled for the year, agenda, the participant's preparation, a record afterwards (progress, shared and team-only notes, next steps, development), reminders, in the family calendar; the year's record is the evidence for The Mantle. Defaults (three progress levels, shared vs team-only notes) await Bob's answers. Still to do: private video hosting (needs a provider decision: Cloudflare Stream recommended), file uploads for resources, drip by date, booking slots. Content depends on Bob. Released 9 Dec (0027 live) | Live |
| B4 | Documents | Versions, folders, PDF download. 15–17 Dec. **Built 9 Dec:** a person can share a document written for them with their family (0029, live 9 Dec). Folders with subfolders, search, kept versions, inline PDF viewer (0032, live 9 Dec). 10 Dec: print-to-PDF of documents written in the portal (/print/document) and the Giving strategy PDF (B2.6) built |
| B5 | Ten areas | **Built 10 Dec** (migration 0053, 14 database checks): every rating saved keeps a dated check-in (one per person, area and day; written only by the server). The family page shows first check-in, latest, areas up, hopes from a year ago reached, a table per area with a trend line, and a chart per area; sliders save as they move; a reminder after 90 days. Seen by the person and their family's advisers only, never the rest of the family; in Download my information. Advisers see it on the family page. On TEST and live 10 Dec (test-live 22/22 both); released |
| B6 | Notifications | **Built 9 Dec** (migration 0016, 24 new database checks, 267 in all): a bell with what is waiting (tasks given to you, messages in threads you can read, comments on your tasks, published documents), written by the database, never the browser. One email per person at most hourly, after ten minutes unseen, saying only how many things are waiting (server function notify-email, run every 10 minutes); each person can switch emails off on Security. Read notifications deleted after 90 days. **Live 9 Dec** (migration applied, notify-email deployed, 19 live checks pass, released; test emails sent to Akash) |
| B6.1 | Daily What’s new email to the team | **Live 10 Dec** (migrations 0040–0041, server function changelog-email; first email sent to Heath 10 Dec): release.sh records each release; at 23:55 UTC everything not yet emailed goes in one email to the recipients list (Heath first). No release, no email. Add or remove a recipient in changelog_recipients on live | Live |
| B7 | Calendar and gatherings | **Built and live 9 Dec** (migration 0024, 22 database checks): one calendar per family with published gatherings, Entruvant-hosted events and the family's own dates and calls; each member answers I will go / I can't go for themselves and sees the rest of their family's answers; other families appear only as "N other Entruvant families are going"; members add their own dates (family and its advisers see them); Add to my calendar (.ics). Team page (/advisor/calendar, under More) holds Lawrence's 2027–28 plan, 20 events seeded unpublished, with team-only notes (tier, room, access, cost, who goes, notes) that never reach families; publish / unpublish, edit, replies by name. Advisers see only their own families' dates; Ops sees all | **Live 9 Dec** (0022–0024 applied, 19 live checks pass, released) |
| B8 | Admin console | Create families and members, manage partners and charities, full audit log view, Community switch, build log. Database 0017 and pages built 9 Dec; reachable from the Ops menu. Released 9 Dec (0017 live). **Second part built 10 Dec** (migration 0057, 17 database checks; not yet on TEST or live): a Needs attention tab (staff without two-step, deletion requests with days open against the one-month limit, Ops claims nobody can approve, a single Ops lead, invitations not taken up after two weeks, families with nobody signed in, expenses and feedback waiting, family members quiet for 90 days); team roles set from People (nobody takes away their own Ops role; always one Ops lead); an expenses deputy who reviews and pays the Ops lead's own claims and sees no others; two-step and last-invited shown per account, filters and CSV; the access log by date range with filters by kind, person and family, search and CSV. Still to do: invite a new member of staff from the console (needs a server function that sends email, so it waits for send access) | Live; second part built |
| B9 | Home | **Staff side done 8 Dec**: Today page per role (Delivery, Sales, Giving, Ops), Inbox, Team. Family home: week at a glance (chat-first layout ready for C1) |
| B11 | What's new and Roadmap | **Done 8 Dec**: changelog and roadmap pages; the team sees everything, families and partners only what affects them, without dates. Update src/changelog.ts and src/roadmap.ts with every release |
| B12 | Faster staff console | **Done 8 Dec**: compact lists with a side panel on Families, Tasks, Inbox and Pipeline; ⌘K command menu and g-shortcuts (src/ui/lin.tsx, src/ui/CommandMenu.tsx). Family side unchanged on purpose. Next: Roadmap timeline view, once owners and target months are confirmed |
| B13 | Team tasks and the New task form **10 Dec: email on ticking "Tell them by email"** (migration 0047, 7 checks): unticked tasks are never emailed (bell only); ticked ones go at the next run, outside the hourly limit, saying only that a task is waiting; team only; respects the person's email switch. On TEST. | **Built 8 Dec**: tasks between staff and to families from one form; team-only visibility (migration 0013, 23 new database checks, 218 in all). No email notification yet: assignees see tasks on Tasks (Mine) and Today |
| B13a | Tasks follow the stage | **Built 8 Dec**: families see a task only once they reach its stage (migration 0014, 7 more checks, 226 in all); stage names and blurbs from entruvant.com/journey |
| B23 | Forms and questionnaires | **Built 10 Dec** (migration 0049, 25 database checks, live): staff write a form once (seven question types, required, help lines, preview) and send it to a family or chosen members, with a due date, a note and an optional email; each person answers on their own, it saves as they write and locks when sent; staff see who has answered and read answers by person or by question (reading is logged); families see waiting forms on Home and in Forms, and their answers are in their data export. Not live. |
| B14 | Motion and status kit | **Built 9 Dec** (src/ui/motion.tsx): pulsing status badges (active, invited, due diligence pending, two-step off, last online), typewriter greeting, charts that draw themselves (Today, pipeline, ten areas, Giving split, partner cohort), journey stage cards, What's new as expanding cards, scroll-synced words on family Home, wheel menu on phones, share bar (WhatsApp Heath for partners and on sign-in; families get "Message your advisor"). Our own code, matching eight Framer components whose licences (Single-Use / Limited) do not allow use outside Framer. Reduce-motion respected. **Released 9 Dec** |
| B15 | Family usage | **Built 9 Dec** (migration 0015, 17 new database checks, 243 in all): each family member's visits and the sections they open (never what they type or read), seen by their advisor (Usage tab, Today panel) and by the person themselves on Security, where they are told we record it. Kept 12 months, deleted nightly; in "Download my information". Staff and partners are not tracked. **Live 9 Dec** (applied, 19 live checks pass, released) |
| B16 | Whole journey on the family Home | All seven stages shown (done, you are here, next, later) instead of "5 more stages"; each card carries the website's description and photo (bundled in public/img/journey, same files as in Drive) and a "Read more on entruvant.com" link to that stage's page. Later stages say they open when reached and are paid stage by stage | **Released 9 Dec** |
| B17 | Menu and What's new | **Built 9 Dec**: the wheel replaced by a full-screen navy menu (serif sections with numerals, account pages apart, the family's advisor named, a seedling photograph with a long eased fade, our three words as a footer line). What's new redesigned as a timeline: date column, a gold line that fills to where the reader is, serif titles, and an optional mounted screenshot per release (demo data only, files in public/img/changes/). Rule from 9 Dec: no effect unless it helps someone find or understand something | **Released 9 Dec** |
| B10 | Accessibility and phone | **Phone layout done 8 Dec** (bottom tab bar, menu, stacked tables). Still to do: WCAG 2.1 AA pass of our own, installable on the home screen. 22–23 Dec |
| B18 | Roadmap votes | **Built 9 Dec** (migration 0019, 16 database checks): family members say "we would use this" on any roadmap item not yet done, with an optional line on why. Families see only their own family's votes; the team sees every vote by family on Feature requests (/advisor/requests) and a count on each roadmap row. Test families left out of counts | Live 9 Dec (migration 0019 applied) |
| B18b | Suggest a feature | **Built 9 Dec** (migration 0021, 14 database checks, 365 in all): everyone with an account (families, partners, charities, the team) can suggest something new from the menu. Each person sees only their own suggestions, with the team's status (Received, Considering, Planned, Done, Not for now), reply and roadmap link. The team sees and answers all of them on Feature requests, Suggestions tab; the Ops lead is told of each new one; the sender is told when the team answers. Ten a day per person | **Live 9 Dec** (0021 applied; 19 live checks pass) |
| B19 | Answers, as in the demonstration | From the website demonstration (9 Dec): the twelve Discovery questions listed beside the answer with Open / Answered; three sharing choices: **Private** (you and your advisor), **The point, without my name** (the advisor may pass on the idea in their own words, never the wording or who said it), **My own words, shared** (you choose which family members read it). Needs a new share level and a list of readers; the advisor's paraphrase is written by a person, never the assistant. TechVision to review the rules. 15–19 Dec, with B4 | Planned |
| B20 | My journey page | Its own page in the main menu: the seven stages in full, what each involves, what you have done, links to entruvant.com. Home keeps the short version. With B4 | **Built 10 Dec** (/family/journey, front end only, no new data: stage tasks, Snapshot and Discovery answers, lessons); not yet released |
| B21 | Documents as folders | As in the demonstration: three folders (Your journey, Giving, Coming next) showing the newest document on top; Coming next lists what to expect and when (for example "Your Blueprint, within two weeks of Cornerstone"). Part of B4 | Planned |
| B22 | Profiles for everyone | **Built 10 Dec** (migration 0050, 26 database checks, live): every person (family, team, partner, charity) has a profile: photograph (private bucket, shrunk to 400 px and stripped of hidden details in the browser, removable), title, pronouns, a line about them, where they are and their local time, working hours, phone, and a status that clears itself on a date. Phone and place only for those close (same family or organisation, the team, a family's own advisor); other families see a public profile without them. Team photos from entruvant.com until people add their own. Not live. | Built |
| B23 | Discovery tracks | **Built and live 9 Dec** (migrations 0022, 0023): a family walks Family, Business or Giving Discovery (or several), each 100 questions in ten areas (src/discovery.ts) that the family answers on their own; advisor Discovery tab with snapshot table and a report draft in the sample report's structure. Leadership Pathway (Eclipse College, 21 courses in three programs) shows only to Business-track families from the Academy stage | **Live 9 Dec** (0022–0024 applied, 19 live checks pass, released) |
| B24 | Hours and invoicing | **Built 9 Dec** (migration 0025, 29 database checks): each family's plan from the client journey (Snapshot 7h, Discovery 8h leader + 8h spouse + 8h per two children, Cornerstone 10–16h + travel, Blueprint 5h, check-ins 16h/yr, specialist coordination 20–40h/yr, Mantle 10–16h + travel), set out in one click and editable; the team logs time against each line (billable or not); the family sees its plan (Home, "The time set aside for your family"), never the log; advisers see only their families; Akash (Ops) sees every family and marks hours invoiced with the invoice number. Hours only, no rates | Live 9 Dec (migrations 0025, 0026; 20 live tests) |
| B25 | QA pass, 9 Dec | Fixed: (1) **privacy**: every published document reached the whole family, including a personal Discovery Report; documents now carry "For" (whole family or one member), enforced in the database (migration 0026, 7 checks) and the Discovery draft is set to its person; (2) date-only values showed a day early west of London and "today" became tomorrow from 4pm Pacific (fmtDate and a shared localDay); (3) every page scrolled sideways on phones (footer tooltip). Crawl of every route for 8 roles at 1280 and 390 px, plus 25 scripted flows: no script errors, no broken text | Live 9 Dec (migrations 0025, 0026; 20 live tests) |
| B26 | Passkeys, 9 Dec | Passkey (Face ID, Touch ID, Windows Hello, security key) as the second sign-in step, alongside the authenticator app: choose either at set-up; sign-in offers the passkey first; Security lists, adds and removes passkeys; a team account cannot remove its last second step. Uses Supabase WebAuthn MFA, so a passkey sign-in reaches aal2 and passes the existing `mfa_ok()` rules unchanged. Passwordless passkey sign-in was not used: its assurance level is unverified and could lock staff out. **Needs the live auth setting** (WebAuthn MFA on, relying party portal.entruvant.com) before release; passkeys only work on portal.entruvant.com, not preview domains. TechVision to review . **Blocked 9 Dec:** Supabase refused the setting ("Enabling of MFA with WebAuthn not currently supported"); hidden in the live portal by `PASSKEYS_LIVE = false` in src/pages/PasskeyAdd.tsx, shown in the demo | Built, blocked by Supabase |
| B27 | Build log, 9 Dec | Ops-only page (/advisor/build-log, menu, and a tab of the admin console): every piece of work by day and time, with what it does, proof (database, live and app checks), plan reference and commits; filter by status and area, search. Source: src/buildlog.ts, add an entry with each build. Released 9 Dec | Live |
| B28 | Month calendar, 9 Dec | Month grid for the family and team calendars: navigation, today, a chosen day's events in full below, estimated dates listed under the month, dots on a phone; list view kept. Released 9 Dec | Live |
| B29 | Academy badges and member profiles, 9 Dec | Migration 0028 (18 database checks): a badge per course when every lesson is complete, kept once earned; a profile per family member (name, relation, a line in their own words, badges, courses still to earn). Seen by the member, their family and their advisor; other families only if the member opts in, and then name, line and badges only. Advisor's family Academy tab lists badges. The opt-in matters once Community (D3) opens. Released 9 Dec (0028 live) | Live |
| B30 | Travel preferences, 9 Dec | Migration 0033 (15 database checks): a form per person per trip with set choices (cabin, seat, airport transfer, room, food, allergy severity, access needs) and short free-text notes. The database refuses any other field, so passport and membership numbers cannot be stored. Seen by the sender and Operations only. Every request notifies Akash; marking in hand or booked tells the person, with a note. Editable until booked. Cornerstone travel task links to it. Live 9 Dec (released with 0032–0037). 10 Dec: a live privacy check added (sender and Operations only; on live it checks the gate without sending, so Akash is not notified of test data) | Live |
| B31 | Ratings and feedback, 10 Dec | Migration 0052 (21 database checks): families rate a course, a published document and each stage once finished (1 to 5 stars, optional comment); anyone rates the portal from Suggest a feature. One rating per person per thing, replaceable. Read by the family's advisers and Operations only; Operations is told there is feedback, never what. Team page /advisor/feedback: average, share of 4–5 stars, low ratings, to read; inbox with in hand / closed, team-only notes, link to message the person; spread, by kind, lowest rated. On TEST and live 10 Dec (test-live 22/22 both) | Live |
| B32 | Ops hours tabs, role desks, sales time, 10 Dec | Hours for Ops in tabs (families, approvals, utilisation, forecast, bookings, invoice drafts, sales time, policy) with counts on what waits. A desk per role on This week (four figures and a ranked Do next) for Delivery, Sales, Giving; defaults not yet confirmed by Bob, Heath or Lawrence. Migration 0054 (14 database checks): sales time names a HubSpot deal (id and name only) or an introduction, and a step; Time to convert (median hours and weeks per family that joined, where the time goes); own time, Ops sees everyone's. Server function hubspot-reminders: the caller's open HubSpot tasks (subject, due, priority, contact names; never the body), meetings for 14 days, and contacts' key dates from the fields named in HUBSPOT_KEY_DATES (day and month only; off until set); read live, never stored. HubSpot notes are not read: free text, and to-dos from it need the AI path (off until C2/E2). Needs the HubSpot key to have tasks read access. 0054 also counts invited team members (not yet signed in) in capacity, forecast, bookings and Policy. On TEST and live 10 Dec, released; hubspot-reminders not deployed (Coming up shows "could not be read" until it is) | hubspot-reminders deployed to TEST and live 10 Dec (refuses anyone not signed in; staff only); HUBSPOT_KEY_DATES not set, so key dates stay off; the HubSpot key's tasks and meetings read access is unconfirmed until Heath opens the desk.
| B33 | Ops tasks for any family, 10 Dec | Migration 0055 (2 database checks): the Ops lead may add a task about any family from New task (advisers still only their own). The form lists every family for Ops. Also: checkboxes no longer take the field padding (oversized on iOS), date fields stay inside their box on iOS. On TEST and live 10 Dec, released |
| B34 | Docs (was Guides), 10 Dec | In-portal guides at /docs (no database change): a space per audience (families, partners, charities, team handbook), in sections, with search, contents, breadcrumb and previous and next; on phones the contents fold away. Each person sees only their own guide; the team reads all four. Written in src/docs/content.ts in a small markdown subset, rendered as React (never as HTML). **The text ships inside the app, which anyone can download**, so a check (src/docs/docs.test.ts) refuses names, suppliers, dates, amounts, email addresses and outside links, and every link must open a page its readers can reach. Anything private for the team belongs in the database, not here. Released 10 Dec | Live |
| B34.1 | Docs in depth | Pages rewritten from on-screen wording; 36 demo-data screenshots in public/img/docs (retake: `node scripts/docs-shots.cjs [space/slug]` with the dev server on 4210); each page shows its menu path and recent changes. `scripts/docs-check.mjs` stops a release when a described screen changed since the page was last read (`--accept ids` after re-reading). My answers moved into Discovery. Release titles rewritten plainly; client titles never name team work (changelog.test.ts). What's new email goes to all staff; add-staff.mjs adds new staff | Released 10 Dec |
| B34.2 | Demo names | Demo family renamed the Avery family (margaret@avery.family, david@, grace@) and demo partner Harbour Forum (harbour@partners.entruvant.com), as the old ones matched real names; mock storage key v7 so browsers reseed; docs screenshots retaken; the docs text check refuses old and new demo names. The local SQL test seed (supabase/tests) keeps the old names: it never ships | Released 10 Dec |
| B34.3 | Test sweep, date picker, Finance menu | Live 10 Dec. Every page opened as all eight demo roles on desktop and phone (about 1,000 page views), checking crashes, console errors, overflow, broken images, unreadable values, unnamed buttons, unlabelled fields and headings. Fixed: calendar showed connections and visits as "NaN / Invalid Date" (timestamps passed as days); Quotes opened for Delivery and Giving (no data shown, now redirected, and Quotes and Finance no longer request data for other roles); a family you do not advise showed a bare error, now a note (who can open a family is unchanged); phone overflow on expenses tabs, roadmap group headings and feedback quotes; missing h1 on family Giving and the certificate; four unlabelled fields. Quote and proposal edge cases tested: discount over the Sales limit blocked until Ops agrees, decline reason reaches Sales, a member not sent the proposal sees none, budget cap message. New shared date picker (src/ui/DateField.tsx) replaces all 45 date, month, date-and-time and time fields: large month grid, month and year menus, keyboard, min and max, required check kept, bottom sheet on phones. Menu group Money renamed Finance; the Ops page item is Finance overview. |
| B34.4 | Airport suggestions on travel preferences | Live 10 Dec. Preferred airport suggests from a curated list of about 330 airports (code, city or name), private-aviation airfields marked; free text still allowed. No database change. A full world list (OurAirports, public domain) needs its download host allowed in this environment's network settings. |
| B34.5 | Charts draw themselves | Live 10 Dec. Rings sweep and count up, line charts reveal left to right, sparklines draw in, bars grow; once, on coming into view. Off with reduce motion and in print. Also fixed overlapping last date labels on line charts. |
| B34.6 | Team sidebar and one button system | Live 10 Dec. Team console: grouped, foldable sidebar (narrows to icons; drawer below 1024px) with every page, search, New task, bell and account. Same page header everywhere (group, title, main action right), breadcrumbs on detail pages. One button set across all portals: gold primary, outlined secondary, red for destructive actions, switches for filters, one focus ring. Families, partners and charities keep the top bar. Spec in docs/UX-SYSTEM.md. Guide screenshots retaken from demo data. |
| B34.7 | Trusted partners finder | Live 10 Dec. Family page opens on search plus six kinds of help; each area shows our firms or "Ask us to find someone", which opens the private advisor conversation with the question filled in (never sent on its own). |
| B34.8 | Notification centre | Live 11 Dec. In the bell, mark read or unread and clear; a Notifications page (account menu) with Unread, All and Cleared, grouped by day, filter by kind, bring back what was cleared. Clearing marks read, so a cleared item is never emailed. |
| B34.13 | Pipeline, redesigned | Live 11 Dec. Decision (11 Dec, Akash): HubSpot deal amounts on the Pipeline stay visible to the whole team. This is separate from the portal's own finance amounts (Ops only, Sales for quotes), which are unchanged. |
| B34.12 | Forms, redesigned | Built 12 Dec, waiting for release. Templates (four starting points), Blank form, cards or list, search, duplicate, archive tab, Sent with answers still to come; Build and Preview. No database change. |
| B34.11 | Sign-in redesign | Built 11 Dec, waiting for release. One shell for sign-in, reset, invitation and two-step: U mark on navy, portal cards (Family, Partner, Charity), team sign-in link, remembered choice. Mobile collapses the brand panel. |
| B34.9 | Staff channels | Live 11 Dec. Reactions (fixed set of eight emoji, posts and replies), Seen by (from when each person last opened the channel) and an emoji button in the composer: built 12 Dec, waiting for migration 0060 on live. Team-only boards: Announcements (Ops posts), General, Sales, Delivery, Giving; Ops adds, archives and pins. Posts, replies, edit and delete your own, mute, unread counts in the sidebar. Notifications name the channel only. Tables closed; everything through functions; 31 database privacy checks. |
| B34.10 | Team library (proposed) | Not started. A ClickUp-style list of every document across the families you look after: recent, favourites, created by me, archived, with family and folder. Waiting for a decision. |

## Phase C: AI assistant (prototype built 10 Dec on TEST; TechVision tests it)

| # | Work | Status |
|---|---|---|
| C1 | Assistant on every page (a round button bottom right, as in the website demonstration), answering only from what the signed-in person may see, using their own permissions 10 Dec: answers from the portal first (src/ui/quickAnswers.ts: in the browser, same calls and rules as the pages, no AI, nothing sent); the AI only for questions it does not recognise and only where switched on. The portal-only answers can go live now. | **Prototype built 10 Dec** (server function assistant, on TEST, switched off until a key is set): Claude Opus 5.5, eight read-only tools reading as the person; families and the team |
| C2 | Provider with no training and no retention on our data; terms named in the subprocessor register | **Open**: Anthropic's API does not train on our data, but no-retention (zero data retention) needs an agreement with Anthropic. Needed before any real family uses it |
| C3 | Every answer logged; defences against instructions hidden in documents and messages | **Built 10 Dec** (migration 0043): log closed to everyone signed in, 90 days; read-only tools, results labelled as data, plain-text answers, round and daily limits. TechVision's adversarial test (E2) still to do |

## Phase D: Release 2 (we build; was March onward, now from 19 Jan)

| # | Module |
|---|---|
| D1 | Partner portal: opportunity, cohorts, joint plan, impact, agreement outline, co-branded documents. 19–30 Jan | **Built 9 Dec** (migration 0036, 32 database checks): partner pages Overview (opportunity, impact), Joint plan, Documents (co-branded, print to PDF), Agreement; staff /advisor/partners. Documents are written in the portal, not uploaded files. Partners are not sent notifications or emails yet. Released 9 Dec (migrations 0032–0037 live, 21 live checks pass). 10 Dec: listing rules (migration 0044, 11 checks): the commercial relationship must be stated, a check date is required, checks fall due at 12 months and the firm is hidden after 18; Monday reminder to Ops. Live 10 Dec (migration 0044). The live directory has no firms yet | Live |
| D2 | Charity portal: gifts and pledges, volunteer rota, due diligence documents, updates to donors; families choose whether to be named. February | **Built 9 Dec** (migration 0037, 44 database checks): gifts recorded by Giving staff with no amounts, anonymous to the charity unless the family names itself; the charity marks received and thanked (the family is told only that thanks were given); updates to donor families; volunteer rota for giving families with capacity, names to the charity; due diligence uploads to a private bucket reviewed by the Giving team. Charities get no emails or bell notifications yet. Released 9 Dec (migrations 0032–0037 live, 21 live checks pass) **Phase 1 built 9 Dec** (migration 0038, 26 checks): profile, five-document checklist with validity dates and daily reminders, approval by the Giving team, message thread, bell and email for charity users. Two-step for charities and partners parked. **Phases 1 and 2 live 9 Dec** (0038–0039 applied, notify-email deployed, 21 live checks pass, released). Phase 2 built 9 Dec (migration 0039, 41 checks): impact reports with outcomes and no money, report requests with due dates, giving in person (handover, visit, serve) sent on by the Giving team with family consent, calendar entries and daily reminders. Waits on Lawrence: whether reports may show amounts, and the real document list and validity periods | Live (phases 1–2) |
| D3 | Community: moderated forum, family-only posts, anonymous posting, reports, team approval queue. Database 0018 and pages built 9 Dec. Starts closed to families; opening it needs a moderation policy and a named person checking the queue daily. Released 9 Dec (0018 live) | Live, closed to families |
| D4 | Insights: entruvant.com articles inside the portal, a featured piece, "Recommended for you" matched to the family's stage (for example "For Cornerstone this weekend"), read and saved counts, saved for later. Design set by the website demonstration (9 Dec). March, or earlier if the votes say so | **Built 9 Dec** (migration 0035, 13 database checks): articles imported from the website by scripts/import-insights.py; featured (Ops picks), recommended by stage, saved for later; staff see read and saved counts, never names. Released 9 Dec (migrations 0032–0037 live, 21 live checks pass) | Live |
| D5 | Specialists ("Trusted partners"): firms Entruvant has met and checked, by area (technology and cyber security, legal, tax, philanthropy and others), each with what they are often asked for. "Ask for an introduction" makes a task for Akash; any commercial relationship is told to the family before the introduction; nothing from the journey is shared without the family's say. Firm names in the demonstration are invented. March | **Built 9 Dec** (migration 0034, 28 database checks). Requests go to Ops and the family's advisor rather than a task, because the family task board is shared and would show one member's request to the others. Ops edits the directory from /advisor/specialists. Released 9 Dec (migrations 0032–0037 live, 21 live checks pass) | Live |
| D6 | Academy on its own (idea, 10 Dec): a lower-priced product (about 2,500–3,000) of the Academy alone, with different tutors on different topics (for example biblically responsible investing, economics, health). Proposed shape: not a new kind of login but a family account whose plan is "Academy only" (menu shows the Academy and the profile), so the course player, certificates and badges and every privacy rule carry over. New work: self sign-up and payment (today the portal is invite-only), tutor profiles and a catalogue, video hosting, and a compliance check of any investing content. To decide: price and currency, whether buyers become leads for the full journey, and whether monthly connections are included | **Parked** (10 Dec) |

## Phase F: our own CRM (F2 in January; decide F5 by end of March)

**The honest position.** HubSpot today does four jobs: records (people, organisations, deals), pipeline
stages, activity logging (notes, calls, meetings, tasks) and email (inbox sync, logging, sequences). The
portal can already show the first three. The fourth is where the cost is: inbox sync and sequences are
months of work and a deliverability risk, and they are the part HubSpot does best. So the plan is to
replace HubSpot in steps, and only for as long as each step pays for itself.

| # | Step | What it means | Size |
|---|---|---|---|
| F1 | Read everything in the portal | Pipeline board and deal page, live from HubSpot | **Done 8 Dec** |
| F1a | Calls today on Delivery | Today's HubSpot meetings, Heath's first, for the whole team (server function hubspot-calls, read-only, staff only) | **Built and deployed 9 Dec**; shows Heath's calls once he connects Google Calendar in HubSpot (Profile and preferences › Calendar) |
| F2 | Write from the portal | Move a deal's stage, add a note, log a call or meeting, create a task, edit key fields: saved to HubSpot, so HubSpot stays the record | 3–5 days, 5–9 Jan |
| F3 | Our own records, mirrored | People, organisations and deals in our database (Canada), synced both ways with HubSpot; portal search across families, partners, charities and prospects; owner per role (Sales, Delivery, Giving, Ops) | about 1.5 weeks, February |
| F4 | Relationship views HubSpot cannot give | One timeline per family joining CRM activity with the portal journey (stage, sessions, tasks, giving), partner and charity relationships, introductions by source, cohort reporting for partners | about 1 week, February |
| F5 | Cut-over decision | If F2–F4 cover daily work: drop to HubSpot's free tier or keep it only for email; export and archive the rest | decision, March |
| F6 | Email (only if F5 says so) | Gmail/Outlook sync, logging and templates; sequences last, if ever | 6+ weeks: deliverability, not code, is the risk |
| F7 | Client records in Google Drive | Shared drive folder "Clients (confidential)": one folder per family ("Surname, First and First"), with 00 Admin, 01 Discovery & Snapshot, 02 Cornerstone, 03 Blueprint, 04 Academy, 05 The Mantle & Cadence, 06 Giving, 07 Legal & Estate, 08 Travel & Events, 09 Correspondence & Call Notes, and People/<person>/ (ID & Travel Documents; Personal). "_Template family" folder holds the pattern; Rostus family done. Next: decide which HubSpot contacts are families, create their folders, store the folder link on the HubSpot contact and on the portal family (staff-only link). Drive stays the store for files; the portal only links to it, so documents never pass through the portal or HubSpot | **Structure built 9 Dec**; linking not started |
| F8 | Management dashboard | One Monday page for the team: pipeline and conversion, families by stage and time in stage, stuck families, Academy and Discovery progress, giving and charity readiness (counts, never amounts), partner introductions. Metrics chosen from the team's answers (workflow questions doc, A5). Counts only, never content 10 Dec: Today merged in; This week is now the team’s home page (/advisor), with the role desk under the headline numbers. | **First part built 10 Dec** (migration 0045, 15 checks): stage history starts recording; /advisor/dashboard "This week" with stage counts and time in stage, families past a threshold (first guess: Snapshot 30, Discovery 60, Cornerstone 45, Blueprint 45, Mantle 60 days), Academy, Discovery, tasks, Giving, introductions, trusted partners, hours (Ops). Still to do: pipeline and conversion (after F3), thresholds and any other measures from the team's answers, a Monday email. Live 10 Dec (migrations 0045, 0046; 21 live checks pass) |

Rules that carry over: prospects' data stays separate from family journey content; nothing a family
writes goes into the CRM side; every read of a record is in the access log; partners see only their
own introductions. Decide F3 onward after Release 1 ships, with costs from TechVision for the review.

## Phase G: Finance (amounts: the Ops lead only, Heath for quotes; never families except their own proposal; never Giving amounts)

| # | Step | Status |
|---|------|--------|
| G1 | Quotes and proposals | **Live 10 Dec.** Migration 0058 (36 database checks; on TEST and live all 9 tables have row security, no visitor grants, the 22 live privacy tests pass on both). Sales and Ops build a quote from the rate card (stages, hours, fixed/hourly/included, discounts by line or whole), duplicate as a version, send to chosen active family members. One live proposal per family: sending withdraws the earlier one. Discount above `discount_needs_ops_over` needs Ops to agree. Only recipients can accept, before expiry; accepting creates plan lines, line rates and stage budgets, and notifies Ops, sender and creator. Family view omits deal ref, send list and the limit. Email says only that a proposal is waiting. Demo prices only: **real journey prices needed.** |
| G2 | Rate cards | Built 10 Dec with G1 (0058). Ops edits, Sales reads; quotes copy prices, so changes never alter a quote. |
| G3 | Family budgets by stage | Built 10 Dec with G1 (0058). Budget per stage from acceptance or set by Ops; warn once at the warning %; a cap refuses billable time past it except from Ops (trigger on time entries); per-line rates (fixed, hourly, non-billable). |
| G4 | Cost rates, overheads and profitability | Built 10 Dec with G1 (0058). Cost an hour per person from a date, overtime rate; overheads by month (default in settings); profit and margin by month, family, stage; the firm's own work shown apart; books start with the first recorded month. Ops only. |
| G5 | Expenses | **Built 10 Dec, first part.** Migration 0056 (29 database checks). Any member of staff claims what they spent: date, category, amount and currency, what for, where, optionally a family; a receipt photo or PDF (photos shrunk to 1800 px in the browser) or a reason there is none. Save and submit later, or submit at once; tick several to submit together. Operations approves or sends back with a reason, then marks approved claims paid with a reference (the money moves in the bank, not here). Nobody decides their own claim, Ops included: **a second Ops lead is needed for Akash's own claims.** Amounts and receipts: the claimant and Ops only; a claim charged to a family is never shown to that family or its other advisers. Receipts in a private store; a submitted claim's receipt cannot be removed. Mileage at 45p a mile. CSV download for the accounts. On TEST and live 10 Dec, released. Still to do: card-statement import, approval limits by amount (G8), recharging a family (G3/G6), sending to the accounts system (G7). |
| G6 | Revenue recognition and forecast | Built 10 Dec with G1 (0058). Hourly at its rate, fixed fees by share of allocated hours capped at the fee, unpriced billable time at the default rate (flagged); six-month forecast spread by booked weekday hours, otherwise evenly; sent quotes listed apart. |
| G7 | Invoices with amounts | Built 10 Dec with G1 (0058). Drafts show time at line rates, fixed-fee instalments and other charges, VAT; issue stores amount and due date; mark paid with a reference; CSV for the accounts system. **No accounts-system link until Xero or QuickBooks is chosen.** |
| G8 | Approval policies | Built 10 Dec with G1 (0058). Invoice approved timesheet weeks only (setting); receipt required over a set amount (mileage exempt); approving a claim over a set amount needs a note; Sales discount limit. A second approver is not possible with one Ops lead. |

## Phase E: TechVision (finishing and security, before any real family signs in; realistic: mid-January to end of February)

| # | Work | Evidence the scoping document asks for |
|---|---|---|
| E1 | Independent penetration test; criticals fixed in 7 days, highs in 30 | Test report and fix log |
| E2 | Review of the database rules and server functions; adversarial test of the assistant | Written findings |
| E3 | Extra encryption for answers, ratings and giving amounts; key rotation | Key management plan |
| E4 | Alerts on unusual access (bulk views, exports) to a named person; logs kept 7 years, tamper-proof | Alert list, on-call arrangement |
| E5 | Backups: Supabase Pro, point-in-time recovery, quarterly restore test, status page | Restore test record |
| E6 | Build pipeline: code review, dependency, code and secret scanning | Pipeline walkthrough, sample scan |
| E7 | Infrastructure written as code in the Entruvant GitHub organisation | Repository |
| E8 | Sessions: families see and end their own, new-device alerts, step-up check before exports or sharing changes, passkeys | Configuration walkthrough |
| E9 | Incident response plan and one tabletop exercise | Plan and exercise notes |
| E10 | Subprocessor register with data processing agreements (Supabase, Cloudflare, Resend, HubSpot, AI provider) | Register |
| E11 | Independent WCAG 2.1 AA audit | Audit report |
| E12 | Performance check with realistic data volumes | Results |

TechVision works on the test database. No standing access to live family data.

## You (Akash)

| Item | By |
|---|---|
| HubSpot: turn on two-step sign-in; review seats | 16 Dec |
| Resend records in Cloudflare (A2) | **Done**: portal@entruvant.com sends (Heath's invitation, 8 Dec) |
| Move repository to a GitHub organisation (A9) | 12 Dec |
| Delete branch claude/portal-phase1 and the unused Cloudflare tokens | any time |
| Bob's fifteen questions; first Academy course | 19 Dec (B3 needs the course by 16 Jan) |
| Update the scoping document and send to TechVision | 23 Dec (they cannot start before January anyway) |
| Supabase Pro ($25/month) | before first real family (early March) |
| CEF Scotland date | 9 Jan |

## Data residency, honestly

The database and files are in Canada. Server functions run on Supabase's global edge network, and
Resend sends from Ireland (eu-west-1) and HubSpot is a US service. None of those three hold private content: emails only invite
people to sign in, and HubSpot receives names, emails and stages. TechVision should confirm this in E10.

## Running costs

| Item | Now | From first real family |
|---|---|---|
| Supabase | $0 | $25/month, plus point-in-time recovery if required |
| Cloudflare Pages | $0 | $0 |
| Resend email | $0 | $0 up to ~3,000 emails/month |
| HubSpot | existing plan | existing plan |
| AI assistant | none | per use |
| TechVision | none | quote for Phase E |

## Target family menu (from the website demonstration, 9 Dec)

Home · My journey · Tasks · Ten areas · My answers · Giving · Academy · Community · Documents · Insights · Specialists · Messages.
Today's portal has eight of these; My journey (B20), Community (D3), Insights (D4) and Specialists (D5) are still to come.
