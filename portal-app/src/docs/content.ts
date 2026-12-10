/**
 * The portal's guides (/docs): one space per audience, each in sections of pages.
 *
 * This text ships inside the app, which anyone can download, so it must be safe to read in public:
 * how the portal works, never names, figures, dates, suppliers or how the firm runs internally.
 * docs.test.ts enforces this. Anything private belongs in the database, behind the access rules.
 *
 * Body format (rendered by md.tsx, never as HTML):
 *   ## Heading / ### Subheading        - item / 1. item        > A note, shown as a callout
 *   **bold** and [text](/path) inline; links must be portal paths.
 */
export type Space = 'family' | 'partner' | 'charity' | 'team';

export interface DocPage {
  slug: string; title: string; summary: string; body: string;
  /** Screens this page describes beyond those it links to: routes, or files under src/ (scripts/docs-check.mjs). */
  screens?: string[];
}
export interface DocSection { title: string; pages: DocPage[] }
export interface DocSpace { id: Space; title: string; tagline: string; sections: DocSection[] }

const family: DocSpace = {
  id: 'family',
  title: 'Family guide',
  tagline: 'How to use your family portal.',
  sections: [
    {
      title: 'Getting started',
      pages: [
        {
          slug: 'welcome',
          screens: ['/family'],
          title: 'Welcome to your portal',
          summary: 'What the portal is for and how it is laid out.',
          body: `
The portal is where your family's work with us lives: where you are on the journey, what comes next, the documents we prepare for you, your giving, and a private line to your advisor.

## Finding your way
- **Home** shows the week at a glance: what is waiting for you, what is coming up, and where you are on the journey.
- **The menu** (top left) lists everything, grouped into your journey, your family's work, and keeping in touch.
- **On a phone**, the four pages you use most sit in the bar at the bottom; everything else is under More.
- **The bell** shows what is waiting for you: a task given to you, a new message, a published document.

## Who sees what
Each page shows only what you may see. Some things are shared with your whole family, some with you alone, and some only once you reach the stage they belong to. Where a page holds something private, it says so beside it.

> If something looks missing, it may belong to a later stage of the journey. Your advisor can tell you when it will appear.
`,
        },
        {
          slug: 'signing-in',
          title: 'Signing in and staying secure',
          summary: 'Passwords, two-step verification and passkeys.',
          body: `
## Signing in
Sign in with your email address and password. If you have switched on two-step verification, you are then asked for a code or your passkey.

## Forgotten password
Choose **Forgot your password?** on the sign-in page. We email a link that works once, for one hour. Setting a new password signs you out everywhere else.

## Two-step verification
Two-step verification means a stolen password alone cannot open your account. You can use either:
- **An authenticator app** on your phone, which shows a six-digit code that changes every thirty seconds.
- **A passkey**: Face ID, Touch ID, Windows Hello or a security key. Nothing to type.

Switch it on, add a passkey or remove one on [Security](/security).

> Once two-step is on, every sign-in asks for it. Keep your authenticator app on a phone you will still have, and consider adding a passkey as well.

## Emails from the portal
Our emails only ever say that something is waiting, never what it is. Sign in to read it. You can switch these emails off on [Security](/security).
`,
        },
        {
          slug: 'your-information',
          title: 'Your information',
          summary: 'Download what we hold, or ask us to delete it.',
          body: `
## Download your information
On [Security](/security), **Download my information** gives you a file of everything the portal holds that you are allowed to see: your answers, tasks, messages, ratings and more.

## Ask us to delete it
On the same page, **Send deletion request** sends a request to your advisor, who will confirm what will be removed and when. Some records of who opened what are kept for a set period, as the law requires.

## Your profile
[Your profile](/family/profile) holds your photograph and a line about you. Your family can see it; you can change or remove the photograph at any time.
`,
        },
      ],
    },
    {
      title: 'Your journey',
      pages: [
        {
          slug: 'journey',
          title: 'The journey',
          summary: 'The seven stages, and where you are.',
          body: `
Our work with a family follows seven stages. [My journey](/family/journey) shows them all: what is done, where you are now, what comes next, and what each stage involves.

## What changes as you move on
- **Tasks** belonging to a stage appear when you reach it, so you only see what matters now.
- **Documents** for a stage are published when they are ready.
- **Ratings**: once a stage is finished, you can tell us how it went, from one to five stars, with a comment if you wish.

> Your advisor moves the family from one stage to the next, usually after a conversation with you.
`,
        },
        {
          slug: 'tasks',
          screens: ['src/ui/TaskBoard.tsx'],
          title: 'Tasks',
          summary: 'What is yours to do, and how to mark progress.',
          body: `
[Tasks](/family/tasks) lists what needs doing, by you, your family or us.

## Working with tasks
- Move a task between **To do**, **In progress** and **Done** by dragging it, or open it and choose the status: both work on a phone and a keyboard.
- Open a task to see its notes, due date, checklist and comments.
- Tick checklist items as you go; comment to ask your advisor a question about it.

## Who can change what
You can move and tick tasks given to you or to the whole family. You can edit only tasks you created yourself.

> The bell reminds you the day before a task is due.
`,
        },
        {
          slug: 'discovery',
          title: 'Discovery and your answers',
          summary: 'Answering the Discovery questions in your own time.',
          body: `
## Discovery
[Discovery](/family/discovery) walks through questions across ten areas of family life. Answer them in your own time and in any order; your answers save as you go.

## Your answers
[My answers](/family/questions) shows the questions beside your answers, marked open or answered. For each answer you choose who may see it. Your choice is kept by the portal itself, not just the page, so it holds everywhere.

> There are no right answers. Your advisor reads them before your next conversation, to make the most of your time together.
`,
        },
        {
          slug: 'ten-areas',
          title: 'Your ten areas over time',
          summary: 'Rating each area, and seeing how it moves.',
          body: `
On the [ten areas](/family/areas) page you rate where you are today in each area, and where you hope to be. Sliders save as you move them.

## Over time
Every rating you save is kept as a dated check-in, so the page can show:
- your first check-in and your latest;
- which areas have moved, and by how much;
- hopes you set a year ago that you have since reached;
- a chart for each area.

## Who sees it
Your ratings are seen by you and your family's advisers only, never by the rest of your family.
`,
        },
        {
          slug: 'academy',
          title: 'The Academy',
          summary: 'Courses, lessons and badges.',
          body: `
[The Academy](/family/academy) holds courses for your family: short videos, readings, knowledge checks and resources.

## Taking a course
- Lessons remember where you stopped, including part-way through a video.
- Knowledge checks are marked as soon as you answer.
- Keep **private notes** on any lesson; only you can read them.
- Discuss a lesson with your family; discussions stay within your family.

## Badges and certificates
Finish every lesson in a course to earn its badge, shown on your profile, and a certificate you can save.
`,
        },
      ],
    },
    {
      title: 'Working together',
      pages: [
        {
          slug: 'messages',
          title: 'Messages',
          summary: 'Talking with your advisor, privately or as a family.',
          body: `
[Messages](/family/messages) holds your conversations with us.

## Choosing who reads it
Before you write, choose the conversation:
- **Just you and your advisor**: nobody else in your family can read it.
- **Your family's conversation**: everyone in your family and your advisor can read it.

The page tells you, above the message box, exactly who will read what you send.
`,
        },
        {
          slug: 'documents',
          title: 'Documents',
          summary: 'Reports and papers we prepare for you.',
          body: `
[Documents](/family/documents) holds what we publish for your family, in folders, newest first.

## Reading and saving
- Open a document to read it in the portal, or download it as a PDF.
- Earlier versions are kept, so you can see how a document has changed.
- Search finds a document by its title.

## Documents for one person
Some documents, such as a personal Discovery report, are written for one member of the family and only that person can open them. If one is written for you, you may choose to share it with your family.
`,
        },
        {
          slug: 'calendar',
          title: 'Calendar and gatherings',
          summary: 'Sessions, gatherings and your own dates.',
          body: `
[Calendar](/family/calendar) shows your family's sessions with us, gatherings we host, and dates your family has added.

## Answering an invitation
Open an event and choose **I will go** or **I can't go**, so we can plan.

## Views
Switch between a month view and a list. Dates that are not yet fixed are listed under the month with an estimate.
`,
        },
        {
          slug: 'forms',
          title: 'Forms',
          summary: 'Questionnaires we send you to fill in.',
          body: `
When we need something from you, such as details before a session, we send a form. It appears on [Forms](/family/forms), with a due date and a note from your advisor.

- Only you and your advisor see your answers.
- Answers save as you write; send them when you are ready.
- Required questions are marked.
- Once sent, your advisor is told that it is in.
`,
        },
        {
          slug: 'travel',
          title: 'Travel preferences',
          summary: 'Telling us how you like to travel for a session.',
          body: `
For sessions away from home, [Travel](/family/travel) asks each person how they like to travel: cabin, seat, transfers, room, food, allergies and access needs, with a short note if you wish.

> **Never** enter passport or membership numbers. The form will not accept them. We ask for those separately when booking.

Your preferences are seen by you and our operations team only. You can change them until the trip is booked, and you are told when it is.
`,
        },
      ],
    },
    {
      title: 'Giving',
      pages: [
        {
          slug: 'giving',
          title: 'Your giving strategy',
          summary: 'Purpose, focus areas, and reviewing a draft.',
          body: `
[Giving](/family/giving) holds your family's giving strategy: its purpose, principles, focus areas and how your giving is split between them.

## Reviewing a draft
When your Giving advisor shares a draft, each member can review it, comment, and suggest a different split. Drafts still being written are never shown.

## Percentages, not amounts
The portal holds your split as percentages only. It never asks for or stores amounts.

## Charities
Your Giving advisor can look into a charity for you (due diligence). Progress and findings appear on the Giving page. You choose whether a charity may know your family's name.
`,
        },
      ],
    },
    {
      title: 'More',
      pages: [
        {
          slug: 'insights-and-partners',
          title: 'Insights and trusted partners',
          summary: 'Articles for your stage, and introductions to specialists.',
          body: `
## Insights
[Insights](/family/insights) brings our articles into the portal, with pieces recommended for the stage you are at. Save any article to read later.

## Trusted partners
[Trusted partners](/family/specialists) lists firms we have met and checked, by area: legal, tax, philanthropy, technology and security, and more. **Ask for an introduction** and we will arrange it.
`,
        },
        {
          slug: 'whats-new',
          title: 'What is new, and asking for more',
          summary: 'Changes to the portal, the roadmap, and suggestions.',
          body: `
- [What's new](/updates) lists changes that affect you, newest first.
- [Roadmap](/roadmap) shows what we are building. On anything not yet done you can say **we would use this**, with a line on why.
- [Suggest a feature](/suggest) sends us an idea of your own. Only you can see your suggestions and our replies.
`,
        },
      ],
    },
  ],
};

const partner: DocSpace = {
  id: 'partner',
  title: 'Partner guide',
  tagline: 'How to use your partner portal.',
  sections: [
    {
      title: 'Getting started',
      pages: [
        {
          slug: 'welcome',
          title: 'Your partner portal',
          summary: 'What it holds and who sees what.',
          body: `
The partner portal is where our work together lives.

- [Overview](/partner) shows the opportunity and the impact of our work together.
- [Joint plan](/partner/plan) holds the tasks we share.
- [Introductions](/partner/introductions) follows the families you introduce.
- [Documents](/partner/documents) holds papers for the partnership.
- [Agreement](/partner/agreement) sets out how we work together.

## What you see about families
You see totals and stages only: never a family's private information, answers or giving.
`,
        },
        {
          slug: 'signing-in',
          title: 'Signing in and security',
          summary: 'Passwords, two-step and passkeys.',
          body: `
Sign in with your email address and password. Switch on two-step verification, with an authenticator app or a passkey, on [Security](/security). If you forget your password, the sign-in page emails a link that works once, for one hour.

Our emails only ever say that something is waiting, never what.
`,
        },
        {
          slug: 'introductions',
          title: 'Introducing a family',
          summary: 'How introductions are followed.',
          body: `
On [Introductions](/partner/introductions), each family you introduce is shown by stage, so you can see how the introduction is progressing without seeing anything private about them.

> If a family asks you about their work with us, please point them to their own advisor.
`,
        },
        {
          slug: 'feedback',
          title: 'What is new and suggestions',
          summary: 'Keeping up with changes.',
          body: `
- [What's new](/updates) lists changes that affect partners.
- [Roadmap](/roadmap) shows what is coming.
- [Suggest a feature](/suggest) sends us an idea.
`,
        },
      ],
    },
  ],
};

const charity: DocSpace = {
  id: 'charity',
  title: 'Charity guide',
  tagline: 'How to use your charity portal.',
  sections: [
    {
      title: 'Getting started',
      pages: [
        {
          slug: 'welcome',
          title: 'Your charity portal',
          summary: 'What it holds and who sees what.',
          body: `
The charity portal connects your organisation with the families we serve.

- [Overview](/charity) shows your work with our families at a glance.
- [In person](/charity/visits) lists families who would like to visit, give in person or serve alongside you. Please keep each visit private, and take no photographs unless the request says the family is happy to be photographed.
- [Volunteer rota](/charity/rota) offers volunteering slots families can take.
- [Updates](/charity/updates) lets you write updates to the families who support you.
- [Reports](/charity/reports) holds your impact reports, and [Due diligence](/charity/documents) the documents we ask for.
- [Profile](/charity/profile) describes your organisation.
- [Messages](/charity/messages) is your line to our Giving team.

## Families who give anonymously
A family may choose not to be named to you. You only learn a family's name when they have agreed to it.
`,
        },
        {
          slug: 'due-diligence',
          title: 'Due diligence',
          summary: 'Sending the documents we ask for.',
          body: `
Before recommending a charity to a family, our Giving team checks it. On [Due diligence](/charity/documents) you see what we have asked for and can upload each document.

Your documents are seen by our Giving team only.
`,
        },
        {
          slug: 'updates',
          title: 'Updates and reports',
          summary: 'Telling families about your work.',
          body: `
Write an update on [Updates](/charity/updates) to tell the families who support you what their giving has made possible. Keep updates free of anyone's personal details.

[Reports](/charity/reports) holds the impact reports you share with us.
`,
        },
        {
          slug: 'security',
          title: 'Signing in and security',
          summary: 'Passwords, two-step and passkeys.',
          body: `
Sign in with your email address and password. Switch on two-step verification, with an authenticator app or a passkey, on [Security](/security). Our emails only ever say that something is waiting, never what.
`,
        },
      ],
    },
  ],
};

const team: DocSpace = {
  id: 'team',
  title: 'Team handbook',
  tagline: 'How the team uses the portal.',
  sections: [
    {
      title: 'Your day',
      pages: [
        {
          slug: 'this-week',
          title: 'This week and your desk',
          summary: 'Where to start each day.',
          body: `
[This week](/advisor) is your desk: four figures for your role and a ranked **Do next** list. Work from the top.

- [Inbox](/advisor/inbox) gathers messages from the families you advise.
- [Tasks](/advisor/tasks) shows every task you can see, overdue first.
- Press **⌘K** (Ctrl+K on Windows) anywhere for the command menu, or **g** then a letter to jump between pages.

> The bell shows what is waiting. Emails only say that something is waiting, never what, so nothing private sits in an inbox.
`,
        },
        {
          slug: 'tasks',
          screens: ['/advisor/tasks', 'src/ui/NewTask.tsx'],
          title: 'Giving out tasks',
          summary: 'Tasks for families and for each other.',
          body: `
Use **New task** to give a task to a family, a member, or a colleague.

- Tasks for a family appear to them only once they reach the task's stage.
- Tick **Tell them by email** only when it matters: otherwise the bell is enough.
- Team tasks are never shown to families.
- Advisers can add tasks for their own families; Operations can add them for any family.
`,
        },
        {
          slug: 'forms',
          title: 'Sending a form',
          summary: 'Questionnaires to a family or chosen members.',
          body: `
On [Forms](/advisor/forms), write a form once and send it to a whole family or chosen members, with a due date and a note. You are told when each one comes back; answers are on the family's page.
`,
        },
      ],
    },
    {
      title: 'Families',
      pages: [
        {
          slug: 'families',
          screens: ['/advisor/families/:id'],
          title: 'Working with a family',
          summary: 'The family page and what it shows you.',
          body: `
Open a family from [Families](/advisor/families). Its page holds the journey stage, tasks, documents, Discovery, the ten areas over time, giving, hours and usage.

## What you can see
You see the families you advise. Answers a member has kept private are not shown, and some things belong only to the person they are written for.

## Moving a family on
Move the stage after you have spoken with the family. Tasks and documents for the new stage then appear for them.
`,
        },
        {
          slug: 'documents',
          screens: ['/advisor/families/:id'],
          title: 'Publishing a document',
          summary: 'Folders, versions, and who a document is for.',
          body: `
Every document is either for the **whole family** or for **one member**. Check this before publishing: a personal report must be set to its person.

- Publishing tells the family through the bell.
- A new version keeps the earlier ones.
- Strategy documents can be printed to PDF on our letterhead.
`,
        },
        {
          slug: 'giving',
          title: 'Giving work',
          summary: 'Drafts, sharing and due diligence.',
          body: `
On [Giving](/advisor/giving), write a draft strategy, preview it, and share it when the split adds to 100%. Families never see a draft until it is shared. Only a draft can be edited; to change a shared strategy, start a new version.

> The portal holds percentages only. Never write amounts into a strategy, comment or note.
`,
        },
      ],
    },
    {
      title: 'The firm',
      pages: [
        {
          slug: 'time',
          title: 'Recording your time',
          summary: 'Logging hours against a family or the firm.',
          body: `
On [Your time](/advisor/time), log hours against a family's plan or against firm work. Use the timer or enter hours for the day; submit the week when it is complete.

Sales time names the prospect or introduction and the step, so the firm can see how long it takes a family to join.
`,
        },
        {
          slug: 'expenses',
          title: 'Claiming expenses',
          summary: 'Receipts, submitting, approval and payment.',
          body: `
On [Expenses](/advisor/expenses), claim what you have spent on the firm's behalf.

1. **New claim**: date, category, amount, what it was for and where.
2. Add a photo or PDF of the receipt, or say why there is none.
3. **Submit**, or save it and submit later. Tick several to submit together.

Operations approves or sends a claim back with a reason, then marks it paid with a reference. Nobody decides their own claim: claims from Operations go to the expenses deputy.

## Who sees amounts
Amounts and receipts are seen by you and Operations only. A claim charged to a family is never shown to that family or its other advisers.

> Mileage is worked out for you from the miles you enter.
`,
        },
        {
          slug: 'admin',
          title: 'The admin console',
          summary: 'For Operations: people, roles and the access log.',
          body: `
[Admin](/advisor/admin) is for Operations.

- **Needs attention** lists what to act on, most urgent first: staff without two-step, deletion requests and how long they have waited, claims nobody can approve, invitations not taken up, and more.
- **People**: set team roles and name the expenses deputy. Nobody can remove their own Operations role, and there is always one Operations lead.
- **Log**: every access, for any dates, by person or family, with a download.

> A deletion request must be answered within one month. The console counts the days.
`,
        },
        {
          slug: 'security',
          screens: ['/security'],
          title: 'Security for the team',
          summary: 'Two-step, devices and what never to do.',
          body: `
- Two-step verification is required for every member of the team. Without it you see nothing.
- Prefer a passkey; keep the authenticator app as a fallback.
- Never paste a password, key or code into a message, task, comment or document.
- Never put a family's private details in an email: the portal tells them something is waiting.
- If a device is lost, tell Operations at once.
`,
        },
      ],
    },
  ],
};

export const SPACES: DocSpace[] = [family, partner, charity, team];
