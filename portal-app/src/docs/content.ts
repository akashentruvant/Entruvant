/**
 * The portal's docs (/docs): one space per audience, each in sections of pages.
 *
 * This text ships inside the app, which anyone can download, so it must be safe to read in public:
 * how the portal works, never names, figures, dates, suppliers or how the firm runs internally.
 * docs.test.ts enforces this. Anything private belongs in the database, behind the access rules.
 *
 * Body format (rendered by md.tsx, never as HTML):
 *   ## Heading / ### Subheading        - item / 1. item        > A note, shown as a callout
 *   **bold** and [text](/path) inline; links must be portal paths.
 *   ![shot-id] on its own line places a screenshot defined in the page's `shots`.
 *
 * Screenshots come from the demo data (never live) through scripts/docs-shots.cjs, so they can be
 * retaken whenever the screens change: node scripts/docs-shots.cjs [space/slug ...]
 */
export type Space = 'family' | 'partner' | 'charity' | 'team';

/** Who the screenshot is taken as (demo accounts only). */
export type ShotAs = 'family' | 'ops' | 'advisor' | 'giving' | 'sales' | 'partner' | 'charity';

export interface Shot {
  id: string;
  as: ShotAs;
  /** The route to open. */
  at: string;
  alt: string;
  caption?: string;
  /** Playwright selectors clicked in order before the picture is taken. */
  click?: string[];
  /** A selector scrolled to the top of the picture. */
  scroll?: string;
}

export interface DocPage {
  slug: string; title: string; summary: string; body: string;
  /** Screens this page describes beyond those it links to: routes, or files under src/ (scripts/docs-check.mjs). */
  screens?: string[];
  shots?: Shot[];
}
export interface DocSection { title: string; pages: DocPage[] }
export interface DocSpace { id: Space; title: string; tagline: string; sections: DocSection[] }

export const shotFile = (space: Space, slug: string, id: string) => `img/docs/${space}-${slug}-${id}.webp`;

const family: DocSpace = {
  id: 'family',
  title: 'For families',
  tagline: 'How your family portal works, page by page.',
  sections: [
    {
      title: 'Getting started',
      pages: [
        {
          slug: 'welcome',
          title: 'Your portal at a glance',
          summary: 'What the portal is for, how it is laid out, and where to begin.',
          screens: ['/family'],
          shots: [
            { id: 'home', as: 'family', at: '/family', alt: 'The family Home page: a greeting, the journey with the current stage marked, what is waiting for you, and your advisers.', caption: 'Home: where you are, what is waiting, and who is looking after you.' },
            { id: 'menu', as: 'family', at: '/family', click: ['button.menubtn'], alt: 'The full-screen menu in navy: your journey, your family’s work, and keeping in touch, with account links along the bottom.', caption: 'The menu groups every page. Account pages sit along the bottom.' },
          ],
          body: `
The portal is where your family's work with us lives: where you are on the journey, what comes next, what we prepare for you, your giving, and a private line to your advisor. Everything in it belongs to your family, and every time someone at Entruvant opens your family's information it is recorded where you can see it.

![home]

## Home
Home answers three questions each time you sign in.

- **Where are we?** The journey, with the stage you are in marked and what comes after it.
- **What is waiting for me?** Tasks given to you, messages, and anything new in your documents. When a proposal is waiting for you, a card at the top takes you to it. When nothing is waiting, Home says so.
- **Who is looking after us?** Your family advisor and, once giving work begins, your Giving advisor.

Further down you will find the time set aside for your family at each stage, what you have received so far, learning for each of you, and **Who has seen your family's information**: the record of every time someone at Entruvant opened your answers or documents.

## The menu
The menu button, top left, opens every page, grouped into three:

- **Your journey**: Home, My journey, Tasks, Discovery, the Academy and the Calendar.
- **Your family's work**: Giving, Forms, Documents, Travel and Trusted partners.
- **Keep in touch**: Messages, Insights, the Community when it is open, and your profile.

A fourth column names your advisor, with a link to write to them. **What's new** sits top right; along the bottom are Notifications, the Docs, the roadmap, Suggest a feature and Security.

![menu]

## On a phone
The four pages you use most (Home, Tasks, Giving and Messages) sit in a bar at the bottom of the screen; everything else is under **More**. Every page works on a phone, including moving tasks without dragging.

## The bell
The bell, top right, shows what is waiting for you: a task given to you, a message, a comment on one of your tasks, a newly published document, or a task due tomorrow or overdue. Open it to go straight there.

Beside each one you can mark it read or unread, or clear it once you have dealt with it. [Notifications](/notifications) keeps everything in one place: what is unread, everything, and what you cleared, which you can bring back.

## Who sees what
Every page shows only what you may see, and the portal itself enforces it, not just the page. Some things are for the whole family, some for you alone, and some appear only when you reach the stage they belong to. Where a page holds something private, it says so beside it.

> If something seems to be missing, it may belong to a later stage. Your advisor can tell you when it will appear.
`,
        },
        {
          slug: 'signing-in',
          title: 'Signing in and staying secure',
          summary: 'Passwords, two-step verification, passkeys, and the emails we send.',
          shots: [
            { id: 'security', as: 'family', at: '/security', alt: 'The Security page: two-step verification, passkeys, password, email notifications and your information.', caption: 'Security: everything about your account in one place.' },
          ],
          body: `
## Signing in
Sign in with your email address and password. If you have switched on two-step verification, you are then asked for a six-digit code or your passkey.

## Forgotten password
Choose **Forgot your password?** on the sign-in page and enter your email address. We email a link that works once, for one hour. Setting a new password signs you out on every other device. The answer is the same whether or not the address has an account, so nobody can use the page to find out who is a client.

To change your password while signed in, use **Change my password** on [Security](/security): we email you a link.

![security]

## Two-step verification
Two-step verification means a stolen password alone cannot open your account. It is optional for families, and we recommend it. You can use either, or both:

- **An authenticator app** on your phone, which shows a six-digit code that changes every thirty seconds. Choose **Add an authenticator app**, scan the picture with the app, and type the code it shows.
- **A passkey**: Face ID, Touch ID, Windows Hello or a security key. Choose **Add a passkey on this device**. Nothing to type: you confirm with your face, finger or device.

Once two-step is on, every sign-in asks for it. You can list, add and remove passkeys on [Security](/security).

> Keep your authenticator app on a phone you will still have, and add a passkey as well, so losing one device does not lock you out.

## Emails from the portal
When something is waiting and you have not seen it for a while, we send one short email. For your privacy it says only **how many** things are waiting, never what they are or who they are from, and you receive at most one an hour. Switch these emails off with **Email me when something is waiting** on [Security](/security).

## Keep in mind
- Entruvant will never ask for your password or a code.
- We never change bank or payment details by email or message.
- If anything asks you for either, do not answer it; tell your advisor.
`,
        },
        {
          slug: 'your-information',
          title: 'Your information and your profile',
          summary: 'Downloading what we hold, asking us to delete it, and what others see about you.',
          shots: [
            { id: 'profile', as: 'family', at: '/family/profile', alt: 'A family member’s profile: photograph, a line about them, their place in the family, and badges from the Academy.', caption: 'Your profile, as your family and the Entruvant team see it.' },
          ],
          body: `
Your information belongs to you and your family. The portal lets you see it, take a copy of it, and ask for it to be removed.

## Download your information
On [Security](/security), **Download my information** gives you a file of everything you can see in the portal: your answers, tasks and comments, messages, ratings, travel preferences and more. The download is recorded in your family's access log.

## Ask us to delete it
On the same page, **Send deletion request** asks for information to be removed. Choose whether it is **my own information** or **our whole family's information**, say what should be deleted, and add anything we should know. Entruvant confirms with you before anything is removed, then deletes it within thirty days. A record that the request was made is kept.

## Who has seen your family's information
On Home, **Who has seen your family's information** lists every time someone at Entruvant opened your family's answers or documents: who, what and when.

## Your profile
[Your profile](/family/profile) holds your photograph, a line about you, your place in the family, and the badges you have earned in the Academy.

![profile]

- **Photograph**: choose a clear photograph of your face. It is cropped to a square, and hidden details such as where it was taken are removed before it is saved. Change or remove it at any time.
- **Edit one part at a time**: the top of the page, About and Contact each have their own **Edit**.
- **How to say your name**: written as it sounds, so nobody has to guess. It shows under your name.
- **A line about you, and your languages**: a sentence in your own words, and the languages you speak.
- **See it as**: preview your profile as your family and the team see it, or as other families do. Nothing changes while you preview.
- **Your advisor's profile** shows the days and hours they work in their own time zone, and says when they are outside them and when they are back.
- **Who sees it**: your family and the Entruvant team. You may also let other Entruvant families see your name, photograph, title, the line about you and your badges, for the community. Never your phone, where you live, your answers or anything else.
`,
        },
      ],
    },
    {
      title: 'Your journey',
      pages: [
        {
          slug: 'proposal',
          title: 'Your proposal',
          summary: 'Reading a proposal, accepting or declining it, and asking about it.',
          body: `
When your advisor has prepared what we propose for your family, you are told there is a proposal waiting, and a card on your [Home](/family) takes you to it. The email never shows the price.

## Reading it
[Your proposal](/family/proposal) reads like a letter: a short introduction, then the work stage by stage, with the hours set aside and the fee for each part, any discount, the total before any sales tax, and the terms.

Only the people it was sent to can read it and answer it. Others in your family do not see it unless it was sent to them too.

## Answering it
- **Accept** sets up your plan: the stages and the time set aside for each appear in [My journey](/family/journey), with the time set aside for your family.
- **Decline**, with a reason if you wish. Your advisor is told.
- **Ask a question** opens [Messages](/family/messages).

A proposal is open until the date it shows. If it has expired, or your advisor sends a new version, ask for or read the latest one; earlier proposals stay listed below it.
`,
        },
        {
          slug: 'journey',
          title: 'The journey',
          summary: 'The seven stages, where you are, and what each involves.',
          shots: [
            { id: 'journey', as: 'family', at: '/family/journey', alt: 'My journey: the seven stages, with the current stage marked “You are here”, what you have done, and what comes next.', caption: 'My journey: the whole road, one stage at a time.' },
          ],
          body: `
Our work with a family follows seven stages, one at a time. Each stage is agreed and paid for before it begins, so a stage opens only when you reach it. [My journey](/family/journey) shows the whole road: where you have been, where you are, and what lies ahead.

![journey]

## Reading the page
Each stage shows:

- **What it involves for you**: the sessions, the questions, the time it asks of you.
- **What you have done**: answers given, tasks finished, documents received.
- **When you get here**: for stages still to come, what to expect.

The stage you are in is marked **You are here**. Links take you straight to what the stage needs: your answers, your documents, your travel for a gathering, the Academy.

## What changes as you move on
Your advisor moves the family to the next stage, usually after a conversation with you. When they do:

- the stage's **tasks** appear on your Tasks page;
- its **Academy course** opens;
- its **documents** are published as they are ready.

## Telling us how a stage went
Once a stage is finished you can rate it, from one to five stars, with a comment if you wish. Only your advisor and our Operations lead read it.
`,
        },
        {
          slug: 'tasks',
          title: 'Tasks',
          summary: 'What is yours to do, how to move it on, and who sees what.',
          screens: ['src/ui/TaskBoard.tsx'],
          shots: [
            { id: 'board', as: 'family', at: '/family/tasks', alt: 'The Tasks page as a board, with columns To do, In progress and Done, and task cards in each.', caption: 'The board. Drag a card, or open it and choose where it goes.' },
          ],
          body: `
[Tasks](/family/tasks) holds tasks from your advisor, tasks for the whole family, and anything you add for yourself.

![board]

## Board or list
Switch between a **board**, with columns To do, In progress and Done, and a **list**, which is easier to read on a phone. Filter to see only your own tasks or the whole family's.

## Moving a task on
- Drag a card to another column, or
- open it and choose its status. This works on a phone and from a keyboard.

## Inside a task
Open a task to see:

- **notes** from whoever created it;
- its **due date** and **priority**;
- a **checklist**: tick items as you go;
- **comments**: ask a question about the task. Everyone in your family and your advisor can read comments. They cannot be edited or deleted, so the record stays true.

## Adding your own
**Add a task for yourself** puts a task on the board for you, or for the whole family.

## Who can change what
You can move and tick tasks given to you or to the whole family. You can edit only the tasks you created yourself. Your advisor sees every task in your family.

> The bell reminds you the day before a task is due, and again the day after if it is still open.
`,
        },
        {
          slug: 'discovery',
          title: 'Discovery and your fifteen questions',
          summary: 'The Snapshot questions, the hundred Discovery questions, and who reads each answer.',
          screens: ['/family/questions'],
          shots: [
            { id: 'discovery', as: 'family', at: '/family/discovery', alt: 'The Discovery page: the track, what you receive and what it leads to, progress, the Legacy Snapshot card, and the ten areas.', caption: 'Discovery: your fifteen questions first, then the ten areas.' },
            { id: 'question', as: 'family', at: '/family/questions', alt: 'The fifteen Snapshot questions, each with an answer box and the choice of who may read the answer.', caption: 'Each answer carries its own choice of who may read it.' },
          ],
          body: `
Discovery is where you put your family's story, hopes and concerns into your own words, at your own pace, before or instead of some conversations with your advisor. Everything is on the [Discovery](/family/discovery) page.

![discovery]

## Your fifteen questions
Most families begin with the **Legacy Snapshot**: fifteen questions, shown as a card on the Discovery page. Answer them in any order; each saves as you go. [Open your fifteen questions](/family/questions).

![question]

## Who reads each answer
Beside every answer, choose who may read it:

- **Only me**: nobody else, not even your advisor.
- **Me and my advisor**.
- **My family and my advisor**.

You can change it at any time. The portal enforces your choice everywhere, including in what other members see and what your advisor can open.

## The hundred questions
Discovery itself is a hundred questions across ten areas of family life, ten in each. A family may walk Family, Business or Giving Discovery, or more than one, as agreed with your advisor. For each track the page shows what you will receive and what it leads to.

- Open an area, read its introduction, and choose **Begin this area**.
- Move through with **Next question**; your answers save as you write.
- Rate the area from 1 to 10: where it is today, and where you hope it will be in a year. Only you and your advisor see your ratings.

> There are no right answers, and nothing is shared unless you say so. Your advisor reads what you have chosen to share before your next conversation, to make the most of your time together.
`,
        },
        {
          slug: 'ten-areas',
          title: 'Your ten areas over time',
          summary: 'Rating each area, checking in, and seeing how things move.',
          shots: [
            { id: 'areas', as: 'family', at: '/family/areas', alt: 'The ten areas page: a slider for today and one for a year from now in each area, with charts over time below.', caption: 'Each slider saves as you move it.' },
          ],
          body: `
On the [ten areas](/family/areas) page you rate each area of family life twice: where it stands **today**, and where you hope it will be **in a year**. Come back every few months and the change shows below.

![areas]

## Checking in
- Move the sliders; each saves as you move it.
- Saving again on the same day keeps the latest.
- An area you have not rated yet says **Not rated yet**.

## Over time
Every day you rate is kept as a check-in, so the page can show:

- your **first** check-in and your **latest**;
- which areas have **moved**, and by how much;
- hopes you set a year ago that you have since **reached**;
- a **chart** for each area.

## Who sees it
Your ratings are seen by you and your family's advisers only, never by the rest of your family.

> After a few months without a check-in, the portal reminds you. A quick check-in before each session helps your advisor see what has changed.
`,
        },
        {
          slug: 'academy',
          title: 'The Academy',
          summary: 'Courses, lessons, knowledge checks, notes, badges and certificates.',
          shots: [
            { id: 'academy', as: 'family', at: '/family/academy', alt: 'The Academy: continue learning, courses for your family, and the Leadership Pathway.', caption: 'The Academy opens with where you left off.' },
          ],
          body: `
[The Academy](/family/academy) holds courses for your family: short videos, readings, knowledge checks and resources, chosen for the stage you are in and the roles you are growing into.

![academy]

## What you will find
- **Continue learning**: the lesson you were last on.
- **Courses for your family**: those open to you now. Further courses open as your family moves through the journey.
- **Leadership Pathway**: for leaders of a family business, three programmes of seven courses, four hours each, for you and the leaders around you. It is part of Business Discovery; ask your advisor if you would like your family to walk it.

## Taking a course
Each course opens with what you will take away, then its lessons in order.

- **Videos** play in the page and remember where you stopped.
- **Knowledge checks** show how you did straight away.
- **Private notes** on any lesson are for you alone.
- **Discussion** on a lesson stays within your family.
- **Assignments**: your advisor can reply, and only you see the reply.

## Badges and certificates
Complete every lesson of a course to earn its badge, shown on your profile, and a certificate you can save or print. Once earned, a badge is kept.

## Telling us how a course went
Rate a course from one to five stars, with a comment if you wish.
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
          shots: [
            { id: 'messages', as: 'family', at: '/family/messages', alt: 'Messages: two conversations on the left, the family conversation and a private one with the advisor, and the open thread on the right.', caption: 'Two conversations: the family’s, and yours alone.' },
          ],
          body: `
[Messages](/family/messages) holds your conversations with your advisor. There are two, and the page always says who can read each.

![messages]

## The two conversations
- **Your family's conversation**: everyone in your family on the portal and your advisor can read it.
- **Just you and your advisor**: private. Nobody else in your family sees it.

Choose the conversation before you write. Above the message box, the page names exactly who will read what you send.

## Starting points
If you are not sure how to begin, the page offers a few: "Could we arrange a call this week?", "A question about our next session", "There is something I would rather not raise with the whole family."

## Replies
Your advisor reads every message and usually replies within a working day. For anything urgent, call them. Messages are kept with your family's records.
`,
        },
        {
          slug: 'documents',
          title: 'Documents',
          summary: 'Reports we prepare for you, sending us a document, and what comes next.',
          shots: [
            { id: 'documents', as: 'family', at: '/family/documents', alt: 'Documents: folders for your journey and giving, the newest document on top, and Coming next.', caption: 'Documents in folders, newest first, with what is still to come.' },
          ],
          body: `
[Documents](/family/documents) holds everything your advisor has prepared for you, and what you have sent them.

![documents]

## Folders
Documents sit in folders (your journey, giving, and others as your work grows), with the newest on top. Search finds a document by its title.

## Reading and saving
- Open a document to read it in the page; PDFs open in the portal.
- Download it, or print or save it as a PDF.
- Earlier versions are kept, so you can see how a document has changed.

Opening a document is recorded in your family's access log.

## Documents for one person
Some documents, such as your own Discovery report, are written for one member of the family, and only that person can open them. If one is written for you, you may choose to share it with your family.

## Sending a document
**Send a document to your advisor** uploads a file for them. By default only you and your advisor see it; tick **Also share with my family** to let your family see it too.

## Coming next
**Coming next** lists what your advisor will prepare for you as your journey goes on. Each appears in its folder when it is ready.

## Telling us how a document landed
Rate a published document from one to five stars, with a comment if you wish.
`,
        },
        {
          slug: 'calendar',
          title: 'Calendar and gatherings',
          summary: 'Sessions, gatherings, your own dates, and answering invitations.',
          shots: [
            { id: 'calendar', as: 'family', at: '/family/calendar', alt: 'The family calendar as a month, with events marked, and the chosen day’s events below.', caption: 'The month view. Choose a day to see it in full.' },
          ],
          body: `
[Calendar](/family/calendar) brings together gatherings we would be glad to see you at, evenings Entruvant hosts, and your family's own dates and calls.

![calendar]

## Views
Switch between a **month** and a **list**. In the month, choose a day to see its events in full below. Dates not yet fixed are listed under the month as **Date to be confirmed**.

## Answering an invitation
Each of you answers for yourself: **I will go** or **I can't go**. Changed your mind? Choose **I can no longer go** or **I can go after all**. **Add to my calendar** puts the event in your own calendar.

## Your family's own dates
**Add a date** records something for your family: a date, an optional end, where, and a note. Your family and your advisers see it, so we can plan around it. Nobody else does. Choose dates from the calendar that opens when you tap a date; it shows a whole month, with the month and year to jump between.

Your own monthly connections and any confirmed visit to a charity appear too, with their time, on the day they fall.

> Where an event has a course to prepare, the calendar links to it in the Academy.
`,
        },
        {
          slug: 'forms',
          title: 'Forms',
          summary: 'Questionnaires we send you, answering, and sending.',
          shots: [
            { id: 'forms', as: 'family', at: '/family/forms', alt: 'Forms: the forms sent to you, each with a due date and its status.', caption: 'Forms waiting for you, and those you have sent.' },
          ],
          body: `
When we need to know something before a session, a weekend or a decision, we send a form. It appears on [Forms](/family/forms), with a due date and a note from your advisor.

![forms]

## Answering
- Only you and your advisor see your answers.
- Answers save a second after you stop typing, so you can leave and come back.
- Required questions are marked; a bar shows how far you are.
- Choose **Send my answers** when you are ready. Your advisor is told.

## After sending
Your answers stay on the page, marked with when you sent them. If your advisor closes a form, it says **This form is closed**; if they reopen it, you can change your answers.
`,
        },
        {
          slug: 'travel',
          title: 'Travel preferences',
          summary: 'How you like to travel for a gathering, and how we confirm it.',
          shots: [
            { id: 'travel', as: 'family', at: '/family/travel', alt: 'The travel form: which gathering, flights and transfers, where you stay, food and allergies, and access needs.', caption: 'Tell us once; our operations team arranges the rest.' },
          ],
          body: `
For gatherings away from home, [Travel](/family/travel) asks each of you how you would like to travel and what you need while you are with us. Our operations team arranges everything and confirms it with you here.

![travel]

## What we ask
- **The trip**: which gathering, and who you are sharing with.
- **Flights and transfers**: where you are travelling from, your preferred airport, how you would like to fly, and getting from the airport. Start typing an airport's code, city or name and choose it from the list; smaller private-aviation airfields are included, and you can type any airport that is not listed.
- **Where you stay**: your room.
- **Food**: anything the kitchen should know, and any allergy with how serious it is.
- **Access needs**, and anything else we should know.

> **Never** enter passport or membership numbers. The form will not accept them. Airline programmes are asked for by name only; we ask for numbers when we book.

## Who sees it
Only you and our operations team. Not your advisor, and not the rest of your family.

## After you send it
The page shows our progress and any note from our team. You can change your preferences until the trip is booked, and you are told when it is. To change a booked trip, send us a message.
`,
        },
      ],
    },
    {
      title: 'Giving',
      pages: [
        {
          slug: 'giving',
          title: 'Your giving',
          summary: 'The giving path, your strategy, reviewing a draft, charities and due diligence.',
          shots: [
            { id: 'giving', as: 'family', at: '/family/giving', alt: 'The Giving page: what your family’s giving is for, the giving path alongside your journey, and your Giving Strategy.', caption: 'Giving opens on what your giving is for.' },
          ],
          body: `
[Giving](/family/giving) holds your family's giving: why you give, how, and where it goes. It opens on what your giving is for, in your family's words.

![giving]

## Your giving path
Giving runs alongside your family's journey:

1. **Giving Discovery**: each of you answers the giving questions in your own words, first the principal, then the other generations.
2. **Your answers come together** into one purpose, agreed as a family. What each of you said can be brought together without names if you prefer.
3. **Your Giving Strategy**: your purpose, principles, focus areas and champions, written with you.
4. **Each year**, look back together and set the next.

## Reviewing a draft
When your Giving advisor shares a draft, it says **Waiting for you**. Read it, then choose **I am happy with this draft** or **I would like changes**. Say what you would change in a comment, or suggest a different split between focus areas. Drafts still being written are never shown to you.

## Percentages, never amounts
Your strategy shows how your giving is split between focus areas, as percentages. The portal never asks for or stores amounts of money.

## Print or save
**Print or save as PDF** gives you the strategy on our letterhead, marked draft, shared or agreed.

## The charities you give to
Gifts appear once they are made, each followed from pledge to thanks, with no amounts shown. When a charity you support writes to its donors, its news appears here, along with chances to serve alongside it. You choose whether a charity may know your family's name.

## Before you give
**Ask us to look into an organisation** asks your Giving advisor to check it (due diligence). Progress and findings appear on the page as they are written. You can withdraw a request.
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
          summary: 'Articles for your stage, and introductions to specialists we have checked.',
          shots: [
            { id: 'insights', as: 'family', at: '/family/insights', alt: 'Insights: a featured article, articles recommended for your stage, and the library.', caption: 'Insights, with pieces chosen for the stage you are at.' },
            { id: 'partners', as: 'family', at: '/family/specialists', alt: 'Trusted partners: a search box and six kinds of help, each showing its areas and our trusted firms.', caption: 'Find the right help, then ask for an introduction.' },
          ],
          body: `
## Insights
[Insights](/family/insights) brings our articles into the portal.

![insights]

- **Recommended for you**: pieces matched to the stage you are at.
- **The library**: everything else, newest first. Search it, or filter by part of the journey.
- **Save for later**, and see what is **unread**.

## Trusted partners
[Trusted partners](/family/specialists) opens on **What do you need help with?** Type a word (a school, a yacht, trusts) or choose one of six kinds of help, such as Wealth and structure or Homes and assets. Each shows its areas: where we have firms, **See our trusted firms** lists them, each with what families most often ask them for; where we do not yet, **Ask us to find someone** opens a private message to your advisor with the question written for you to send.

![partners]

- We meet every firm, and the people who would look after you, not just the website. We check regulation, references from families we know, and how they handle discretion.
- If we have any commercial relationship with a firm, you see it before you ask.
- **Ask for an introduction**, say what you would like help with, and we make it personally. Nothing about your family is passed on until you ask.
- Our operations team and your advisor see the request. The rest of your family does not.

Anything not listed? Ask your advisor from the foot of the finder.
`,
        },
        {
          slug: 'whats-new',
          title: 'What is new, and asking for more',
          summary: 'Changes to the portal, the roadmap and your vote, and suggestions.',
          shots: [
            { id: 'roadmap', as: 'family', at: '/roadmap', alt: 'The roadmap: what we are building, with items you can open to say your family would use them.', caption: 'The roadmap. Open anything not yet built to say you would use it.' },
          ],
          body: `
## What's new
[What's new](/updates) lists every change to the portal that affects you, newest first, written for you.

## The roadmap
[Roadmap](/roadmap) shows what we are building. Open any item to read what it will do and why it matters to you.

![roadmap]

On anything not yet built, choose **Yes, we would use this**, with a line on what it would help you do. It helps us decide what to build first. Only your family and the Entruvant team see your vote; other families never do. You can take your vote back.

## Suggest a feature
[Suggest a feature](/suggest) sends us an idea of your own. Only you can see your suggestions and our replies. You can also rate the portal there.
`,
        },
      ],
    },
  ],
};

const partner: DocSpace = {
  id: 'partner',
  title: 'For partners',
  tagline: 'How your partner portal works.',
  sections: [
    {
      title: 'Getting started',
      pages: [
        {
          slug: 'welcome',
          title: 'Your partner portal',
          summary: 'What it holds, and what you see about families.',
          shots: [
            { id: 'overview', as: 'partner', at: '/partner', alt: 'The partnership at a glance: the opportunity, families introduced, seats filled and impact so far.', caption: 'The partnership at a glance.' },
          ],
          body: `
The partner portal is where our work together lives.

![overview]

## The pages
- [Overview](/partner): the opportunity, the families you introduced, seats filled in a cohort, Snapshots complete, and impact so far.
- [Joint plan](/partner/plan): the tasks we share, with owners and dates.
- [Introductions](/partner/introductions): introduce a family and follow where each one is.
- [Documents](/partner/documents): papers for the partnership, some co-branded.
- [Agreement](/partner/agreement): how we work together, in outline.

## What you see about families
You see totals, and where each family you introduced is on the journey. What families say, and their answers, documents and giving, stay between them and Entruvant.
`,
        },
        {
          slug: 'introductions',
          title: 'Introducing a family',
          summary: 'Sending an introduction, and following it.',
          shots: [
            { id: 'intros', as: 'partner', at: '/partner/introductions', alt: 'Introductions: a form to introduce a family, and your introductions with where each one is.', caption: 'Introduce a family, then follow it here.' },
          ],
          body: `
On [Introductions](/partner/introductions) you introduce a family and follow how the introduction is progressing.

![intros]

## Introducing a family
1. Give the family's name, a contact name and email address.
2. Choose a cohort, or private Discovery.
3. Add a note for Entruvant if it helps.
4. **Send introduction**. We contact the family within two working days.

> Only introduce families who have agreed to be contacted.

## Following it
Each introduction shows its stage, so you can see how it is going without seeing anything private about the family. If a family asks you about their work with us, please point them to their own advisor.
`,
        },
        {
          slug: 'signing-in',
          title: 'Signing in and security',
          summary: 'Passwords, two-step, passkeys and emails.',
          body: `
Sign in with your email address and password. On [Security](/security) you can switch on two-step verification with an authenticator app or a passkey (Face ID, Touch ID, Windows Hello or a security key), change your password, and download your information.

If you forget your password, the sign-in page emails a link that works once, for one hour.

Our emails only ever say how many things are waiting, never what they are, and at most one an hour. Entruvant will never ask for your password or a code.
`,
        },
        {
          slug: 'feedback',
          title: 'What is new, and suggestions',
          summary: 'Keeping up with changes, and asking for more.',
          body: `
- [What's new](/updates) lists the changes that affect partners, newest first.
- [Roadmap](/roadmap) shows what is coming for partners. Open an item to read what it will do.
- [Suggest a feature](/suggest) sends us an idea. Only you see your suggestions and our replies.
`,
        },
      ],
    },
  ],
};

const charity: DocSpace = {
  id: 'charity',
  title: 'For charities',
  tagline: 'How your charity portal works.',
  sections: [
    {
      title: 'Getting started',
      pages: [
        {
          slug: 'welcome',
          title: 'Your charity portal',
          summary: 'What it holds, and what families see about you.',
          shots: [
            { id: 'overview', as: 'charity', at: '/charity', alt: 'The charity overview: gifts and pledges, updates sent to donors, volunteers signed up, and what we need from you.', caption: 'Your overview: gifts, updates, volunteers and what we need.' },
          ],
          body: `
The charity portal connects your organisation with the families who give through Entruvant.

![overview]

## The pages
- [Overview](/charity): gifts and pledges, updates sent to donors, volunteers signed up, and what we still need from you.
- [In person](/charity/visits): families who would like to visit, give in person or serve alongside you.
- [Volunteer rota](/charity/rota): times you could use help, which families can sign up for.
- [Updates](/charity/updates): news to the families who give to you.
- [Reports](/charity/reports): impact reports, in outcomes rather than money.
- [Due diligence](/charity/documents): the documents our Giving team reviews.
- [Messages](/charity/messages): your line to our Giving team. Families do not see these messages.
- [Profile](/charity/profile): your mission, registration number and a contact.

## Gifts and pledges
Gifts appear once agreed, recorded by our Giving team. A family's name appears only if they chose to share it; amounts are agreed with you directly and are not shown here. **Say thank you** tells the family that you have thanked them, without passing on anything else.

## What families see about you
Families who give to you see your mission, registration number, website, causes and where you work. Your contact details are for Entruvant only.
`,
        },
        {
          slug: 'due-diligence',
          title: 'Due diligence',
          summary: 'The documents we review, and sending them.',
          shots: [
            { id: 'dd', as: 'charity', at: '/charity/documents', alt: 'Due diligence: the documents our Giving team reviews, each with its status, and a form to send one.', caption: 'Five documents, each with its status.' },
          ],
          body: `
Before recommending you to families, our Giving team reviews five documents. [Due diligence](/charity/documents) shows what we need and where each stands.

![dd]

## Sending a document
1. Choose **which document** it is.
2. Attach a file (a PDF, up to two megabytes) or give a link.
3. Give the date it counts until, if it expires.
4. Add a note if it helps, then **Send to Entruvant**.

Files are private to you and our Giving team. If we have a question about a document, we tell you here and in Messages.
`,
        },
        {
          slug: 'updates',
          title: 'Updates, reports and visits',
          summary: 'Telling families what their giving achieved, and welcoming them in person.',
          shots: [
            { id: 'reports', as: 'charity', at: '/charity/reports', alt: 'Impact reports: reports asked for by Entruvant, and a form to write one with outcomes.', caption: 'Reports are written in outcomes, never money.' },
          ],
          body: `
## Updates to donors
[Updates](/charity/updates) tells the families who give to you what their giving made possible. Every family that gives to you sees your updates, whether or not they chose to be named to you. Keep them free of anyone's personal details.

## Impact reports
[Reports](/charity/reports) holds reports we have asked for, and news of your own.

![reports]

- Describe **what happened**, and add up to eight **outcomes** (beds, meals, people helped), never amounts of money.
- Give the period, and a link to more if you have one.
- **Send to our Giving team**, or **Send to donor families**.

## Giving in person
[In person](/charity/visits) lists families who would like to visit, give in person or serve alongside you. Each request says what they would like to do, who is coming, and up to three dates that suit them.

- **Confirm this time**, change the details, or say **We cannot host this**.
- Say what they should do on arrival.
- The family has agreed that you know their name and who is coming. Please keep the visit private, and take no photographs unless the request says the family is happy to be photographed.

## Volunteer rota
[Volunteer rota](/charity/rota) is where you post times you could use help. Families sign up; you see their names so you can expect them.
`,
        },
        {
          slug: 'security',
          title: 'Signing in and security',
          summary: 'Passwords, two-step, passkeys and emails.',
          body: `
Sign in with your email address and password. On [Security](/security) you can switch on two-step verification with an authenticator app or a passkey, change your password, and download your information.

Our emails only ever say how many things are waiting, never what they are. Entruvant will never ask for your password or a code, and never changes bank or payment details by email or message.
`,
        },
      ],
    },
  ],
};

const team: DocSpace = {
  id: 'team',
  title: 'For the team',
  tagline: 'How the team uses the portal, screen by screen.',
  sections: [
    {
      title: 'Your day',
      pages: [
        {
          slug: 'this-week',
          title: 'This week, your desk and the inbox',
          summary: 'Where to start each day, and how the console is laid out.',
          screens: ['/advisor/inbox', 'src/ui/Sidebar.tsx'],
          shots: [
            { id: 'desk', as: 'advisor', at: '/advisor', alt: 'This week for a Delivery adviser: four figures for the role and a ranked Do next list.', caption: 'Your desk: four figures for your role, and what to do next.' },
            { id: 'firm', as: 'ops', at: '/advisor', alt: 'This week for Operations, on The firm: families, capacity used, billable share, hours to invoice, what is waiting, and the team this month.', caption: 'Operations opens on The firm: people, time and families.' },
            { id: 'inbox', as: 'advisor', at: '/advisor/inbox', alt: 'The inbox: conversations from families on the left, the open thread on the right, with Waiting marked.', caption: 'The inbox. “Waiting” means the family had the last word.' },
          ],
          body: `
[This week](/advisor) is your desk: what needs you today, and how the firm stands this week. Counts only: nothing anyone wrote, and no amounts.

![desk]

## Your desk
Under **Your day and this week**, each role (Delivery, Sales, Giving, Operations) has its own desk: four figures that matter for the role, and a ranked **Do next** list. Work from the top. A tab for each role lets you see a colleague's desk too, which helps when covering for them. Below come this week's connections with families, and whether each is prepared.

## The firm
**The firm** tab shows how the firm stands: families, capacity used this month, the billable share against its target, hours to invoice, timesheets and time off waiting, and families past their usual time in a stage. Below are the team this month, person by person, and the last eight weeks: where families are by stage, lessons completed, members answering Discovery, connections held, stage moves and partner introductions. Weeks start on Monday. Operations opens on this tab; everyone else opens on **Your day and this week**.

![firm]

## The inbox
[Inbox](/advisor/inbox) gathers the conversations of the families you advise, family threads and private ones.

![inbox]

**Waiting** means the family had the last word. It clears when someone at Entruvant replies. Reply within a working day; families are told that is what to expect.

## Finding your way
Every page sits in the sidebar on the left, in five groups: Your day, Families, Network, The firm and Finance. The page you are on is marked in gold. Fold a group away by its heading; the sidebar remembers. To make more room, narrow the sidebar to icons with the button beside the logo, or press **[**; hover an icon to see its name.

**Search** and **New task** sit at the top of the sidebar. The bell and your account sit at the foot: your account holds your profile, Notifications, the Docs, What's new, the roadmap, Security and Sign out.

On a phone or a tablet, the menu button (or **More** on a phone) opens the same sidebar as a panel. Escape or choosing a page closes it.

Each page has its title on the left and its main action on the right, such as **New quote** or **New family**. Pages inside a list, such as one family or one partner, show the way back at the top: **Families / the family's name**.

## Moving fast
- **⌘K** (Ctrl+K on Windows) opens the command menu from anywhere: jump to a family or a page, or create something.
- **g** then a letter jumps between pages; **c** creates a task on lists.
- **New task**, at the top of the sidebar, creates a task.

> The bell shows what is waiting for you. Emails only say how many things are waiting, never what, so nothing private sits in an inbox.

## Notifications
Each notification in the bell can be marked read or unread, or cleared once it is dealt with. [Notifications](/notifications) shows them all, grouped by Today, Last 7 days and Earlier: filter by what they are about, mark them all read, clear them, or bring back something you cleared. Read notifications are removed after 90 days.
`,
        },
        {
          slug: 'channels',
          title: 'Channels',
          summary: 'Topic boards for the team: news, questions and who is doing what.',
          screens: ['/advisor/channels'],
          body: `
[Channels](/advisor/channels) are boards for the Entruvant team. Families, partners and charities never see them, and the portal itself refuses them.

## The channels
- **Announcements** is for news from Operations. Everyone reads it; only Operations posts.
- **General**, **Sales**, **Delivery** and **Giving** are open to the whole team.

Operations can add a channel, change what it is for, keep it to Operations-only posts, or archive it. An archived channel can still be read, but takes no new posts.

## Posting
Write in the box at the top of a channel; a title is optional. Press **Post**, or ⌘ + Enter. Reply under any post. You can edit or delete your own posts; Operations can remove any post and pin the one that matters most to the top.

The smiley button beside **Post** adds an emoji to what you are writing.

## Reactions and who has seen it
Press the smiley under a post or reply to react with one of eight emoji. Your reactions are highlighted; press one again to take it back. Hover over a reaction to see who left it. Reactions do not notify anyone.

Under each post, **Seen by** lists the colleagues who have opened the channel since it was posted. It is worked out from when each person last opened the channel, so it says they opened it, not that they read every word.

## Unread and mute
A number beside a channel, and beside **Channels** in the sidebar, counts posts you have not read. Opening the channel clears it.

A new post notifies the rest of the team; a reply notifies the person who posted and everyone who replied before. Notifications name the channel only, never who wrote or what. **Mute** a channel to stop its notifications; you can still read it any time.

> Write in channels as you would in a team email: keep anything about a family to what the whole team may know.
`,
        },
        {
          slug: 'tasks',
          title: 'Tasks and New task',
          summary: 'Giving tasks to families and to each other, and who sees them.',
          screens: ['/advisor/tasks', 'src/ui/NewTask.tsx'],
          shots: [
            { id: 'tasks', as: 'advisor', at: '/advisor/tasks', alt: 'Tasks across all families and the team: overdue, this week, and open.', caption: 'Every task you can see, overdue first.' },
          ],
          body: `
[Tasks](/advisor/tasks) shows every task you can see across your families and the team: overdue first, then this week, then the rest.

![tasks]

## Creating a task
Press **c**, or the **+** button, for **New task**:

1. Write the title, and notes if they help.
2. Choose the family, or **No family (team task)**.
3. Choose who it is for: a member, the whole family, or a colleague.
4. Set a due date and priority, and a checklist if it has steps.
5. Check **Who can see it**: the family and the team, or the team only.

## Who sees a task
- A task for a family appears on their Tasks page, but only once they reach its stage. Until then the form says **hidden until they reach it**.
- **Team only** tasks are never shown to the family.
- Advisers can add tasks for their own families; Operations can add them for any family.

## Telling them by email
Tick **Tell them by email** only when it matters. Unticked tasks reach the person through the bell alone. The email says only that a task is waiting.
`,
        },
        {
          slug: 'forms',
          title: 'Sending a form',
          summary: 'Writing a form once, sending it, and reading the answers.',
          shots: [
            { id: 'forms', as: 'ops', at: '/advisor/forms', alt: 'Forms for the team: forms written so far, with who they were sent to and how many have answered.', caption: 'Forms: write once, send to any family.' },
          ],
          body: `
On [Forms](/advisor/forms), write a form once and send it to a whole family or chosen members.

![forms]

## Your forms
Forms you have written show as cards, newest first; switch to a list with the buttons beside the search. Search by title. Each card says how many questions it has and how often it was sent. **Duplicate** makes a copy to change; **Archive** puts a form away without losing what was sent (find it under **Archived**). **Sent** lists every form sent, with a count of answers still to come.

## Writing a form
- **Start from a template**: four starting points with questions already written, to change before you save. Or **Blank form**.
- **Build**: a title, an optional introduction, and questions of seven types, from short text to choices (options one per line). Mark questions required and add a help line.
- **Preview** shows the form as the family sees it.

## Sending it
Choose the family and **who should answer**, an optional due date and a note. Tick **Tell them by email** to send one email each, saying only that a form is waiting.

## Reading the answers
You are told when each person sends their answers. **Read the answers** by person or by question. Answers are private to each person and their advisor, and opening them is recorded in the family's access log. **Close** a form to stop answers; **Reopen for answers** to let people change them.
`,
        },
      ],
    },
    {
      title: 'Families',
      pages: [
        {
          slug: 'families',
          title: 'Working with a family',
          summary: 'The family page, its tabs, stages, invitations and deletion requests.',
          screens: ['/advisor/families/:id'],
          shots: [
            { id: 'families', as: 'advisor', at: '/advisor/families', alt: 'Families: a compact list with stage, open tasks and last message, and a side panel for the chosen family.', caption: 'Families, with the chosen family in the side panel.' },
          ],
          body: `
[Families](/advisor/families) lists the families you advise, with stage, open tasks and the last message. Choose one for the side panel, or open its page.

![families]

## The family page
Each family's page has tabs for its journey and stage, tasks, messages, documents, Discovery (Snapshot answers and the ten areas, today, in a year and over time), giving, hours, usage and the access log.

## What you can see
You see the families you advise; a family you do not advise opens to a short note saying so. Answers a member has kept to themselves are not shown, and documents written for one person open only for that person and their advisers. **Opening the answers tab is recorded and shown to the family.**

## Moving a family on
Move the stage after you have spoken with the family. Moving creates the stage's standard tasks, opens its Academy course, and updates the firm's records.

## Inviting a member
**Invite a family member** creates an invitation for a named person. Until they accept, the page shows them as invited.

## Usage
The usage tab shows when each person opens the portal and which sections they use. Only the section and the time are kept, never what they typed or read, for twelve months. The person can see their own.

## Deletion requests
A request appears on the family's page. Confirm with the person first, carry out the deletion, then **Mark done**. The law gives one month; the admin console counts the days.
`,
        },
        {
          slug: 'documents',
          title: 'Publishing a document',
          summary: 'Folders, versions, and who a document is for.',
          screens: ['/advisor/families/:id'],
          body: `
Documents are published from the family's page.

## Who a document is for
Every document is either for the **whole family** or for **one member**. Check this before publishing: a personal report, such as a Discovery report, must be set to its person. The portal enforces it, so a document for one member never reaches the rest of the family.

## Publishing
- Choose the folder; the newest document sits on top.
- Publishing tells the people it is for through the bell.
- A new version keeps the earlier ones.
- Families can rate a published document; ratings reach the advisers and Operations.

## Printing
Giving strategies and documents can be printed, or saved as PDF, on our letterhead. Nothing is kept on a server when you do.
`,
        },
        {
          slug: 'giving',
          title: 'Giving work',
          summary: 'Drafts, sharing, making final, and due diligence.',
          shots: [
            { id: 'giving', as: 'giving', at: '/advisor/giving', alt: 'The Giving console: every family whose giving you work on, with their strategy and due diligence.', caption: 'The Giving console.' },
          ],
          body: `
[Giving](/advisor/giving) lists every family whose giving you work on, as their advisor or their Giving advisor.

![giving]

## Writing a strategy
Start the first draft after the family's Giving Discovery. A draft holds:

- the **purpose**, in the family's words;
- **principles**, one per line as "Title: what it means";
- **focus areas**, each with why, what success looks like, and its **share of giving** as a percentage;
- **champions**, one per line.

Only Entruvant can see a draft. Comments are not used on drafts, so nothing you write is shown by accident.

## Sharing and agreeing
**Share with the family** when the shares add to 100%. Members review it and say whether they are happy or would like changes, with comments and suggested splits. Only a draft can be edited: to change a shared strategy, start a new version. **Make final** when the family agrees.

> The portal holds percentages only. Never write amounts into a strategy, comment or note.

## Due diligence
Families ask from their Giving page. Each request moves through stages to findings and your view. The family sees findings as soon as you save, so write them for the family.

## The Giving advisor
The Giving advisor sees a family's strategy, due diligence and members' names. Nothing else: not their answers, documents or tasks.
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
          summary: 'Logging hours, the timer, submitting the week, and time off.',
          shots: [
            { id: 'time', as: 'advisor', at: '/advisor/time', alt: 'Your time: a week of days with hours against families and firm work, the timer, and what the portal saw you do.', caption: 'Your time, a week at a glance.' },
          ],
          body: `
[Your time](/advisor/time) is where you log hours: against a family's plan, or firm work.

![time]

## Logging time
- Click an empty hour in the day to log time from then, or **Add time** for the day.
- Choose **work in the plan** for the family, **other** work for them, or **firm work**; mark it billable or not; add a note.
- Start the **timer**, and **Stop and save** when done.
- **Your day** shows what the portal saw you do (tasks finished, messages sent) to help you remember and write notes. Nothing is logged until you add it.

## Submitting the week
**Submit week** sends it to the Ops lead. Returned weeks show why. Time before the lock date cannot be changed.

## Sales time
Sales time names the prospect or introduction and the step (research, outreach, meeting, proposal, follow-up, admin), so the firm can see what it takes for a family to join.

## Time off
**Ask for time off**: first and last day, and half days. The Ops lead decides; **Who else is away** shows the team's next six months.
`,
        },
        {
          slug: 'expenses',
          title: 'Claiming expenses',
          summary: 'Claims, receipts, submitting, approval and payment.',
          shots: [
            { id: 'mine', as: 'sales', at: '/advisor/expenses', alt: 'Expenses: your claims with date, what for, amount and status.', caption: 'Your claims, with where each one stands.' },
            { id: 'new', as: 'sales', at: '/advisor/expenses', click: ['text=New claim'], alt: 'The new claim form: date spent, category, amount, what it was for, where, and a receipt.', caption: 'A new claim. For mileage the amount is worked out from the miles.' },
          ],
          body: `
On [Expenses](/advisor/expenses), staff claim back what they paid on the firm's behalf. Expenses are for the team only: families never see them.

![mine]

## Making a claim
1. **New claim**: the date spent, category, amount and currency, what it was for and where.
2. Add a photo or PDF of the receipt. Photos are shrunk before they are sent. No receipt? Tick **No receipt** and say why.
3. **Submit to Operations**, or **Save, submit later**. Tick several drafts to submit them together.

![new]

For **mileage**, give the miles driven and from and to; the amount is worked out at the IRS standard rate for a car.

## What happens next
- Operations **approves** a claim, or **sends it back** with a reason. A returned claim can be changed and submitted again.
- Approved claims wait under **To pay** until they are marked **paid**, with a payment reference. The money moves through the bank, not the portal.
- You are told at each step.

## Nobody decides their own claim
Operations reviews everyone else's claims. An Ops lead's own claims go to the **expenses deputy**, named in the admin console, who sees those claims only.

## Who sees amounts
A claim and its receipt are seen by you and Operations only. Drafts stay private to you until you submit them.
`,
        },
        {
          slug: 'quotes',
          title: 'Quotes and proposals',
          summary: 'For Sales and Operations: building a quote, discounts, sending it and what acceptance sets up.',
          body: `
[Quotes](/advisor/quotes) is where Sales and Operations build what we propose to a family. Nobody else on the team sees it.

## Building a quote
1. **New quote**: choose the family, or name a prospect who is not in the portal yet, and give it a title and an introduction.
2. Add lines from the **rate card**, or a line of your own. Each line is a stage, the work, the hours, and how it is charged: by the hour, a fixed fee, or included at no charge.
3. Set a discount on a line or on the whole quote, a date it is open until, and the terms.

**Duplicate** makes a new version to compare against the old one. A quote can be deleted only while it is a draft.

## Discounts
Sales can give a discount up to the limit Operations sets. Above it, Operations must **agree the discount** before the quote can be sent.

## Sending it
Tick the family members who should receive it. Only they can read and accept it. They are told a proposal is waiting; the email never shows the price. Sending a new quote withdraws any earlier one still waiting for that family.

## When the family answers
- **Accepted**: the plan's lines and the time set aside are created from the quote, each line keeps its rate, and a budget is set for each stage. Operations, the sender and the person who made it are told.
- **Declined**: you see the reason, if one was given.
`,
        },
        {
          slug: 'finance',
          title: 'Finance',
          summary: 'For Operations: profit, forecast, budgets, cost rates, the rate card, invoices and policies.',
          body: `
[Finance](/advisor/finance) is for Operations only. It works from the hours the team logs and the rates agreed with each family.

## Overview and by family
What the firm has earned, what the time cost, overheads, profit and margin, by month and by family, for the period you choose. Revenue is counted as the work is done: hourly work at its rate, fixed fees in step with the hours they cover. Overheads are shared by hours worked. Open a family to see each stage.

A warning shows when someone has no cost rate, or when billable time has no rate of its own and is counted at the default rate.

## Forecast
What is agreed but not yet earned, spread over the months ahead where time is booked, otherwise evenly. Proposals still waiting for an answer are listed apart and not counted.

## Budgets
Each accepted proposal sets a budget for each stage. Operations is told once when a budget passes its warning level. A **capped** budget stops more billable time being logged against that stage; only Operations can log past it. **Plan rates** sets how each line of a family's plan is charged.

## Costs and the rate card
What an hour of each person's time costs the firm, from a date, with overtime if different, and the overheads for each month. The **rate card** lists the services and prices a quote starts from; changing it never changes a quote already made.

## Invoices
Under [Hours](/advisor/hours), on Invoices, a draft now shows its amount: time at each line's rate, fixed fees as instalments, other charges, and sales tax if the firm charges it. Issue it with the number from the accounts system, mark it paid with a payment reference, and download issued invoices as a file for the accounts system.

## Policies
The currency, default rate, overheads, sales tax, payment days, the discount Sales may give, the budget warning level, whether only approved timesheet weeks can be invoiced, and when an expense claim needs a receipt or its approval needs a note. Nobody approves their own time or expenses, whatever these say.
`,
        },
        {
          slug: 'admin',
          title: 'The admin console',
          summary: 'For Operations: what needs attention, people and roles, and the access log.',
          shots: [
            { id: 'attention', as: 'ops', at: '/advisor/admin', alt: 'The admin console opening on Needs attention: figures across the top and a ranked list below, most urgent first.', caption: 'Needs attention: names and counts only.' },
            { id: 'people', as: 'ops', at: '/advisor/admin', click: ['role=tab[name=/People/]'], alt: 'People: every account with kind, team role, two-step, last sign-in, and the expenses deputy box.', caption: 'People: roles, the deputy and two-step, with filters.' },
          ],
          body: `
[Admin](/advisor/admin) is for the Ops lead. Every change made here is recorded.

## Needs attention
The console opens on what needs you, most urgent first. Names and counts only: what families wrote, and every amount, stay where they are.

![attention]

- Staff **without two-step**, who see nothing until they set it up.
- **Deletion requests**, with the days each has waited against the one-month limit.
- Ops claims **nobody can approve**, when no deputy is named.
- Only **one Ops lead**.
- **Invitations** not taken up after two weeks.
- Families **nobody has signed in to**, expenses and feedback waiting, and family members quiet for a long while (worth a word from their advisor).

## People
Every account, with filters by kind, status and two-step, and a download.

![people]

- **Team role**: Delivery, Sales, Giving or Operations. Nobody can remove their own Ops role, and there is always at least one Ops lead.
- **Expenses deputy**: tick to name one. Not yourself; the account must be active.
- **Switch off** an account to stop it signing in.

## Families, partners and charities
Create a family, rename it, and set its advisor and stage. Only test families can be deleted here; a real family leaves through a deletion request.

## The access log
Every sign-in, view and change, for any dates (the last thirty days to begin with), by kind, person or family, with search and a download.

## The community
Open or close the community to families. Before opening it, agree a moderation policy and name who checks the queue each day.
`,
        },
        {
          slug: 'security',
          title: 'Security for the team',
          summary: 'Two-step, devices, and what never to do.',
          screens: ['/security'],
          body: `
- **Two-step is required** for every member of the team. Without it you see nothing.
- Prefer a **passkey**; keep the authenticator app as a fallback.
- Never paste a password, key or code into a message, task, comment or document.
- Never put a family's private details in an email: the portal tells them something is waiting.
- Opening a family's answers, documents or usage is recorded, and families can see it.
- If a device is lost, tell Operations at once, so its sessions can be ended.
`,
        },
      ],
    },
  ],
};

export const SPACES: DocSpace[] = [family, partner, charity, team];
