# Entruvant portal: build plan

Last updated 8 December 2026 (Phase 1 built the same day). Owner: Akash Thakrar.

## Where we are

| Done | Status |
|---|---|
| Four sign-ins (Family, Partner, Charity, Team) | Built, preview live |
| Advisor console: families, invitations, stage, answers, documents, tasks, messages | Built |
| Family: journey, tasks, fifteen questions, ten areas, documents, family messages | Built |
| Partner: cohort totals, introductions | Built |
| Privacy rules in one data layer, 15 automated tests | Passing |
| Phase 1 items 1.1 to 1.8 and 1.10 | Built; 30 app tests and 69 database checks passing |
| Phase 1 item 1.9 (Bob's questions and course content) | Waiting on Bob; sample content in place |

Everything today runs on a stand-in backend that stores data in the browser. Nothing real goes in until Phase 2 is finished and the security review in Phase 4 is passed.

## Who builds what (decided 8 Dec 2026)

Entruvant builds as much of the portal as possible in-house. TechVision is asked to price only finishing work and security: an independent penetration test, the security hardening it recommends, and anything we hand over unfinished. The scoping document's "What exists today" section must be updated before it goes to TechVision, so they price the gap rather than a rebuild.

Answers now have three sharing levels (only me, me and my advisor, my family and my advisor). "Only me" is hidden from the advisor by the database itself, as the scoping document requires.

## Milestones

| Date | Milestone | What it must be |
|---|---|---|
| 9 Jan 2027 | Demo complete | Every MVP module from the TechVision call working on demo data |
| 13 Feb 2027 | Live system | Real database, logins and email at portal.entruvant.com, still demo data |
| ~1 Mar 2027 | Kingdom Advisors | Rehearsed demonstration on the live system |
| CEF Scotland (date to confirm) | First real families | Security reviewed, backed up, real families onboarded |

## Phase 1: demo complete (8 Dec to 9 Jan)

No accounts needed. Each module lands with privacy tests before screens.

| # | Module | Scope | Done when |
|---|---|---|---|
| 1.1 | Journey | Stage order from the call (Snapshot, Discovery, Cornerstone, Blueprint, Academy, Mantle, Cadence). Families see completed and current stages; later stages show as locked. | Family view hides later stages; advisor sees all |
| 1.2 | Tasks | Default tasks created when a family enters a stage (per member or shared). Advisors assign; families add their own. | Stage change creates the right tasks; members cannot tick others' tasks |
| 1.3 | Confidential messages | Family thread plus a private thread between each member and the advisor. | No member can read another member's private thread (tested) |
| 1.4 | Documents | File uploads (2 MB limit in demo). Families submit documents, private to them and the advisor unless shared. Advisor drafts, publishes, sees history (uploaded, viewed, published). | Upload, view, history work; drafts and private uploads never leak (tested) |
| 1.5 | Academy (basic LMS) | Courses linked to stages, unlocked as the family reaches them. Lessons: video, reading, assignment (text or file). Progress per person. Advisors add courses and lessons and see progress. | Locked courses invisible to families; progress visible to self and advisor only (tested) |
| 1.6 | Audit log | Append-only record: sign-ins, advisor viewing answers, document views and uploads, publishing, invitations, stage changes. Families see "who has viewed my information". | Every sensitive read by an advisor is logged |
| 1.7 | HubSpot queue | Family created, stage changed, member invited/joined, introduction received are queued for HubSpot. Advisors can see the queue. | Queue fills correctly; delivery is Phase 2 |
| 1.8 | Advisor console | Activity tab, Academy progress tab, private threads per member, course editor, HubSpot queue page. | Click-through passes for every role |
| 1.9 | Content | Bob's real fifteen questions; first Academy course content. | Needs Bob |
| 1.10 | Database design | Tables and row-level security policies written as migrations, tested on a local Postgres against the same privacy rules. | Policy tests pass locally |

## Phase 2: live system (12 Jan to 13 Feb)

Needs the free Supabase, Cloudflare and Resend accounts, and HubSpot admin access.

| # | Work | Scope |
|---|---|---|
| 2.1 | Database | Apply the 1.10 migrations to Supabase, Canada region. Separate staging and production projects. |
| 2.2 | Real backend | `SupabaseBackend` implementing the same interface. All privacy tests run against it and must pass. |
| 2.3 | Logins | Invitation emails, sign-in, password reset, two-step verification (authenticator app), Microsoft and Google sign-in. |
| 2.4 | File storage | Private storage buckets, time-limited download links, file type and size limits. |
| 2.5 | Server actions | Invitations, publishing and stage changes run as server functions, not in the browser. |
| 2.6 | HubSpot | Server job delivers the queue to HubSpot (contacts, companies, stage as a property). One-way to start. |
| 2.7 | Hosting | Cloudflare Pages at portal.entruvant.com; preview deploys per branch. |
| 2.8 | Old demo | `/portal/` on the public site redirects to the new portal. |

## Phase 3: Kingdom Advisors (16 Feb to ~1 Mar)

- Demo families and a scripted walk-through for each role.
- Rehearsal with Heath and Bob; fix what they trip over.
- Code freeze one week before the event.

## Phase 4: first real families (March to CEF Scotland)

| # | Work |
|---|---|
| 4.1 | Security review by Jeff Buell or another SME; fix findings before any real data |
| 4.2 | Supabase Pro ($25/month) for daily backups; test a restore |
| 4.3 | Data residency check: Canada (PIPEDA), India (first client, DPDP Act), later EU/Scandinavia (GDPR) |
| 4.4 | Privacy policy and terms updated for the portal |
| 4.5 | Incident and breach procedure; who is called, in what order |
| 4.6 | Onboard first families, starting with the India client |
| 4.7 | Partner portal for CEF: agreements and joint documents |

## After the MVP

In rough order of value:

1. AI assistant answering only from what the signed-in person is allowed to see (built on the same privacy rules).
2. Charity portal (gifts, pledges, reports to donors), with Lawrence Ho.
3. Subscriptions and billing for the smaller entrepreneur offer (~$500/month).
4. Events and Cornerstone logistics (travel, schedules).
5. Community and a public Academy.
6. Mobile app.
7. Further regions.

## Decisions needed

| Decision | Needed by | Blocks |
|---|---|---|
| Confirm stage order | 15 Dec | 1.1, 1.2, 1.5 |
| Bob's fifteen questions | 19 Dec | 1.9 |
| TechVision: build, harden later, or not at all | 19 Dec | Phase 2 onward |
| Supabase, Cloudflare, Resend accounts created | 9 Jan | Phase 2 |
| HubSpot admin access and which fields to sync | 9 Jan | 2.6 |
| CEF Scotland date | 9 Jan | Phase 4 timing |
| Security reviewer engaged | 1 Feb | 4.1 |

## Running costs

| Item | Phase 1 to 3 | From first real family |
|---|---|---|
| Supabase | $0 | $25/month |
| Cloudflare Pages | $0 | $0 |
| Resend email | $0 | $0 up to ~3,000 emails/month |
| AI assistant | none | per use; price into subscription |

## Risks

| Risk | Mitigation |
|---|---|
| Breadth over depth: many modules, none finished | Each module done when its privacy tests and click-through pass, not when screens exist |
| Privacy rule missed in the real database | Same test suite must pass against Supabase before go-live |
| Kingdom Advisors demo and real MVP get confused | Demo runs on demo families only; no real data before 4.1 |
| Building here and TechVision building in parallel | Decide TechVision's role by 19 Dec |
| Single developer dependency | Plan, data model and tests in the repo so anyone can pick it up |
