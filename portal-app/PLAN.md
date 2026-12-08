# Entruvant portal: build plan

Last updated 8 December 2026. Owner: Akash Thakrar.
Source of scope: *Entruvant Platform Scoping Document* (14 pages).

**Who builds what (decided 8 Dec 2026).** Entruvant builds as much as possible in-house. TechVision is
engaged for a fixed list of finishing and security work (Phase E), priced separately, with the
penetration test priced on its own. The scoping document's "What exists today" section must be
updated before it goes to TechVision, so they price the gap and not a rebuild.

## Done

| Area | What exists | Proof |
|---|---|---|
| Demo portal | Every family, advisor and partner screen, on invented data | entruvant-portal.pages.dev |
| Live database | Supabase, Canada region (ca-central-1), row-level security on every table | 79 database checks |
| Sign-in | Invitation only, no public sign-up; one-time codes; advisor sends invitations from the console | 13 live checks |
| Privacy | Families never see each other; private member–advisor threads; drafts hidden until published | Live checks |
| Answer sharing | Three levels per answer: only me / me and my advisor / my family and advisor. "Only me" hidden from advisors in the database | Live checks |
| Access log | Advisor reads of answers, document views, uploads, publishing, invitations, stage changes, sign-ins. Families see who viewed their information. Nobody can edit or forge it | Live checks |
| Files | Private storage, 25 MB limit, 1-hour download links, a file is exactly as private as its record | Live checks |
| HubSpot | Each family → company + "Family Journey" deal; each member → contact. Stage follows the portal. Names, emails, stages only. Runs every 5 minutes | Tested end to end 8 Dec |
| Pipeline in the portal | Every HubSpot pipeline as a board (staff only); each deal opens inside the portal with all its fields, people, organisation and activity, read live and never stored; "Send access" turns a deal into a family and emails the invitation | Live checks 8 Dec |
| Staff console | Today page per role (Akash Ops & Tech, Lawrence Giving, Heath Sales & Relationships, Bob Delivery; roles choose the home page, not access), Inbox across families, Tasks across families, Team page with two-step status | Live 8 Dec |
| Hosting | Cloudflare Pages, auto-deploys from GitHub; entruvant.com DNS on Cloudflare | Live |

## Phase A: staff can use it (we build, by 19 Dec)

| # | Work | Who |
|---|---|---|
| A1 | Staff accounts for Akash, Bob, Lawrence, Heath | **Done 8 Dec** (codes handed out by Akash) |
| A2 | Email sending from entruvant.com via Resend (portal@entruvant.com) | **Done 8 Dec**, test invitation delivered |
| A3 | Password reset (emailed one-hour link, signs out every session, logged) | **Done 8 Dec** |
| A4 | Two-step verification (authenticator app; required for staff, offered to everyone; enforced by the database) | **Done 8 Dec** |
| A5 | Google and Microsoft sign-in, matched to the invited email | **Parked** (8 Dec) |
| A6 | portal.entruvant.com | You add 1 record; Claude configures |
| A7 | Separate test database, so tests never touch live | Claude |
| A8 | Download my information; deletion requests to the advisor; deletion script that keeps the 7-year access log | **Done 8 Dec** |
| A9 | Repository moved to an Entruvant GitHub organisation | You, 5 minutes |

## Phase B: Release 1 modules (we build, 4 Jan to 13 Feb)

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
| B1.7 | Partner joint-plan tasks | With D1 (partner portal) |
| B1.8 | Email alerts on new comments and due dates | With B6 (notifications) |

### B2 Giving, broken down

| # | Work | Status |
|---|---|---|
| B2.1 | Data: Giving Strategy versions (draft, shared, final), focus areas with a percentage split, family reviews, comments with a suggested split, due diligence requests with stages and findings. Percentages only: no amounts stored, nothing sent to HubSpot | **Done 8 Dec** |
| B2.2 | Access rules: each family has a Giving advisor (Lawrence by default) who sees its giving work and members' names, nothing else; families never see drafts; only a draft can be edited; a split must total 100% to share; members review a shared draft; a requester can withdraw until research starts; two-step enforced; included in "Download my information" | **Done 8 Dec**, about 55 database checks, 1 live check |
| B2.3 | Family Giving page: purpose, principles, split, focus areas, review, suggest a different split, comments, due diligence requests and progress | **Done 8 Dec** |
| B2.4 | Staff Giving workspace (family Giving tab and /advisor/giving): draft editor with preview, share, make final, new versions, due diligence stages and findings, Giving advisor choice | **Done 8 Dec** |
| B2.5 | Giving console and Today's Giving tab for Lawrence | **Done 8 Dec** |
| B2.6 | PDF of the final strategy | With B4 (documents, PDF download) |
| B2.7 | Email alerts when a draft is shared or a report is ready | With B6 (notifications) |
| B2.8 | Giving journey inside the family's journey (from Lawrence's critical path, 8 Dec): a Giving strand at each stage (Overview, Discovery 1 principal, Discovery 2 other generations, Cornerstone presentation, Blueprint strategy, Cadence check-ins, Mantle) with stage tasks for Lawrence | Proposed, after the team agrees the path |
| B2.9 | Giving Discovery questions per member, with the existing sharing levels; summaries sent back for corrections; "no attribution" option for the Cornerstone presentation | Proposed |
| B2.10 | Cadence: the family's giving self-checklist, rated each quarter or half-year, shown over time | Proposed |

### Other Release 1 modules (to be broken down the same way before each starts)

| # | Module | Missing today |
|---|---|---|
| B3 | Academy | Private video hosting, notes, knowledge checks, live session booking, certificates |
| B4 | Documents | Versions, folders, PDF download |
| B5 | Ten areas | Today vs in a year shown over time; answers save as you type |
| B6 | Notifications | Notification centre and email alerts (no private content in emails) |
| B7 | Calendar | Calendar files for sessions and gatherings |
| B8 | Admin console | Create families and members, manage partners and charities, full audit log view |
| B9 | Home | **Staff side done 8 Dec**: Today page per role (Delivery, Sales, Giving, Ops), Inbox, Team. Family home: week at a glance (chat-first layout ready for C1) |
| B11 | What's new and Roadmap | **Done 8 Dec**: changelog and roadmap pages; the team sees everything, families and partners only what affects them, without dates. Update src/changelog.ts and src/roadmap.ts with every release |
| B12 | Faster staff console | **Done 8 Dec**: compact lists with a side panel on Families, Tasks, Inbox and Pipeline; ⌘K command menu and g-shortcuts (src/ui/lin.tsx, src/ui/CommandMenu.tsx). Family side unchanged on purpose. Next: Roadmap timeline view, once owners and target months are confirmed |
| B13 | Team tasks and the New task form | **Built 8 Dec**: tasks between staff and to families from one form; team-only visibility (migration 0013, 23 new database checks, 218 in all). No email notification yet: assignees see tasks on Tasks (Mine) and Today |
| B13a | Tasks follow the stage | **Built 8 Dec**: families see a task only once they reach its stage (migration 0014, 7 more checks, 226 in all); stage names and blurbs from entruvant.com/journey |
| B10 | Accessibility and phone | **Phone layout done 8 Dec** (bottom tab bar, menu, stacked tables). Still to do: WCAG 2.1 AA pass of our own, installable on the home screen |

## Phase C: AI assistant (we build a prototype, TechVision tests it)

| # | Work |
|---|---|
| C1 | Assistant on every page, answering only from what the signed-in person may see, using their own permissions |
| C2 | Provider with no training and no retention on our data; terms named in the subprocessor register |
| C3 | Every answer logged; defences against instructions hidden in documents and messages |

## Phase D: Release 2 (we build, March onward)

| # | Module |
|---|---|
| D1 | Partner portal: opportunity, cohorts, joint plan, impact, agreement outline, co-branded documents |
| D2 | Charity portal: gifts and pledges, volunteer rota, due diligence documents, updates to donors; families choose whether to be named |
| D3 | Community: moderated forum, groups, family-only posts, gatherings |
| D4 | Insights and specialists: website articles in the portal, vetted specialist directory |

## Phase F: our own CRM (scoping only; decide by end of March)

**The honest position.** HubSpot today does four jobs: records (people, organisations, deals), pipeline
stages, activity logging (notes, calls, meetings, tasks) and email (inbox sync, logging, sequences). The
portal can already show the first three. The fourth is where the cost is: inbox sync and sequences are
months of work and a deliverability risk, and they are the part HubSpot does best. So the plan is to
replace HubSpot in steps, and only for as long as each step pays for itself.

| # | Step | What it means | Size |
|---|---|---|---|
| F1 | Read everything in the portal | Pipeline board and deal page, live from HubSpot | **Done 8 Dec** |
| F2 | Write from the portal | Move a deal's stage, add a note, log a call or meeting, create a task, edit key fields: saved to HubSpot, so HubSpot stays the record | 1–2 weeks |
| F3 | Our own records, mirrored | People, organisations and deals in our database (Canada), synced both ways with HubSpot; portal search across families, partners, charities and prospects; owner per role (Sales, Delivery, Giving, Ops) | 3–4 weeks |
| F4 | Relationship views HubSpot cannot give | One timeline per family joining CRM activity with the portal journey (stage, sessions, tasks, giving), partner and charity relationships, introductions by source, cohort reporting for partners | 2–3 weeks |
| F5 | Cut-over decision | If F2–F4 cover daily work: drop to HubSpot's free tier or keep it only for email; export and archive the rest | decision |
| F6 | Email (only if F5 says so) | Gmail/Outlook sync, logging and templates; sequences last, if ever | 6+ weeks |

Rules that carry over: prospects' data stays separate from family journey content; nothing a family
writes goes into the CRM side; every read of a record is in the access log; partners see only their
own introductions. Decide F3 onward after Release 1 ships, with costs from TechVision for the review.

## Phase E: TechVision (finishing and security, before any real family signs in)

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
| Resend records in Cloudflare (A2) | when ready |
| Move repository to a GitHub organisation (A9) | 19 Dec |
| Delete branch claude/portal-phase1 and the unused Cloudflare tokens | any time |
| Bob's fifteen questions; first Academy course | 19 Dec |
| Update the scoping document and send to TechVision | after Phase A |
| Supabase Pro ($25/month) | before first real family |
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
