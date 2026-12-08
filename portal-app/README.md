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
npm test           # privacy rules
npm run build      # typecheck + production build to dist/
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

- **Advisor console**: families list, add a family, set a family's stage, invite members (creates a one-time code and link),
  read each member's answers and ten-area ratings, draft and publish documents, assign tasks, message the family,
  manage partner introductions.
- **Family**: journey tracker, tasks, the fifteen questions (each one private or shared with family),
  ten-area ratings, published documents, family message thread.
- **Partner**: cohort totals, families introduced (name and stage only), introduce a family.
- **Charity**: sign-in and placeholder page.

## The privacy rules

These are what the portal promises families. They are enforced in one place, `src/data/mock.ts`,
and tested in `src/data/access.test.ts`.

| Data | Author | Rest of family | Assigned advisor | Other advisors | Partner | Charity |
|---|---|---|---|---|---|---|
| Answers | yes | only if shared | yes | no | no | no |
| Ten-area ratings | yes | no | yes | no | no | no |
| Documents (draft) | – | no | yes | no | no | no |
| Documents (published) | – | yes | yes | no | no | no |
| Messages, tasks | yes | yes | yes | no | no | no |
| Family name and stage | yes | yes | yes | no | only families it introduced | no |
| Cohort totals | – | – | – | – | own cohorts | no |

## How it is built

- Vite + React + TypeScript, static output. Hosted free on Cloudflare Pages.
- Screens only ever call `api` (`src/data/api.ts`). Today that is `MockBackend`.
- `src/data/types.ts` is the data model; each type becomes one database table.

## Moving to a real database

1. Create the Supabase project (Canada region) on the Pro plan for backups before any real family data goes in.
2. Create one table per type in `types.ts`, and write a row-level security policy for each row of the privacy table above.
3. Write `SupabaseBackend implements PortalApi`. Invitations and publishing go in Supabase functions, not the browser.
4. Run `access.test.ts` against it. Do not go live until every test passes.
5. Change the one line in `src/data/index.ts`.
6. Connect Resend for invitation and sign-in emails; turn on Microsoft/Google sign-in and two-step verification.

## Deploying the preview (Cloudflare Pages)

Project root `portal-app`, build command `npm run build`, output directory `dist`.
`public/_redirects` sends every route to the app. Point `portal.entruvant.com` at it when ready.

## Not built yet

Real email, file uploads (documents are text for now), password reset, two-step verification,
Academy / Community / Insights / Specialists / Giving pages, charity gifts and pledges, audit log.
