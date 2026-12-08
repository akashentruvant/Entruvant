# Entruvant portal (MVP)

The working portal behind the four sign-ins: **Family**, **Partner**, **Charity** and **Team** (the advisor console).
It replaces the click-through demo at `/portal/`, which stays untouched until this one goes live.

> **Build preview.** No database yet. All data lives in the visitor's own browser and passwords are stored in plain text.
> Do not put real client information into it.

## Run it

```bash
cd portal-app
npm install
npm run dev        # http://localhost:5173
npm test           # privacy rules, app data layer (30 tests)
npm run build      # typecheck + production build to dist/
scripts/test-db.sh # privacy rules, real database (69 checks; needs local Postgres)
```

Demo accounts (password `demo2027` for all):

| Login | Email | Sees |
|---|---|---|
| Team | bob@entruvant.com | The Lau family |
| Team | heath@entruvant.com | The Okafor family |
| Family | margaret@lau.family, david@lau.family | Their own family |
| Family | peter@okafor.family | Their own family |
| Partner | cef@partners.entruvant.com | CEF cohort totals and introductions |
| Charity | eastside@charities.entruvant.com | Placeholder |

Invitation code `GRACE-2027` creates Grace Lau's account. Use "Reset demo data" in the banner to start over.

## What it does

- **Advisor console**: families list; add a family; move a family through the stages (creates that stage's tasks,
  opens its Academy course, queues a HubSpot update); invite members (one-time code); read each member's answers
  and ratings (logged); draft, attach and publish documents with a per-document history; see family uploads;
  assign tasks; Academy progress per member; family thread and a private thread with each member; full activity log;
  Academy course and lesson editor; partner introductions; HubSpot update queue.
- **Family**: journey (done, current and next stage; later stages stay closed); tasks by stage, plus their own;
  Academy courses unlocked by stage (video, reading, assignments with text or file); the fifteen questions
  (each private or shared); ten-area ratings; documents from the advisor and their own uploads (private or shared);
  family thread and a private thread with their advisor; "who has seen your family's information".
- **Partner**: cohort totals, families introduced (name and stage only), introduce a family.
- **Charity**: sign-in and placeholder page.

## The privacy rules

These are what the portal promises families. They are enforced in one place, `src/data/mock.ts`,
and tested in `src/data/access.test.ts`.

| Data | Author | Rest of family | Assigned advisor | Other advisors | Partner | Charity |
|---|---|---|---|---|---|---|
| Answers | yes | only if shared | yes, and every read is logged | no | no | no |
| Ten-area ratings | yes | no | yes | no | no | no |
| Advisor documents (draft) | – | no | yes | no | no | no |
| Advisor documents (published) | – | yes | yes | no | no | no |
| Family uploads | yes | only if shared | yes | no | no | no |
| Family thread, tasks | yes | yes | yes | no | no | no |
| Private thread with advisor | yes | no | yes | no | no | no |
| Academy progress and assignments | yes | no | yes | no | no | no |
| Academy courses | – | unlocked by stage | all | all | no | no |
| Activity log | – | Entruvant staff actions only | yes | no | no | no |
| HubSpot queue | – | no | yes | yes | no | no |
| Family name and stage | yes | yes | yes | no | only families it introduced | no |
| Cohort totals | – | – | – | – | own cohorts | no |

Members can tick tasks but not rewrite ones the advisor set. Nobody can edit or delete the activity log.

## How it is built

- Vite + React + TypeScript, static output. Hosted free on Cloudflare Pages.
- Screens only ever call `api` (`src/data/api.ts`). Today that is `MockBackend`.
- `src/data/types.ts` is the data model; each type becomes one database table.

## Moving to a real database

The database is designed and tested: `supabase/migrations/20261208000000_init.sql` holds every table,
every privacy rule (row-level security), and the triggers that write the activity log, the HubSpot queue
and each stage's tasks whatever the client does. `scripts/test-db.sh` applies it to a throwaway local
Postgres and runs 69 checks (`supabase/tests/policies.test.sql`), the database twin of `access.test.ts`.

One deliberate difference from the browser version: advisors cannot read answers directly at all.
They must call `advisor_answers()`, which logs the read. So the "who has seen your information" record
cannot be bypassed.

Status (8 Dec 2026): project `Entruvant` (ref `cmyikhmuqnezwxblrxuo`, ca-central-1, free plan) created; both
migrations applied and recorded in `supabase_migrations.schema_migrations` (18 tables, RLS on all 18, 39 policies).
Checked live: signed-out visitors are refused; the activity log is not editable; the HubSpot queue is server-only.

Remaining steps:

1. ~~Create the Supabase project (Canada region). Apply the migration.~~ Done.
2. Write `SupabaseBackend implements PortalApi` (mostly direct table calls; the functions above for the rest).
3. Server functions for accepting invitations (sets the password), sending email, and storage downloads
   (signed links that also log the view).
4. Run `access.test.ts` against it; `test-db.sh` against the hosted database's schema.
5. Change the one line in `src/data/index.ts`.
6. Supabase Pro ($25/month) for backups before any real family is invited.

## Email (Resend)

Templates are in `supabase/functions/_shared/emails.ts`: invitation, document published, new message.
Rule for every email: say that something happened, never what. No answers, message text or document
contents go into an inbox.

Status (8 Dec 2026): Resend account and a send-only API key exist; a test invitation was delivered.
**entruvant.com is not yet verified in Resend**, so nothing can be sent from an @entruvant.com address.
To fix: Resend > Domains > Add domain `entruvant.com`, add the DNS records it shows (SPF, DKIM, and
optionally DMARC) at the domain's DNS host, then click Verify. Sending runs from a Supabase function,
never the browser, so the key is never exposed.

## Deploying (Cloudflare Pages)

Live: https://entruvant-portal.pages.dev (Cloudflare Pages project `entruvant-portal`).

Branches in this repository:

| Branch | What it is | Published where |
|---|---|---|
| `main` | The public website | entruvant.com (GitHub Pages) |
| `portal` | The portal, as released | entruvant-portal.pages.dev (Cloudflare builds every push) |
| `claude/...` | Work in progress | Nowhere |

Work happens on a working branch and reaches `portal` through a pull request. Cloudflare settings:
root directory `portal-app`, build `npm run build`, output `dist`, `NODE_VERSION=20`.
Keep `portal-app/` off `main`: GitHub Pages would publish its source on entruvant.com.

## Not built yet

Real email, password reset, two-step verification, file storage beyond the 2 MB browser limit, HubSpot delivery,
AI assistant, Community / Insights / Specialists / Giving pages, charity gifts and pledges, partner agreements.
