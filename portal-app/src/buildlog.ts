// The build log: a detailed record of every piece of work on the portal, for the Ops lead.
// Shown in the admin console only. Families and partners see the shorter What's new (changelog.ts).
// Taken from the commit history and PLAN.md. Add an entry whenever something is built.
// Never put secrets, keys, real family names or open security weaknesses here: this file ships in the app.

export type BuildStatus = 'live' | 'built' | 'blocked' | 'parked';

export interface BuildEntry {
  /** YYYY-MM-DD and HH:MM (London) of the commit that finished it. */
  date: string;
  time: string;
  /** PLAN.md reference, e.g. B1 or A4. */
  ref?: string;
  area: 'Foundations' | 'Security' | 'Families' | 'Team console' | 'Giving' | 'Partners' | 'Charities' | 'Discovery' | 'Academy' | 'Calendar' | 'Hours' | 'HubSpot' | 'Email' | 'Design' | 'Quality' | 'Process' | 'Finance';
  title: string;
  /** What it does, one line each. */
  detail: string[];
  /** How we know it works: database checks, live checks, migrations. */
  proof?: string;
  status: BuildStatus;
  commits: string[];
}

export const BUILD_TOTALS = {
  since: '2026-12-08',
  commits: 172,
  migrations: 58,
  serverFunctions: 13,
  databaseChecks: 1013,
  liveChecks: 22,
  appChecks: 143,
  linesOfCode: 17000,
  screens: 68,
};

export const BUILD_LOG: BuildEntry[] = [
  // ——— 10 December ———
  {
    date: '2026-12-10', time: '23:59', ref: 'G1', area: 'Finance', status: 'built',
    title: 'Finance: quotes, proposals, budgets, profit, forecast and invoice amounts',
    detail: [
      'Sales and Operations build quotes from a rate card and send them to chosen family members, who read and accept or decline them in the portal. Accepting sets up the plan, each line\u2019s rate and a budget for each stage. Discounts above the Sales limit need Operations to agree.',
      'Operations sees profit and margin by month, family and stage, a six-month forecast, budgets with warnings and caps, cost rates and overheads, and the policies for discounts, invoicing and expense claims. Invoices carry amounts, due dates and a paid mark, with a file for the accounts system.',
      'Sales never sees costs, budgets, profit or invoices; families see only proposals sent to them, never the deal, the send list or the discount limit; no other team member sees any amount.',
    ],
    proof: '36 new database checks (1013 in all); 16 new app checks (143 in all); checked in the browser as the Ops lead, Sales and two family members, through accept, invoice, paid and export',
    commits: ['c275a9c'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B34', area: 'Families', status: 'built',
    title: 'Docs in depth, with screenshots, that stay current',
    detail: [
      'Renamed from Guides. Every page rewritten from the wording on screen, with 36 screenshots from demo data placed in the text and a script to retake them. Each page says where it sits in the menu and lists the recent changes that touched it.',
      'A release stops when a screen a page describes has changed and nobody has re-read the page. Release titles now name plainly what changed, and families never see a title that names team work.',
    ],
    proof: '6 new app checks (127 in all); every screenshot checked to exist and be placed; checked in the browser as a family member',
    commits: ['3972907', '99a8eb5', 'cc8e58c'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B34', area: 'Families', status: 'built',
    title: 'Guides inside the portal, for each kind of account',
    detail: [
      'A guide for families, partners, charities and the team at /docs, from the menu: sections of short pages, search across every word, contents for each page, and previous and next. On a phone the contents fold away.',
      'Each person sees only their own guide; the team reads all four, to see what the people they serve are told. The text is safe to read in public, as it ships inside the app: a check refuses names, suppliers, dates, amounts and outside links, and every link must open a page its readers can reach.',
    ],
    proof: '15 new app checks (121 in all); checked in the browser as a family member, the Ops lead and on a phone',
    commits: ['f41a938'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B8', area: 'Team console', status: 'built',
    title: 'Admin console: needs attention, team roles and an expenses deputy',
    detail: [
      'The console opens on what needs the Ops lead: staff without two-step, open deletion requests and how many days they have waited against the one-month limit, invitations not taken up after two weeks, families nobody has signed in to, and expenses and feedback waiting. Names and counts only.',
      'Team roles are set from People; nobody takes away their own Ops role and there is always one Ops lead. An expenses deputy reviews and pays the Ops lead\u2019s own claims and sees no others. Two-step and last invitation per account, filters and a download. The access log for any dates, by person and family, with a download.',
    ],
    proof: '17 new database checks (977 in all) and 2 app checks; checked in the browser on desktop and phone',
    commits: ['5be353e'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'G5', area: 'Finance', status: 'built',
    title: 'Expenses',
    detail: [
      'Any member of staff claims what they spent for the firm: date, category, amount and currency, what it was for, where, and a family if it was for one. A photo or PDF of the receipt (photos made smaller in the browser before upload), or a reason there is none. Mileage is worked out at 45p a mile. Save to submit later, or submit one or several at once.',
      'Operations approves or sends back with a reason, then marks approved claims paid with a reference, and can download every claim as a spreadsheet. The person is told at each step, never with the amount. Amounts and receipts are seen by the person and Operations only; nobody decides their own claim, and a submitted claim\u2019s receipt cannot be removed.',
    ],
    proof: '29 new database checks (960 in all) and 2 app checks; the whole flow checked in the browser on desktop and phone',
    commits: ['cb7be71'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B32', area: 'Hours', status: 'built',
    title: 'Sales time by prospect, and time to convert',
    detail: [
      'Time for sales names the prospect it was for (a HubSpot deal, by its id and name only, or an introduction) and the step: research, outreach, meetings, proposal, follow-up or admin. The timer and the day view both ask; the weekly timesheet and bookings stay by family or kind of work.',
      'Time to convert: how many families joined, the median hours and weeks it took (first to last sales time), the hours on open prospects, and where the time goes before someone joins. On the Sales desk for your own time, and as a tab in Hours for Operations, who see everyone\u2019s.',
    ],
    proof: '14 new database checks (928 in all); checked in the browser with demo data',
    commits: ['53ee992'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B32', area: 'HubSpot', status: 'built',
    title: 'HubSpot reminders on the Sales desk',
    detail: [
      'A new server function reads the caller\u2019s own HubSpot tasks (subject, due date, priority, contact names), meetings for the next two weeks, and contacts\u2019 key dates from the fields Operations names (day and month only). Read live, never stored, never the body of a task or a note.',
      'Overdue tasks and this week\u2019s tasks and key dates join Do next; the rest wait in Coming up, each linking to the record in HubSpot.',
    ],
    proof: 'Checked in the browser with demo data; the live read waits for the HubSpot key to be given task access',
    commits: ['53ee992'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B5', area: 'Families', status: 'built',
    title: 'Ten areas over time',
    detail: [
      'Every rating saved keeps a dated check-in, written only by the server. The page shows the first check-in, the latest, which areas moved, whether the hopes from a year ago were reached, and a chart for each area. Sliders save as they move.',
      'Seen by the person and their family\u2019s advisers, never the rest of the family; in Download my information. Also: the Ops hours tabs, a desk for each role, buttons lined up with their fields, and no sideways scrolling on phones.',
    ],
    proof: '14 new database checks; checked in the browser on desktop and phone',
    commits: ['3ba47fd', 'fafbf1b', '2d13c0b'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B31', area: 'Families', status: 'built',
    title: 'Ratings and feedback',
    detail: [
      'Families rate what we deliver: a course, a published document and each stage of the journey once it is finished, from one to five stars with an optional comment. Anyone can rate the portal itself. Rating again replaces the earlier rating.',
      'Ratings are read only by the family\u2019s advisers and Operations, never by the rest of the family. Operations is told there is feedback to read, never what it says. The team\u2019s Feedback page shows the average, the spread, ratings by kind and the lowest rated, with an inbox to mark each in hand or closed and keep a team-only note.',
    ],
    proof: '21 new database checks (901 in all); checked in the browser with demo data',
    commits: ['3443c44'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B22', area: 'Families', status: 'built',
    title: 'A profile for everyone',
    detail: [
      'Every person in the portal (family, team, partner, charity) now has a profile: a photograph, title, pronouns, a line in their own words, where they are and their local time, working hours, a phone number and a status that clears itself on a chosen day.',
      'Photographs are shrunk to a square in the browser, which also removes their hidden details, and kept in a private store, fetched through short-lived links. Phone and place are shown only to those close to the person; other families see a public profile without them. Faces now appear on the menu button, Team, Families, Tasks and Inbox.',
    ],
    proof: '26 new database checks (849 in all); applied on TEST; checked on desktop and phone with demo data',
    commits: ['44d2b75'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B23', area: 'Families', status: 'built',
    title: 'Forms and questionnaires',
    detail: [
      'Staff write a form once, with seven kinds of question (short and long answers, one or several choices, a 1 to 10 scale, yes or no, a date), mark what is required, preview it as the family will see it, and send it to a whole family or chosen members with a due date, a note and an optional email that says only that a form is waiting.',
      'Each person answers on their own; answers save as they write and lock once sent. Staff see who has answered and read answers by person or by question, and only answers that have been sent; reading them is logged. Families find waiting forms on Home and under Forms, and their answers are part of their data export.',
    ],
    proof: '25 new database checks (823 in all); applied on TEST; checked on desktop and phone with demo data',
    commits: ['4311aa7'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B2', area: 'Giving', status: 'built',
    title: 'Family Giving, reimagined',
    detail: [
      'The page now opens on what the family’s giving is for, in their words, on a photograph with the split and their Giving advisor beside it. Before a purpose is agreed it shows the member’s own answer to the first giving question, or asks it.',
      'Then the six-step Giving path from Lawrence’s critical path, placed by the family’s stage and the strategy’s status; a call to review when a draft is waiting; the charities they give to with each gift followed from pledge to thanks, the charities’ news and chances to serve; and due diligence as one button instead of a long form. No amounts anywhere.',
    ],
    proof: 'Checked on desktop and phone with demo data, for a family with a shared draft and one at the start',
    commits: ['b88cb34'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'D5', area: 'Families', status: 'built',
    title: 'Trusted partners: everything a family might need',
    detail: [
      'Thirty areas in seven groups, thought through for families of significant wealth and their businesses: wealth and structure, family and the next generation, giving and faith, health and wellbeing, security and privacy, homes and assets. Each has a line on what families ask for.',
      'Families filter by group and can see the whole list, with a route to their advisor where no firm is listed yet.',
    ],
    proof: '2 new database checks (798 in all); applied on TEST',
    commits: ['63155a5'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B13', area: 'Team console', status: 'built',
    title: 'A task is emailed only when you ask',
    detail: [
      'The New task form has a “Tell them by email” box. Ticked, the person (or each member, for a whole-family task) gets one email at the next ten-minute run saying a task is waiting, never what it is or who set it. Unticked, the task is never emailed and simply appears in their bell.',
      'Only the team can ask for the email, and anyone who has switched emails off is never sent one.',
    ],
    proof: '7 new database checks (796 in all); applied and the email function deployed on TEST',
    commits: ['02b0c4b'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B2.6', area: 'Giving', status: 'built',
    title: 'The Giving Strategy and written documents as PDFs',
    detail: [
      'A letter-headed A4 sheet for the Giving Strategy (purpose, principles, the split, each focus area) and for every document written in the portal, marked confidential to the family. The browser saves the PDF, so no copy is made or kept on a server, and opening one is logged like any other view.',
    ],
    proof: 'Checked in the browser and as an A4 PDF with demo data',
    commits: ['ab93f30'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'C1', area: 'Families', status: 'built',
    title: 'The assistant answers from the portal first',
    detail: [
      'Everyday questions are recognised and answered in the browser from what the person can already see, through the same calls and database rules as the pages: no AI, no cost per question, nothing sent anywhere. Each answer says it came from the portal and links to the page it drew on.',
      'Only a question it does not recognise goes to the AI, and only where the AI is switched on; on live it stays off until the no-retention agreement, and the panel lists what it can answer instead.',
    ],
    proof: '3 new app checks (the starter questions and common ones recognised; others left for the AI); checked in the browser with demo data',
    commits: ['021c854'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B20', area: 'Families', status: 'built',
    title: 'My journey, and one home page for the team',
    detail: [
      'Families get a page of their own for the whole road: the seven stages with the website’s photograph and words, what each involves for them, what they have already done (tasks finished, Snapshot and Discovery questions answered, lessons completed) and what to expect next. Later stages are greyed and say they open when reached. Nothing new is stored.',
      'For the team, Today and This week are one page and it is where everyone lands: headline numbers, then today’s desk for your role with the other roles a tab away, then the week’s charts.',
    ],
    proof: 'Type check and app checks pass; checked on desktop and phone with demo data for a family member and Ops',
    commits: ['213de29'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'B2', area: 'Families', status: 'live',
    title: 'Discovery as an explorer',
    detail: [
      'Modelled on a feature accordion Akash chose: a photograph, the open area on a navy card over it (number, name, what it covers, the next unanswered question, progress and ratings, and a single way in), and the ten areas as tabs beneath. It opens on the first area not yet finished.',
      'Where the original advanced on a timer, each tab’s gold underline here is how much of that area is answered: the movement means something. On a phone the card sits under the picture and the tabs scroll. Seven photographs serve ten areas for now, so three repeat.',
    ],
    proof: 'Checked on desktop and phone with demo data; existing Discovery checks pass',
    commits: ['b56e12e'],
  },
  {
    date: '2026-12-10', time: '23:59', ref: 'Menu', area: 'Design', status: 'live',
    title: 'The menu as a panel over the page',
    detail: [
      'Modelled on a two-step mega menu Akash chose: the navy bar widens, then the groups drop in on tiles, each with a gold heading, a one-line description and pages in serif with hairlines between. The page stays in view behind a light scrim. What’s new and Sign out sit in the bar; roadmap, suggestions and security in the foot with our three words.',
      'For the team, counts beside This week, Tasks, Academy and Trusted partners, from the Monday numbers. Calmer on a phone: two tiles across, the whole menu on one screen. No motion for anyone who has asked their device for less.',
    ],
    proof: 'The menu checks still pass (every page once, no group over seven, Ops-only pages hidden); checked on desktop and phone for Ops, an advisor and a family member',
    commits: ['5b5ac34'],
  },
  {
    date: '2026-12-10', time: '23:58', ref: 'Menu', area: 'Design', status: 'live',
    title: 'The menu, regrouped',
    detail: [
      'Two lists (nine large sections and seventeen “account” links, several of them daily work) become named groups read left to right: for the team, your day, families, network and the firm; for families, your journey, your family’s work, keeping in touch and your advisor. Housekeeping is one quiet line at the foot. No group holds more than seven pages.',
      'The Roman numerals are gone. On a phone the groups sit two across, so the whole menu fits on one screen.',
    ],
    proof: '5 new app checks: every page appears in the menu exactly once for every portal, no group is crowded, Ops-only pages stay hidden from the rest of the team; checked on desktop and phone',
    commits: ['e788539'],
  },
  {
    date: '2026-12-10', time: '23:55', ref: 'F8', area: 'Team console', status: 'live',
    title: 'This week: the Monday numbers',
    detail: [
      'Migration 0045 starts a stage history: every move is recorded with when and who. Until now only the current stage was kept, so time in stage could not be known; existing families start from their last known move.',
      'One page for the team: families by stage with the typical days in each, families past a first-guess threshold, Academy connections and lessons, Discovery activity, overdue tasks, giving strategies and due diligence, partner introductions, trusted-partner requests, and hours for Ops only. Counts only; a family is named only to someone who can already open it.',
      'Drawn, not listed: an eight-week line of lessons, Discovery answers, connections held and stage moves (migration 0046); headline figures with last week beside them and a sparkline; families by stage as bars; time in stage against each stage’s threshold; connections and giving strategies as rings; introductions as a funnel; and for each family past its threshold, a bar with the overrun in red.',
    ],
    proof: '17 new database checks (789 in all); 1 new app check; checked on desktop and phone',
    commits: ['5cf79c1', '0c9cc4a'],
  },
  {
    date: '2026-12-10', time: '23:40', ref: 'D5', area: 'Families', status: 'live',
    title: 'Trusted partners: shown only when what we say is true',
    detail: [
      'The family page says the firms are ones we have met and checked, and under a firm with no relationship text it says we have no commercial relationship with it. Both could have been untrue: a firm saved with no check date, or with the relationship box simply left empty, was shown with those words all the same, and a check from years ago still read as checked.',
      'Migration 0044: the relationship is now a choice (none, or described); a firm needs a check date that is not in the future; a check falls due at twelve months and the firm is hidden from families after eighteen. Introductions can be asked for only from firms the family can see. A Monday reminder tells Ops how many firms need checking, not which.',
    ],
    proof: '11 new database checks (772 in all); 1 new app check',
    commits: ['bb1a9c9'],
  },
  {
    date: '2026-12-10', time: '23:00', ref: 'C1–C3', area: 'Families', status: 'built',
    title: 'The assistant: a prototype on the test portal',
    detail: [
      'A round button bottom right on every page, for families and the team. Claude answers from eight read-only tools (who you are, tasks, calendar, the Academy, documents, one document, messages, giving) that read the portal as the person asking, so the database decides what it sees.',
      'Defences: nothing it can call changes anything; what tools return is labelled as material written by people, never instructions; answers are plain text, so no link or image can carry anything out; at most six tool rounds; 40 questions a day each; the conversation lives in the open page only.',
      'Migration 0043: every question and answer logged for 90 days, closed to everyone signed in, staff included; Ops see daily counts only. Off unless the project has the switch and a key; the live build hides the button.',
    ],
    proof: '8 new database checks (761 in all); 7 checks of the loop and tools with a fake model and database (no paid calls); type-checked against the Anthropic SDK; deployed to TEST, where it answers that it is not switched on',
    commits: ['7aaf211'],
  },
  {
    date: '2026-12-10', time: '22:40', ref: 'A6', area: 'Team console', status: 'live',
    title: 'Team invitations by email',
    detail: [
      'New server function invite-staff: emails an invited team member a fresh one-time code from the Ops lead (replies come to them); older unused codes stop working. It never creates accounts.',
      'Started from inside the database with the shared secret, so no person handles the secret or sees the codes. Bob and Lawrence invited this way on 10 Dec.',
    ],
    proof: 'Deployed to live; both emails accepted by Resend',
    commits: ['5f36be3'],
  },
  {
    date: '2026-12-10', time: '21:30', ref: 'B3', area: 'Academy', status: 'live',
    title: 'Academy monthly connections and the year’s record',
    detail: [
      'Migration 0042: a standing monthly appointment for each participant, scheduled for the year by the family’s advisor, and runnable by any colleague (a facilitator, say). Agenda of up to eight lines; the participant’s preparation (moved, stalled, help wanted); a record afterwards: held or missed, progress, notes for the participant, next steps, development chosen, and team-only notes.',
      'Seen by the participant (never the team-only notes, nothing cancelled), the family’s advisor and whoever runs it. Not by the rest of the family, other staff, partners or charities. The table is closed; everything goes through functions.',
      'Notifications: year scheduled, moved, cancelled, prepared (to whoever runs it), notes ready, and a reminder to both the day before (daily at 07:47 UTC). Included in the participant’s data export.',
      'Family Academy opens with the next connection, its agenda and the preparation form, then the year’s record. Connections join the family calendar. Team: a family’s Academy tab per participant; the Academy page lists the next five weeks.',
    ],
    proof: '31 new database checks (753 in all); 3 new app checks (82); walked through in a browser as Margaret, on a phone, and as Bob',
    commits: ['045dc75'],
  },
  {
    date: '2026-12-10', time: '20:50', ref: 'Phone menu', area: 'Design', status: 'built',
    title: 'Phone bottom bar: four places and More, for every portal',
    detail: [
      'Reported from a phone: the charity bottom bar showed all eight pages, with labels wrapping and a placeholder icon on most. It now shows Overview, In person, Due diligence and Messages; the rest sit under More. Partners drop from five to four.',
      'New icons for In person, Due diligence and Joint plan.',
    ],
    proof: '1 new app check (79): every role has at most four places in the bar, each with its own icon; phone screenshots as Eastside Night Shelter and Harbour Forum',
    commits: ['215bbbc'],
  },
  {
    date: '2026-12-10', time: '01:00', ref: 'Changelog email', area: 'Email', status: 'built',
    title: 'A daily What’s new email to the team',
    detail: [
      'Migration 0040: release.sh records each release on live as it goes out. At 23:55 UTC a scheduled job asks the new changelog-email function to send everything not yet emailed, as one email, to the addresses on the list. No release that day, no email.',
      'The two tables are closed to everyone signed in to the portal. The email holds only changelog text, never a family or anything a person wrote.',
      'Migration 0041: the first live send failed because new tables give the server role no rights (since 0031). It now reads both tables and may set emailed_at, nothing more.',
    ],
    proof: '6 new database checks (722 in all); email previewed in a browser; first email sent to Heath on live (13 releases)',
    commits: ['c5aeb7b', '3213e14'],
  },
  {
    date: '2026-12-10', time: '00:15', ref: 'What’s new', area: 'Charities', status: 'built',
    title: 'What’s new for charities',
    detail: [
      'Charity users had an empty What’s new page: the changelog had no lines written for them. Charities are now an audience of their own, with lines for the portal opening, phase 1 and phase 2.',
      'The team sees every line, tagged Families, Partners, Charities or Team only.',
    ],
    proof: '1 new app check (78): every role has something to read and sees only its own lines',
    commits: ['299db43'],
  },
  // ——— 9 December ———
  {
    date: '2026-12-09', time: '23:59', ref: 'D2 phase 2', area: 'Charities', status: 'built',
    title: 'Charity portal phase 2: impact reports, report requests and giving in person',
    detail: [
      'Migration 0039: the Giving team asks a charity for an impact report with a due date. The charity writes reports with up to eight outcomes; amounts of money are refused by the database. Every family giving to the charity and the Giving team is told.',
      'Giving in person: a family asks to hand over a gift, visit or serve, choosing dates, who comes, and whether photographs are allowed (off by default). The family must agree to be named to the charity before the request can be made.',
      'The charity never sees a request until the Giving team sends it on, and then sees names and needs only, never the family record or the team note. The charity confirms a time, place and arrival instructions, or declines. Partners and Delivery staff see none of it.',
      'Confirmed visits appear in the family calendar. A daily job reminds charities of reports due in three days and families of visits the next day, once each.',
    ],
    proof: '41 new database checks (716 in all); 2 new app checks (77); browser run of the full flow as Margaret, Lawrence and Eastside Night Shelter',
    commits: ['01cd715'],
  },
  {
    date: '2026-12-09', time: '23:30', ref: 'D2 phase 1', area: 'Charities', status: 'built',
    title: 'Charity portal phase 1: profile, due diligence checklist, approval, messages, notifications',
    detail: [
      'Migration 0038: a profile per charity. Families giving to it see the mission, registration, website, causes and regions; the contact is for the charity and the team only. Anyone else is refused.',
      'Due diligence becomes a checklist of five required documents, each with an optional date it stops counting. A daily job reminds the charity and the Giving team thirty days before and on the day, once each.',
      'The Giving team (Giving and Operations) approves a charity or pauses the approval, and has one message thread per charity. Delivery and Sales staff, families and partners cannot read the thread.',
      'Charity users now receive bell notifications and the waiting-for-you email. A new gift is announced without the family.',
      'A null comparison in the first draft let a family read a profile of a charity it does not give to; a database check caught it before commit.',
    ],
    proof: '26 new database checks (675 in all); 3 new app checks (75); browser run as Eastside Night Shelter and Lawrence',
    commits: ['88dee2f'],
  },
  {
    date: '2026-12-09', time: '21:45', ref: 'D2 B9', area: 'Charities', status: 'built',
    title: 'Charity portal: gifts and thank-yous, updates to donors, volunteer rota, due diligence',
    detail: [
      'Migration 0037: gifts and pledges recorded by Giving staff, with no amount columns at all. The charity sees "A family giving through Entruvant" unless the family names itself, and never the family record.',
      'A charity may mark a gift received or thanked, nothing else; the family is told only that a charity has said thank you.',
      'Updates go to every member of a family that gives to the charity. The volunteer rota is open only to those families; places cannot be overbooked, and the charity sees the names of people who sign up.',
      'Due diligence documents go to a private storage folder per charity. Only the charity and the Giving team or Operations can open them, and the Giving team is told when something arrives.',
    ],
    proof: '44 new database checks (649 in all); 4 new app checks (72); browser run as Eastside Night Shelter, Margaret and Lawrence',
    commits: ['5b4766c'],
  },
  {
    date: '2026-12-09', time: '20:40', ref: 'D1 B1.7', area: 'Partners', status: 'built',
    title: 'Partner portal: opportunity, joint plan, impact, agreement outline, co-branded documents',
    detail: [
      'Migration 0036: per partner, the opportunity and Entruvant lead, an agreement outline (up to twelve plain-words parts; the signed agreement stays outside the portal), a joint plan and co-branded documents. Sales and Operations edit; the whole team reads; a partner reads only its own.',
      'Joint plan: either side adds items and ticks any; a partner changes or removes only what it added. The lead is told when the partner adds an item.',
      'Impact: introductions, families and families per stage, which partners could already see; member, lesson and course totals only once three or more families are in, so a total never describes one family. Staff see all totals.',
      'Documents are written in the portal and shown under both names, ready to print or save as PDF. Drafts are hidden from the partner.',
    ],
    proof: '32 new database checks (605 in all); 3 new app checks (68); browser run as the demo partner and Heath',
    commits: ['bd3edfb'],
  },
  {
    date: '2026-12-09', time: '19:50', ref: 'D4', area: 'Families', status: 'built',
    title: 'Insights: the entruvant.com articles in the portal',
    detail: [
      'scripts/import-insights.py turns the eight website articles into structured text (paragraphs, headings, quotes, the charts as plain figures, sources as links). The portal never runs the website’s HTML. Re-run it when an article changes.',
      'A featured article (chosen by Operations, otherwise the newest), "Recommended for you" from the family’s stage, the next stage and Giving if they walk that track, unread first, and a saved list.',
      'Migration 0035: each person’s read and saved marks, seen only by them. Staff see how many family members read and saved each article, never who.',
    ],
    proof: '13 new database checks (573 in all); 2 new app checks (65), one of which checks every imported article; browser run as Margaret',
    commits: ['7d62b8e'],
  },
  {
    date: '2026-12-09', time: '19:05', ref: 'D5', area: 'Families', status: 'built',
    title: 'Trusted partners: specialists and introductions',
    detail: [
      'Migration 0034: a directory of checked firms by area (technology and cyber security, legal, tax, philanthropy and others), with what each is often asked for and when Entruvant checked them. Operations edits it; a firm can be hidden from families.',
      'A member asks for an introduction. If Entruvant has a commercial relationship with the firm, the member must confirm they read it, and the database checks the wording they saw matches the current wording, then keeps it with the request.',
      'Nothing about the journey goes to the firm unless the member ticks that it may. The request is seen by the member, their advisor and Operations, not the rest of the family, so it does not go on the shared task board.',
      'Notifications say someone asked for an introduction, never which firm. Demonstration firm names are invented.',
    ],
    proof: '28 new database checks (560 in all); 3 new app checks (63); browser run as Margaret and Akash',
    commits: ['bf75f64'],
  },
  {
    date: '2026-12-09', time: '18:20', ref: 'B30', area: 'Families', status: 'live',
    title: 'Travel preferences, sent to Operations',
    detail: [
      'Migration 0033: one request per person per trip, with set choices for cabin, seat, transfer, room, food, allergy severity and access needs. The database rejects any other value or field, so passport and membership numbers cannot be stored.',
      'Seen by the person who sent it and by Operations only: not their advisor, not the rest of the family. Editable until booked.',
      'Every request notifies Operations. Marking one in hand or booked notifies the person, with a note.',
      'The Cornerstone travel task links straight to the form.',
    ],
    proof: '15 new database checks (532 in all); 3 new app checks (60); browser run as Margaret and Akash',
    commits: ['6a5b0d3'],
  },
  {
    date: '2026-12-09', time: '17:10', ref: 'B4 B21', area: 'Families', status: 'built',
    title: 'Document centre: folders, versions and an inline PDF viewer',
    detail: [
      'Migration 0032: every family starts with four folders (Your journey, Giving, Agreements and legal, Family records), one level of subfolders, filing by the advisor only, and a new Giving document type. Existing documents are filed by type.',
      'A member sees a folder only when it holds a document they may read. Folders are closed to direct reads; the app asks a function that applies that rule.',
      'Revising a published document keeps the version it replaces, with its file, readable by exactly the people who can read the document. The readers are told it was updated, never what changed. A published document cannot go back to draft or change who it is for.',
      'PDFs render inside the page with pdf.js (loaded only when a PDF opens, scripts inside PDFs switched off), every page, the same on iPhone and iPad as on a computer.',
      'Family and team share one layout: folders and search down the side, the list or the open document beside it.',
    ],
    proof: '21 new database checks (517 in all); 2 new app checks (57); 1 new real-database check on TEST (21 of 21 pass); browser run as Margaret, Bob and on a phone',
    commits: ['c7ded44'],
  },
  {
    date: '2026-12-09', time: '15:30', ref: 'A7', area: 'Security', status: 'live',
    title: 'A separate test database, and the drift it found',
    detail: [
      'Entruvant TEST: a second Supabase project built only from the migration files, with no people, no HubSpot sync and no email key. The live tests now run there by default; live needs --live.',
      'New scripts: apply migrations to either project (live only on purpose), deploy server functions without the CLI, and compare the two projects table by table, right by right.',
      'The first comparison found hardening on live that was never written down, and rights on both that should not exist. Migrations 0030 and 0031 record the first and remove the second. Applied to TEST, then to live on approval: 20 of 20 privacy checks on live afterwards, and the comparison finds no differences between the two.',
    ],
    proof: '2 new database checks (496 in all); 20 of 20 privacy checks on TEST; the comparison script',
    commits: ['c061c31'],
  },
  {
    date: '2026-12-09', time: '14:20', ref: 'B4 B27', area: 'Process', status: 'live',
    title: 'Release: “Share a document written for you”',
    detail: [
      'Migration 0029 applied to the live database; the new column, guard and log actions confirmed, and the sharing function closed to the public.',
      '20 live privacy checks passed before release. Released to portal.entruvant.com with the measured menu and the named tabs; Cloudflare build passed. No one was invited.',
    ],
    commits: ['d2f1916'],
  },
  {
    date: '2026-12-09', time: '14:15', ref: 'B4', area: 'Families', status: 'live',
    title: 'Share a document written for you with your family',
    detail: [
      'Migration 0029: a published document written for one person can be shared with the rest of their family by that person only, and taken back. The advisor cannot share it for them, and no edit can change the setting by the back door.',
      'The family is told it was shared, never what it says. Sharing and taking back are in the access log.',
      'Family Documents: a Share with my family button with a plain confirmation; others see who shared it. The advisor sees it marked as shared.',
    ],
    proof: '11 new database checks (494 in all); 1 new app check (55 in all); browser run as the owner and as another family member',
    commits: ['428212a'],
  },
  {
    date: '2026-12-09', time: '14:10', ref: 'B27', area: 'Design', status: 'live',
    title: 'Header that never cuts a link off',
    detail: [
      'The team menu measures the room it has and moves whatever does not fit under More, instead of guessing from the screen width. Checked at 1200 to 1920 wide and at 125% and 150% zoom: nothing overflows.',
      'Today’s tabs name who holds each role: Delivery · Bob, Sales & Relationships · Heath, Giving · Lawrence.',
    ],
    proof: 'Browser run at five widths and zoom levels',
    commits: ['428212a'],
  },
  {
    date: '2026-12-09', time: '12:24', ref: 'B8 D3', area: 'Process', status: 'live',
    title: 'Release: “The community and the admin console”',
    detail: [
      'Migrations 0017 (admin) and 0018 (community) applied to the live database after 0019 to 0028, the order tested beforehand. The five new tables are closed to direct reads; the community is closed to families.',
      '20 live privacy checks passed before release. Released to portal.entruvant.com; Cloudflare build passed.',
    ],
    commits: ['36a84ab'],
  },
  {
    date: '2026-12-09', time: '11:47', ref: 'B8 D3', area: 'Families', status: 'live',
    title: 'Community pages and the admin console in the app',
    detail: [
      'Community for families: conversations for all Entruvant families or for your own family only, six topics, posting without your name (the team still sees who), replies, report and take down. A post or reply for all families waits for the team; a report hides it again at once.',
      'Community for the team: the same conversations with each writer and family named, and a queue to publish or not publish, with an optional note to the writer.',
      'Families see Community in the menu only once it is opened from the admin console; until then the page says it opens soon.',
      'Admin console reachable for the Ops lead from the menu: families, people, partners and charities, access log, the Community switch and the build log.',
      'Checked that 0017 and 0018 can be applied after the migrations already live: every database check passes in that order.',
    ],
    proof: '2 new app checks (54 in all); all 483 database checks in live order; browser run of the family and team community and the admin console',
    commits: ['3b816d5'],
  },
  {
    date: '2026-12-09', time: '11:41', ref: 'B27 B28 B29', area: 'Process', status: 'live',
    title: 'Release: “A month calendar, badges and your profile”',
    detail: [
      'Migration 0028 (badges and profiles) applied to the live database; both new tables confirmed closed to families and the public, and the profile function closed to the public.',
      '20 live privacy checks passed before release. Released to portal.entruvant.com with the month calendar and the new tabs; Cloudflare build passed.',
    ],
    commits: ['5bf8fe9'],
  },
  {
    date: '2026-12-09', time: '10:50', ref: 'B27', area: 'Design', status: 'live',
    title: 'Tabs restyled as an underlined row',
    detail: [
      'Every tab bar in the portal (13 of them, including a family’s page, the admin console, sign-in, two-step setup and the calendars) is now a row of words with a navy line under the one you are on, in place of grey segmented blocks.',
      'Filters that narrow a list (the build log status) stay as separate buttons, so switching a view and filtering a list look different.',
      'On a phone the row scrolls sideways; each tab stays 44 pixels tall.',
    ],
    proof: 'Browser run: sign-in, family page, team calendar, phone',
    commits: ['9a185f8'],
  },
  {
    date: '2026-12-09', time: '10:49', ref: 'B28', area: 'Calendar', status: 'live',
    title: 'Month calendar',
    detail: [
      'The family and team calendars open on the whole month: Monday-first weeks, today marked in gold, previous and next month, and a Today button.',
      'Each day shows its events (gatherings in navy, Entruvant events in gold, family dates in sand); events over several days run across each day. Choosing a day lists its events in full below, with replies and Add to my calendar.',
      'Events with only an estimated date are listed under the month rather than placed on a day. Unpublished events and past dates are shown faintly. On a phone, each event is a dot.',
      'The list view is kept, one click away.',
    ],
    proof: 'Browser run of the family and team calendars on desktop and phone',
    commits: ['74bae91'],
  },
  {
    date: '2026-12-09', time: '10:49', ref: 'B29', area: 'Academy', status: 'live',
    title: 'Academy badges and member profiles',
    detail: [
      'A member earns a course’s badge when every lesson in it is complete, checked by the database itself when the last lesson is finished. A badge is kept if a lesson is added later. Courses already completed were awarded on the day.',
      'New profile page for each family member: name, how they are related, a line in their own words (up to 280 characters), the badges earned, and the courses still to earn. Linked from the menu and from a completed course.',
      'Who sees a profile: the member, their family and their advisor. Other Entruvant families only if the member switches it on, and then only the name, the line and the badges, never how they are related.',
      'The advisor’s Academy tab for a family lists the badges each person has earned.',
    ],
    proof: 'Migration 0028; 18 database checks (483 in all); 1 app check (52 in all); browser run',
    commits: ['74bae91'],
  },
  {
    date: '2026-12-09', time: '10:39', ref: 'B3 B27', area: 'Process', status: 'live',
    title: 'Release: “A new Academy, and the build log”',
    detail: [
      'Migration 0027 (Academy 2) applied to the live database; all seven new Academy tables confirmed closed to direct reads by families and the public.',
      '20 live privacy checks passed before release. Released to portal.entruvant.com; Cloudflare build passed.',
    ],
    commits: ['cd292d1'],
  },
  {
    date: '2026-12-09', time: '10:38', ref: 'B27', area: 'Design', status: 'live',
    title: 'Build log: status filter as separate buttons',
    detail: ['All, Live, Built not live and Blocked as separate buttons with a count on each, in line with the area and search fields.'],
    commits: ['f21fb83'],
  },
  {
    date: '2026-12-09', time: '10:33', ref: 'B3', area: 'Academy', status: 'live',
    title: 'Academy 2: a proper course player',
    detail: [
      'Course page: overview with outcomes, format and time, then lessons grouped into sections with a tick for each one finished; a progress bar; “Continue learning” on the Academy page picks up where you left off.',
      'Lessons: video played inside the portal (YouTube, Vimeo, Loom, Cloudflare Stream; an .mp4 file also resumes where you stopped), reading, assignments, and knowledge checks marked on the server with a pass mark and retries.',
      'Each lesson: resources, private notes only the writer can read (not even the advisor), and a discussion for the family and its advisor, never other families.',
      'Advisors reply to assignments; only that person sees the reply, and they are notified.',
      'Live sessions per course, for every family or one, shown with a Join link until they end. The Leadership Pathway is marked as taught live.',
      'A printable certificate for each course completed.',
      'Course builder: sections, reorder, delete, knowledge-check builder, resources, outcomes, format and sessions. Family Academy tab: work to review, the discussion with replies, progress with scores.',
    ],
    proof: 'Migration 0027; 42 database checks (465 in all); 3 app checks; browser run of both sides',
    commits: ['ac3fa7f'],
  },
  {
    date: '2026-12-09', time: '10:16', ref: 'B24 B25', area: 'Process', status: 'live',
    title: 'Release: “Your plan, and hours for the team”',
    detail: [
      'Migrations 0025 (hours) and 0026 (documents for one person) applied to the live database.',
      'Live privacy checks rose from 19 to 20, with a new one: a document written for one member reaches only them and their advisor, and cannot be addressed to someone outside the family.',
      'Released to portal.entruvant.com; Cloudflare build passed.',
    ],
    proof: '20 of 20 live checks; 423 database checks; 47 app checks',
    commits: ['684b3d8', '84c4b3f'],
  },
  {
    date: '2026-12-09', time: '10:14', ref: 'B26', area: 'Security', status: 'blocked',
    title: 'Passkeys as the second sign-in step',
    detail: [
      'Face ID, Touch ID, Windows Hello or a security key in place of the 6-digit code, using Supabase WebAuthn two-step.',
      'Set-up offers a passkey or an authenticator app; sign-in offers the passkey first, the code as fallback.',
      'Security page lists, adds and removes passkeys; a team account can never remove its last second step.',
      'Chose the second-step route over passwordless sign-in, so team accounts still reach the assurance level the database rules require.',
      'Supabase refused to switch WebAuthn on for the project (“not currently supported”), so passkeys are hidden in the live portal and shown in the demo. One switch turns them on.',
    ],
    proof: 'App check: only the owner can use or remove a passkey; full browser run in the demo',
    commits: ['184cddd', '615bd52'],
  },
  {
    date: '2026-12-09', time: '10:04', ref: 'B25', area: 'Quality', status: 'live',
    title: 'QA pass: privacy, dates and phones',
    detail: [
      'Privacy: every published document reached the whole family, including a personal Discovery Report. Documents now carry “For”: the whole family, or one member. The database enforces it, and only that person is notified.',
      'Discovery report drafts are set to the person they are about.',
      'Dates: date-only values showed a day early west of London, and “today” became tomorrow from 4pm Pacific. One shared local-date rule now runs across tasks, calendar, hours and security.',
      'Phones: every page scrolled sideways because of a footer tooltip; fixed.',
      'Crawled every page for 8 kinds of user at desktop and phone width, plus 25 scripted journeys: no script errors, no broken text.',
    ],
    proof: 'Migration 0026; 7 database checks; 1 live check; 1 app check',
    commits: ['04eac52'],
  },
  {
    date: '2026-12-09', time: '09:54', ref: 'B24', area: 'Hours', status: 'live',
    title: 'Hours and invoicing',
    detail: [
      'Each family gets a plan of hours from the client journey: 16 lines from the first conversation to the Mantle, set out in one click, with children’s hours scaled to the number of children.',
      'The team logs time against each line: date, hours, billable or not, a note. You can delete your own entries until they are invoiced.',
      'Ops sees every family’s hours (planned, logged, billable, not yet invoiced) and marks time as invoiced up to a date with a reference.',
      'Families see their plan (“The time set aside for your family”) and never the time log.',
      'No rates or money amounts are stored.',
    ],
    proof: 'Migration 0025; 29 database checks',
    commits: ['e4d3c2c', '89b06d9'],
  },
  {
    date: '2026-12-09', time: '09:46', ref: 'B7 B23', area: 'Process', status: 'live',
    title: 'Release: Discovery, your calendar and the Leadership Pathway',
    detail: ['Migrations 0021 to 0024 applied live; 19 live checks passed; released to portal.entruvant.com.'],
    proof: '19 of 19 live checks',
    commits: ['933c9b1', '60090d7'],
  },
  {
    date: '2026-12-09', time: '09:43', ref: 'B3', area: 'Academy', status: 'live',
    title: 'Leadership Pathway preview and participant comments',
    detail: [
      'Before a pathway opens, families see its programs and courses as a locked preview.',
      'Families not on the Business track see it under “For leaders of a family business”.',
      'A carousel of six participant comments.',
    ],
    commits: ['3541751'],
  },
  {
    date: '2026-12-09', time: '09:41', area: 'Process', status: 'live',
    title: 'What’s new kept automatically',
    detail: [
      'Unreleased work sits under a “next” release; the release script stamps it with the date, checks the build and tests, and pushes it.',
      'A commit guard refuses portal code changes that have no What’s new line.',
    ],
    proof: 'App check that the changelog is well formed',
    commits: ['7b6c9bf'],
  },
  {
    date: '2026-12-09', time: '09:36', ref: 'B7', area: 'Calendar', status: 'live',
    title: 'Calendar and gatherings',
    detail: [
      'Families see the events published to them, reply “I will go” or “I can’t go”, see which of their family is going and how many other Entruvant families are, and add any date to their own calendar (.ics).',
      'Families add their own private dates and remove them.',
      'The team calendar holds Lawrence’s 2027–28 plan (20 events, unpublished until reviewed): notes, editing, publishing and the list of replies.',
    ],
    proof: 'Migration 0024; 22 database checks',
    commits: ['0902851', '542d2f7'],
  },
  {
    date: '2026-12-09', time: '09:28', ref: 'B3', area: 'Academy', status: 'live',
    title: 'Academy pathways',
    detail: [
      'Courses carry a track, program, order and hours; families see only their tracks’ courses.',
      'Bob’s Leadership Pathway loaded as three programs of seven courses for the Business track.',
    ],
    proof: 'Migration 0023',
    commits: ['98971db'],
  },
  {
    date: '2026-12-09', time: '09:26', ref: 'B23', area: 'Discovery', status: 'live',
    title: 'Discovery tracks',
    detail: [
      'Three question banks (Family, Business, Giving), each of ten areas of ten questions, matching the report and Blueprint sections.',
      'The advisor chooses the family’s tracks; members rate each area and answer in their own words, choosing who sees each answer.',
      'Advisor Discovery tab: each member’s ratings and shared answers in report order, and a report draft in the sample report’s structure.',
    ],
    proof: 'Migration 0022',
    commits: ['e5c9c54', '515017b', 'c3919ed', '05e9e16'],
  },
  {
    date: '2026-12-09', time: '00:48', ref: 'B9 B16', area: 'Families', status: 'live',
    title: 'Family Home rebuilt',
    detail: [
      'Built on the entruvant.com demonstration: to-dos, where you are, your advisers with photos, Academy, Giving and answers, documents and messages.',
      'The photo journey kept, every stage worded as on the website; the navy card gives the short version.',
    ],
    commits: ['1d578c3', 'b7153b3', '830f02c', '937e7fb'],
  },
  {
    date: '2026-12-09', time: '00:43', ref: 'B18 B18b', area: 'Families', status: 'live',
    title: 'Roadmap votes and Suggest a feature',
    detail: [
      'Families vote on roadmap items with an optional reason; the team sees the votes on Feature requests (test families excluded and labelled).',
      'Anyone suggests a feature and sees their own suggestions with the team’s reply; the team triages them.',
    ],
    proof: 'Migrations 0019 and 0021',
    commits: ['a4c6a5b', '8a71a12', 'ada74a1'],
  },
  {
    date: '2026-12-09', time: '00:35', ref: 'B1.8', area: 'Email', status: 'live',
    title: 'Due-date and comment alerts',
    detail: ['Daily reminders for tasks due tomorrow or overdue; comments reach the whole family and their advisor.'],
    proof: 'Migration 0020',
    commits: ['0c77bc4'],
  },
  {
    date: '2026-12-09', time: '00:13', ref: 'B8 D3', area: 'Security', status: 'live',
    title: 'Admin console and Community: database',
    detail: [
      'Admin console for the Ops lead: create families and members, manage partners and charities, one access log across the portal. Every admin change is recorded.',
      'Community: moderated posts and groups, family-only posts.',
      'Applied to the live database on 9 Dec, after the later migrations; Community starts closed.',
    ],
    proof: 'Migrations 0017 and 0018 with database checks',
    commits: ['f65ce01', 'bce7307', 'da996f3'],
  },
  {
    date: '2026-12-09', time: '00:06', ref: 'B17', area: 'Design', status: 'live',
    title: 'New menu',
    detail: ['Full-screen, serif and quiet, with a seedling photograph and the values as a footer line; spacing follows the screen height.'],
    commits: ['5dab5ab', 'bce7307', 'da996f3'],
  },
  {
    date: '2026-12-09', time: '00:01', ref: 'B6', area: 'Email', status: 'live',
    title: 'Notifications',
    detail: [
      'A bell shows what is waiting: tasks, messages, comments, documents, due dates.',
      'If unseen for ten minutes, one short email, at most one an hour, saying only how many things are waiting, never what or from whom.',
      'Database triggers create the notifications, so nothing depends on the browser.',
    ],
    proof: 'Migration 0016; 24 database checks',
    commits: ['32aff65', '52ae4e3'],
  },
  {
    date: '2026-12-08', time: '23:39', ref: 'B15', area: 'Families', status: 'live',
    title: 'Family usage',
    detail: ['Each member’s visits and the sections they use, for their advisor and for themselves. Only the section and time are recorded.'],
    proof: 'Migration 0015; 17 database checks',
    commits: ['9c27517'],
  },
  {
    date: '2026-12-08', time: '23:33', ref: 'B14 F1a', area: 'Design', status: 'live',
    title: 'Motion kit and Heath’s calls today',
    detail: [
      'Pulsing status badges (active, invited, due diligence pending, two-step), greetings by time of day.',
      'Sales Today page shows Heath’s calls from HubSpot.',
    ],
    commits: ['3ad71f9'],
  },
  {
    date: '2026-12-08', time: '23:08', area: 'Quality', status: 'live',
    title: 'Live-test guardrail',
    detail: ['Live tests pause the HubSpot sync and cannot run with it on, so test families never reach the CRM.'],
    commits: ['db6a3fd'],
  },
  {
    date: '2026-12-08', time: '19:43', ref: 'B13a', area: 'Families', status: 'live',
    title: 'Tasks follow the family’s stage',
    detail: ['Families see a task only once they reach its stage; stages worded as on entruvant.com.'],
    proof: 'Migration 0014; 7 database checks',
    commits: ['949e560'],
  },
  {
    date: '2026-12-08', time: '19:38', ref: 'B13', area: 'Team console', status: 'live',
    title: 'Team tasks and the New task form',
    detail: ['Tasks between staff and to families from one form; team-only tasks are invisible to families.'],
    proof: 'Migration 0013',
    commits: ['53fb84e'],
  },
  {
    date: '2026-12-08', time: '19:27', ref: 'B12', area: 'Team console', status: 'live',
    title: 'Faster staff console',
    detail: ['Compact lists with a side panel on Families, Tasks, Inbox and Pipeline; a ⌘K command menu to search and jump.'],
    commits: ['34ab008', '3cbf046', '3385f33'],
  },
  {
    date: '2026-12-08', time: '19:17', ref: 'B11', area: 'Process', status: 'live',
    title: 'What’s new and Roadmap',
    detail: ['The team sees every change; families and partners only what affects them. Roadmap as a list or board, with a detail panel.'],
    commits: ['3d99f08', 'a480b7e', '3f8f6d3'],
  },
  {
    date: '2026-12-08', time: '19:08', ref: 'B10', area: 'Design', status: 'live',
    title: 'Phone layout',
    detail: ['Bottom tab bar, full menu, stacked tables, vertical journey; round icon buttons in the header.'],
    commits: ['7c0612d', '30ed10a'],
  },
  {
    date: '2026-12-08', time: '19:03', ref: 'B2', area: 'Giving', status: 'live',
    title: 'Giving',
    detail: [
      'Giving Strategy drafts, shared versions and final, with purpose, principles, focus areas and a suggested split.',
      'Families review and suggest changes; due diligence on charities.',
      'Each family has a Giving advisor (Lawrence by default) who sees giving only. Families never see drafts. No money amounts are stored.',
    ],
    proof: 'Migration 0012; about 55 database checks; 1 live check',
    commits: ['0022c36'],
  },
  {
    date: '2026-12-08', time: '18:49', ref: 'B1 B9', area: 'Team console', status: 'live',
    title: 'Task board, staff roles and Today pages',
    detail: [
      'Family task board and list with drag and drop, and a non-drag way to move cards on phones; notes, priority, due date, owner, checklist, comments.',
      'Advisor board per family, and tasks across all families (overdue, this week, open).',
      'Staff roles (Delivery, Sales, Giving, Ops) with a Today page each; Inbox; Team page.',
    ],
    proof: 'Migrations 0010 and 0011; 30 database checks; 1 live check',
    commits: ['0f04af6'],
  },
  {
    date: '2026-12-08', time: '18:34', area: 'Quality', status: 'live',
    title: 'Fix: advisors could not create a family',
    detail: ['A new family could not be read back after it was created; fixed in the database.'],
    proof: 'Migration 0009',
    commits: ['2c56716'],
  },
  {
    date: '2026-12-08', time: '18:29', ref: 'F1', area: 'HubSpot', status: 'live',
    title: 'HubSpot inside the portal',
    detail: [
      'Every HubSpot pipeline, opening on the busiest.',
      'Deal page: all HubSpot fields, people, organisation and activity, read live.',
      'Send access from a deal, switched off (button and server) until the team turns it on.',
      'Families, deals and contacts sync to HubSpot from an outbox: names, emails and stages only. Families named TEST are never synced.',
    ],
    proof: 'Migrations 0005 and 0008',
    commits: ['d7d0185', 'f1e0c92', '7cf8473', 'dc72630', 'aca0776', 'c5e385f'],
  },
  {
    date: '2026-12-08', time: '18:18', ref: 'A2', area: 'Email', status: 'live',
    title: 'Invitation email',
    detail: [
      'From the inviting advisor, replies go to them, with the logo and getting-started steps including two-step.',
      'Shared email design for invitation, document published and new message; sent from portal@entruvant.com.',
    ],
    commits: ['32452d8', '61c9dfc', '5ad9108'],
  },
  {
    date: '2026-12-08', time: '18:04', ref: 'A8', area: 'Security', status: 'live',
    title: 'Families own their data',
    detail: ['Download everything you can see, at any time (recorded in the access log); ask for deletion, which reaches only your advisor.'],
    proof: 'Migration 0007; 1 live check',
    commits: ['84d3c96'],
  },
  {
    date: '2026-12-08', time: '17:59', ref: 'A3 A4', area: 'Security', status: 'live',
    title: 'Password reset and two-step verification',
    detail: [
      'Password reset by emailed one-hour link; unknown emails get the same answer; a reset signs out every session and is logged.',
      'Two-step verification with an authenticator app: required for the team, offered to families. Enforced by the database, so a password alone sees nothing.',
    ],
    proof: 'Migration 0006; 3 live checks',
    commits: ['270c2e6'],
  },
  {
    date: '2026-12-08', time: '17:37', area: 'Families', status: 'live',
    title: 'Answers with three sharing levels',
    detail: ['Each answer is shared with the family, with the advisor only, or kept to “only me”, which is hidden even from the advisor. Advisor reads are logged.'],
    proof: 'Migration 0004; 1 live check',
    commits: ['6640212'],
  },
  {
    date: '2026-12-08', time: '17:24', ref: 'A1 A6', area: 'Foundations', status: 'live',
    title: 'Live database and portal.entruvant.com',
    detail: [
      'Portal connected to the live Supabase database; private file storage; sign-ins logged; assignment files.',
      'Staff accounts for Akash, Bob, Lawrence and Heath.',
      'Deployed through Cloudflare from the portal branch; branch and release flow documented.',
    ],
    proof: 'Migrations 0001 to 0003; 77 database checks; live privacy checks',
    commits: ['4eed052', 'e787ff5', '6dca73f', 'e2e33cd', '520c336', 'b9344ec', 'd095ea1'],
  },
  {
    date: '2026-12-08', time: '15:43', area: 'Foundations', status: 'live',
    title: 'Portal MVP and privacy rules',
    detail: [
      'Four sign-ins: family, team, partner and charity.',
      'Academy, document uploads, private threads between a member and their advisor, stage tasks, an audit log nobody can rewrite.',
      'The database enforces who sees what (row-level security), tested on Postgres before any real data.',
      'Partners see totals and stages only, never content.',
    ],
    proof: 'Migration 0000',
    commits: ['33a0481', '4a6a383', '1b36f77', 'bfe02c8', 'c9370f0', '74af0dc'],
  },
];

export const BUILD_STATUS_LABEL: Record<BuildStatus, string> = {
  live: 'Live',
  built: 'Built, not live',
  blocked: 'Blocked',
  parked: 'Parked',
};
