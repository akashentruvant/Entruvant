# Entruvant portal (MVP)

The working portal behind the four sign-ins: **Family**, **Partner**, **Charity** and **Team** (the advisor console).
It replaces the click-through demo at `/portal/`, which stays untouched until this one goes live.

> **Two modes.** Built without database settings (entruvant-portal.pages.dev today) it is a demo: data stays in the
> visitor's browser, passwords in plain text, never real client information. Built with them it runs on the live
> database, where the privacy rules are enforced by Supabase.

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

## The live database (Supabase)

Project `Entruvant` (ref `cmyikhmuqnezwxblrxuo`, Canada, free plan). The portal uses it when built with
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (both public by design; the database's rules protect the data).
Without them it runs the demo in the browser, as before. `src/data/supabase.ts` is the live implementation of
the same `PortalApi`; it only translates, every rule is enforced by the database.

- `supabase/migrations/`: schema, row-level security, private file storage, grants. Applied and recorded.
- `supabase/functions/invite-member`, `accept-invite`: the only server code. They create sign-in accounts for
  invitations and set passwords. Emails go through Resend once `RESEND_API_KEY` and `EMAIL_FROM` are set as
  Supabase function secrets (until then the advisor passes on the code shown on screen).
- Public sign-up is switched off: accounts exist only by invitation.
- Advisors never read answers directly: `advisor_answers()` logs every read, and families see it.

Checks:

```bash
scripts/test-db.sh        # 77 database checks on a throwaway local Postgres
scripts/test-live.sh      # 13 checks through the app's own code on the LIVE project; creates and deletes test accounts
```

Adding a team member: `scripts/with-live-keys.sh node scripts/add-staff.mjs name@entruvant.com "Full Name"`
prints a one-time code; they open `/invite`, enter it and choose a password. Families are invited from the advisor console.

Before the first real family: Supabase Pro ($25/month) for daily backups, and Resend sending from entruvant.com.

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
| `claude/portal-mvp` | Work in progress | claude-portal-mvp.entruvant-portal.pages.dev, **on the live database** |

Work happens on a working branch and reaches `portal` only through `scripts/release.sh --push` (after
approval). What's new is kept automatically:

- Whatever you build goes under a release dated `'next'` at the top of `src/changelog.ts`, with lines
  written for families, partners and the team. A hook (`.claude/hooks/changelog-guard.sh`) stops a commit
  that changes the portal while there is no `'next'` release; `[no-changelog]` in the message skips it.
- `scripts/release.sh` refuses to release code changes without a `'next'` release, runs the type check and
  tests, stamps the release with today's date and commits it; `--push` then publishes to `portal`.
- `src/changelog.test.ts` checks there is at most one `'next'` release, first, and dates are newest first.

Cloudflare settings:
root directory `portal-app`, build `npm run build`, output `dist`, `NODE_VERSION=20`.
Keep `portal-app/` off `main`: GitHub Pages would publish its source on entruvant.com.

## Deleting a member

Families can download their information and ask for it to be deleted from the Security page. Requests
appear at the top of the advisor's Families page. After confirming with the person:

    scripts/with-live-keys.sh node scripts/delete-member.mjs person@example.com            # shows what will go
    scripts/with-live-keys.sh node scripts/delete-member.mjs person@example.com --confirm  # deletes it

Use `--family <family id>` for a whole family. The access log is kept (seven-year requirement); the
person's row stays only as "Former member", with no email and no way to sign in. Then mark the request done.

## Not built yet

Password reset, two-step verification, files over 2 MB, HubSpot delivery,
AI assistant, Community / Insights / Specialists / Giving pages, charity gifts and pledges, partner agreements.
