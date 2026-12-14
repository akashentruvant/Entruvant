// What's new in the portal. Newest first. Each change says who it affects:
// the Entruvant team sees every entry; families see only 'family' changes;
// partner organisations see only 'partner' changes; charities see only 'charity'
// changes. Write family, partner and charity
// lines for them: what they can now do, never how it was built.
//
// Automatic: put what you build under a release dated 'next' (top of the list). scripts/release.sh
// refuses to release code changes without one, stamps it with the release date and pushes it.

export type Audience = 'team' | 'family' | 'partner' | 'charity';

export interface Change {
  audience: Audience;
  text: string;
  /** The guide pages this change touches ('family/tasks'), shown on them as a recent change. Required on family,
   *  partner and charity lines from now on ([] when no guide is affected); docs.test.ts checks it. */
  docs?: string[];
}

export interface Release {
  /** YYYY-MM-DD, or 'next' for work not yet released (release.sh stamps the date). */
  date: string;
  /** The team's title. Families, partners and charities see their own title from `titles` when one is given:
   *  a title naming team work must give one for every other audience in the release (changelog.test.ts). */
  title: string;
  titles?: Partial<Record<Exclude<Audience, 'team'>, string>>;
  /** A picture of the release, from demo data only (never a real family): file in public/img/changes/. */
  shot?: { src: string; alt: string; caption?: string };
  changes: Change[];
}

export const CHANGELOG: Release[] = [
  {
    date: 'next',
    title: 'Demo logins for showing the portal',
    changes: [
      { audience: 'team', text: 'Demo logins: a team member can have a family, a partner and a charity login that see only invented TEST records, emailed as invitations, for showing the portal to prospects without real families on screen.' },
    ],
  },
  {
    date: '2026-12-11',
    title: 'Security: router update',
    changes: [
      { audience: 'team', text: 'Security maintenance: the page router is updated to a version that fixes a published redirect weakness. Nothing changes on screen.' },
    ],
  },
  {
    date: '2026-12-11',
    title: 'US tax and mileage rules',
    titles: { family: 'Your proposal total' },
    changes: [
      { audience: 'team', text: 'US rules: mileage is claimed in dollars at the IRS standard rate for a car (72.5 cents a mile for 2026), and the firm\'s tax rate starts at 0%, now called sales tax. Invoices show a tax line only when a rate is set in Finance settings.' },
      { audience: 'family', text: 'Your proposal now shows its total before any sales tax.', docs: ['family/proposal'] },
    ],
  },
  {
    date: '2026-12-11',
    title: 'Fuller profiles, and US dollars as the base currency',
    titles: { family: 'A fuller profile' },
    changes: [
      { audience: 'team', text: 'Profiles rebuilt: About, Work and Contact each with their own Edit; how to say your name, languages and expertise; when you joined and how long you have been here; who you report to (team only); LinkedIn; working days and hours in your own time zone, so your profile says "Outside working hours" and when you are back. "See it as" previews your profile as a colleague, a family you advise or anyone else sees it.' },
      { audience: 'team', text: 'The firm\'s base currency is now US dollars: new rates, quotes, budgets and expense claims start in USD, and the rate card, quote totals and invoices follow the Finance setting. Quotes, budgets and claims already made keep their own currency. Mileage is still claimed in pounds at the HMRC rate.' },
      { audience: 'family', text: 'Your profile can now say how to say your name and which languages you speak, and you can preview it as your family and the team, or other families, see it. Your advisor\'s profile shows when they are working, in their own time zone, and when they are back.', docs: ['family/your-information'] },
    ],
  },
  {
    date: '2026-12-11',
    title: 'A clearer Pipeline page',
    changes: [
      { audience: 'team', text: 'Pipeline redesigned: open deals, open value, families already in the portal and deals gone quiet at the top; a bar for each stage (click to jump to it); find a family; value per stage; empty stages fold away; each card shows its owner, how long since it moved, and a flag when it has been quiet for 14 days. The list view is now a proper table.' },
    ],
  },
  {
    date: '2026-12-11',
    title: 'Reactions in channels, a new Forms page, and a way back from the invitation and reset pages',
    titles: { family: 'A way back from the invitation and reset pages', partner: 'A way back from the invitation and reset pages', charity: 'A way back from the invitation and reset pages' },
    changes: [
      { audience: 'team', text: 'With the sidebar narrowed to icons, hovering over or tabbing to an icon now names it at once, with its count where there is one.' },
      { audience: 'team', text: 'The Ops & Tech role is now called Platform & People.' },
      { audience: 'team', text: 'Forms has a new home: start from one of four templates or a blank form, browse your forms as cards or a list, search, duplicate and archive. Build and Preview in the editor.', docs: ['team/forms'] },
      { audience: 'team', text: 'Channels: react to any post or reply with one of eight emoji, and see who reacted. Each post shows who on the team has seen it. The composer has an emoji button. Reactions notify no one.', docs: ['team/channels'] },
      { audience: 'team', text: 'Fixed: the invitation and password reset pages now have \u201c\u2190 Back to sign in\u201d at the top, and the navy panel fills the full height of the window.' },
      { audience: 'family', text: 'Fixed: the invitation and password reset pages now have a link back to sign in.', docs: [] },
      { audience: 'partner', text: 'Fixed: the invitation and password reset pages now have a link back to sign in.', docs: [] },
      { audience: 'charity', text: 'Fixed: the invitation and password reset pages now have a link back to sign in.', docs: [] },
    ],
  },
  {
    date: '2026-12-11',
    title: 'Sign-in: the full logo, and the team as a fourth portal',
    titles: { family: 'A clearer sign-in page', partner: 'A clearer sign-in page', charity: 'A clearer sign-in page' },
    changes: [
      { audience: 'team', text: 'The sign-in panel now shows the full Entruvant logo, centred, with the motto on one line. The Entruvant team is a fourth portal card beside Family, Partner and Charity. Each screen\u2019s instructions now sit with its form.' },
      { audience: 'family', text: 'The sign-in page now shows the full Entruvant logo, and each step\u2019s instructions sit beside the form.', docs: [] },
      { audience: 'partner', text: 'The sign-in page now shows the full Entruvant logo, and each step\u2019s instructions sit beside the form.', docs: [] },
      { audience: 'charity', text: 'The sign-in page now shows the full Entruvant logo, and each step\u2019s instructions sit beside the form.', docs: [] },
    ],
  },
  {
    date: '2026-12-11',
    title: 'A new sign-in experience',
    changes: [
      { audience: 'team', text: 'Sign-in redesigned: choose your portal (Family, Partner or Charity) on one calm page, with the team sign-in below. The portal you chose is remembered next time. Password reset, invitations and the two-step code share the same look.' },
      { audience: 'family', text: 'A new sign-in page: choose Family, and next time it opens straight to your sign-in.', docs: [] },
      { audience: 'partner', text: 'A new sign-in page: choose Partner, and next time it opens straight to your sign-in.', docs: [] },
      { audience: 'charity', text: 'A new sign-in page: choose Charity, and next time it opens straight to your sign-in.', docs: [] },
    ],
  },
  {
    date: '2026-12-11',
    title: 'The sign-in page shows its form again',
    changes: [
      { audience: 'team', text: 'Fixed: since the new sidebar, the sign-in page showed only its left panel, with no form, so anyone signed out could not sign back in.' },
      { audience: 'family', text: 'Fixed: the sign-in page could show without its form. You can sign in again as usual.', docs: [] },
      { audience: 'partner', text: 'Fixed: the sign-in page could show without its form. You can sign in again as usual.', docs: [] },
      { audience: 'charity', text: 'Fixed: the sign-in page could show without its form. You can sign in again as usual.', docs: [] },
    ],
  },
  {
    date: '2026-12-11',
    title: 'Channels for the team, and a notification centre',
    titles: { family: 'More you can do with notifications', charity: 'More you can do with notifications' },
    changes: [
      { audience: 'team', text: 'Channels: topic boards for the team only (Announcements, General, Sales, Delivery, Giving). Post, reply, mute a channel, and see unread counts in the sidebar. Only Operations posts in Announcements, pins posts and adds channels. Families, partners and charities never see them.' },
      { audience: 'team', text: 'Notifications: mark any notification read or unread, or clear it once it is dealt with. The Notifications page, in your account menu, shows unread, everything and cleared, grouped by day.' },
      { audience: 'family', text: 'In the bell, you can now mark a notification read or unread, or clear it once you have dealt with it. Notifications, in the menu, keeps everything in one place, including what you cleared.', docs: ['family/welcome'] },
      { audience: 'charity', text: 'In the bell, you can now mark a notification read or unread, or clear it once you have dealt with it. Notifications, in the menu, keeps everything in one place.', docs: [] },
    ],
  },
  {
    date: '2026-12-10',
    title: 'The U from our logo as the portal icon',
    changes: [
      { audience: 'team', text: 'The browser tab, the narrowed sidebar and the phone home-screen icon now show the U from the Entruvant logo instead of a plain E.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Roadmap notes stay inside their cards',
    changes: [
      { audience: 'team', text: 'Roadmap: a long target note now wraps inside its card on the board, and is cut short in the list with the full note on hover and in the panel.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Replying in the Inbox keeps the conversation open',
    changes: [
      { audience: 'team', text: 'Inbox: after you reply, the conversation stays open on Waiting for you instead of disappearing. It drops off the list when you choose another conversation.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'A sidebar for the team, and clearer buttons',
    titles: { family: 'Clearer buttons and an easier way to find trusted partners', partner: 'Clearer buttons', charity: 'Clearer buttons' },
    changes: [
      { audience: 'family', text: 'Buttons now look the same on every page: the main thing to do is gold, other choices are outlined, and anything that removes or withdraws something is shown in red so it is never pressed by mistake. The menu bar now lines up with the page beneath it.', docs: ['family/welcome'] },
      { audience: 'family', text: 'On Tasks, Board or List and Everyone or Mine are now simple switches, so it is clear which one is chosen.', docs: ['family/tasks'] },
      { audience: 'family', text: 'Trusted partners opens on a finder: search, or choose one of six kinds of help to see its areas. Each area shows our trusted firms, or lets you ask us to find someone in a private message to your advisor.', docs: ['family/insights-and-partners'] },
      { audience: 'partner', text: 'Buttons now look the same on every page: the main thing to do is gold, other choices are outlined, and removing something is shown in red. The menu bar now lines up with the page beneath it.', docs: ['partner/welcome'] },
      { audience: 'charity', text: 'Buttons now look the same on every page: the main thing to do is gold, other choices are outlined, and removing or cancelling something is shown in red. The menu bar now lines up with the page beneath it.', docs: ['charity/welcome'] },
      { audience: 'team', text: 'The console has a sidebar: every page in its group (Your day, Families, Network, The firm, Finance), no more pages hidden under the account menu. The current page is marked in gold, groups fold away, and the sidebar narrows to icons with the button by the logo or the [ key; it remembers both. Search, New task, the bell and your account (profile, Docs, What’s new, Security, Sign out) sit in it too. On a phone or tablet it opens as a panel from the menu button or More.', docs: ['team/this-week'] },
      { audience: 'team', text: 'Every page header is laid out the same way: the group it belongs to, the title, and the page’s main action on the right (New task, New family, New quote, New form). Tasks, Inbox, Families and Pipeline now use the same header as every other page.' },
      { audience: 'team', text: 'Pages inside a list show the way back at the top: Families, Partners, Charities, Giving, Pipeline, Quotes and Forms.' },
      { audience: 'team', text: 'One set of buttons everywhere: gold for the main action, outlined for the rest, red for Delete, Remove, Withdraw, Decline and Cancel on saved work. Filters and views (Open or All, Board or List, activity types) are switches rather than rows of buttons. Keyboard focus shows clearly on every control.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Charts that draw themselves',
    titles: { family: 'Charts that draw themselves' },
    changes: [
      { audience: 'family', text: 'The lines in your ten areas over time now draw themselves as they come into view. With reduce motion turned on, they simply appear.', docs: ['family/ten-areas'] },
      { audience: 'team', text: 'Every chart now draws itself once, as it comes into view: rings sweep round and count up, lines reveal from left to right, and bars grow from their start. With reduce motion turned on, or when printing, the finished chart is shown. The last two dates on line charts no longer overlap.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Easier dates, a Finance menu and fixes',
    titles: { family: 'Easier dates, airports and calendar fixes', partner: 'Easier dates', charity: 'Easier dates' },
    changes: [
      { audience: 'family', text: 'Choosing a date is easier: tap a date and a full month opens, with large days, the month and year to jump between, and Today. On a phone it opens from the bottom of the screen.', docs: ['family/calendar'] },
      { audience: 'family', text: 'Your monthly connections and confirmed charity visits now show on the right day in your calendar, with their time, instead of an unreadable date.', docs: ['family/calendar'] },
      { audience: 'family', text: 'Preferred airport on your travel preferences now suggests airports as you type a code, city or name, including private-aviation airfields.', docs: ['family/travel'] },
      { audience: 'partner', text: 'Choosing a date is easier: tap a date and a full month opens, with large days and the month and year to jump between.', docs: ['partner/welcome'] },
      { audience: 'charity', text: 'Choosing a date or a time is easier: a full month opens for dates, and times are chosen from a list.', docs: ['charity/welcome'] },
      { audience: 'team', text: 'Every date, month and time field now uses the same large picker, keyboard included. The Money menu is now Finance, with Quotes, Finance overview, Hours and Expenses.' },
      { audience: 'team', text: 'Fixes from a full test of every page as each role, on desktop and phone: Quotes and Finance no longer open for roles that cannot use them; a family you do not advise opens to a note instead of an error; the expenses tabs, the roadmap headings and feedback quotes no longer run off a phone screen; missing headings and field labels added for screen readers.', docs: ['team/families'] },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Quotes, finance and proposals',
    titles: { family: 'Proposals in the portal' },
    changes: [
      { audience: 'family', text: 'When your advisor shares a proposal, you can read it in the portal, stage by stage, and accept or decline it there. Only the people it was sent to can read it.', docs: ['family/proposal', 'family/welcome'] },
      { audience: 'team', text: 'Quotes (Finance menu; Sales and Operations): build a quote from the rate card, with discounts, versions and a send list. Discounts above the Sales limit need Operations to agree. Accepting sets up the family’s plan, line rates and a budget for each stage.', docs: ['team/quotes'] },
      { audience: 'team', text: 'Finance overview (Finance menu; Operations only): profit and margin by month, family and stage; forecast revenue; budgets with warnings and caps; cost rates and overheads; the rate card; and policies for discounts, invoicing approved time only, and receipts and notes on larger expense claims.', docs: ['team/finance'] },
      { audience: 'team', text: 'Invoices now carry amounts: time at each line’s rate, fixed-fee instalments, other charges and VAT, a due date, marking paid, and a download for the accounts system.', docs: ['team/finance'] },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Demo names changed',
    changes: [
      { audience: 'team', text: 'The demo family is now the Avery family (margaret@avery.family) and the demo partner is Harbour Forum (harbour@partners.entruvant.com), so no real name appears in the demo or its screenshots. Docs screenshots retaken. The demo resets once in each browser.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Docs with screenshots, and plainer titles',
    titles: { family: 'Docs with screenshots' },
    changes: [
      { audience: 'family', text: 'Docs now go into each page in depth, with pictures of the screen as you will see it.', docs: ['family/welcome'] },
      { audience: 'partner', text: 'Docs now go into each page in depth, with pictures of the screen.', docs: ['partner/welcome'] },
      { audience: 'charity', text: 'Docs now go into each page in depth, with pictures of the screen.', docs: ['charity/welcome'] },
      { audience: 'family', text: 'Your fifteen questions now sit inside Discovery, with how many you have answered, rather than in the menu on their own.', docs: ['family/discovery'] },
      { audience: 'family', text: 'What\u2019s new titles now say plainly what changed.', docs: ['family/whats-new'] },
      { audience: 'team', text: 'Docs: every page rewritten from the wording on screen, with 36 screenshots from demo data (retake them with scripts/docs-shots.cjs). A release stops if a page a doc describes has changed and nobody has re-read the doc.', docs: ['team/this-week'] },
      { audience: 'team', text: 'Release titles rewritten as plain names of what changed. Families, partners and charities still see their own title where the team one names team work.' },
      { audience: 'team', text: 'The menu footer keeps its links on one line. What\u2019s new emails now go to the whole team, and anyone added as staff joins the list.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Docs',
    changes: [
      { audience: 'family', text: 'Docs, from the menu: how every part of your portal works, from signing in to your giving strategy, with search.', docs: ['family/welcome'] },
      { audience: 'partner', text: 'Docs, from the menu: how your partner portal works, with search.', docs: ['partner/welcome'] },
      { audience: 'charity', text: 'Docs, from the menu: how your charity portal works, with search.', docs: ['charity/welcome'] },
      { audience: 'team', text: 'Docs (/docs): a team handbook plus every client guide, so you can see what families, partners and charities are told. Edit src/docs/content.ts when a feature changes.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Ten areas history, expenses, sales time and role desks',
    titles: { family: 'Ten areas history' },
    changes: [
      { audience: 'family', text: 'Your ten areas now keep a history. Each time you check in, the page shows where you started, where you are now, whether you reached what you hoped for a year ago, and a chart for each area. Each slider saves as you move it. Only you and your advisor see it, never the rest of your family.', docs: ['family/ten-areas'] },
      { audience: 'team', text: 'Ten areas over time on each family page: every member\u2019s check-ins, the change since their first, and the hopes they reached.' },
      { audience: 'team', text: 'Hours for Operations is now in tabs: families, approvals, utilisation, forecast, bookings, invoice drafts, sales time and policy, with counts on what is waiting.' },
      { audience: 'team', text: 'Each role has its own desk on This week: four headline figures and a ranked Do next list for Delivery, Sales and Giving.' },
      { audience: 'team', text: 'Sales time names the prospect (a HubSpot deal or an introduction) and the step: research, outreach, meetings, proposal, follow-up or admin. Time to convert shows the hours and weeks each family took to join and where the time went. You see your own; Operations sees everyone\u2019s.' },
      { audience: 'team', text: 'The Sales desk reads your HubSpot tasks, meetings and contacts\u2019 key dates. Overdue and this week\u2019s tasks join Do next; the rest wait in Coming up. Read live, never stored, and never the text of notes or tasks.' },
      { audience: 'team', text: 'Expenses (The firm \u2192 Expenses): claim back anything you paid for the firm. Add the amount, what it was for, a family if it was for one, and a photo or PDF of the receipt, or say why there is none; mileage is worked out at 45p a mile. Submit one at a time or several together. Operations approves or sends back with a reason, then marks claims paid, and you are told at each step. Only you and Operations see the amounts. Nobody approves their own claim.', docs: ['team/expenses'] },
      { audience: 'team', text: 'Admin console: a Needs attention page first (who has no two-step, open deletion requests and how long they have waited, invitations not taken up, families nobody has signed in to, and what is waiting). Team roles are set from People, with two-step shown for every account, filters and a download. The access log can be read for any dates, filtered by person and family, and downloaded.', docs: ['team/admin'] },
      { audience: 'team', text: 'An expenses deputy, named by Operations in the admin console, reviews and pays the Ops lead\u2019s own claims and sees no one else\u2019s.', docs: ['team/admin', 'team/expenses'] },
      { audience: 'team', text: 'Operations can now give a task to any family from New task, not only the families they advise.' },
      { audience: 'team', text: 'Team this month and the Hours tabs now show the whole team, including anyone invited who has not signed in yet.' },
      { audience: 'team', text: 'Tidier screens: the timer\u2019s Start button and every button beside a field now line up, the Your time page is styled throughout, and no page scrolls sideways on a phone. On a phone, tables of figures line up in even columns.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Ratings and feedback',
    changes: [
      { audience: 'family', text: 'You can now rate what we deliver, from one to five stars with a comment if you wish: each course in the Academy, each document we prepare for you, and each stage of your journey once you have finished it. Only your advisor and our Operations lead read it, never the rest of your family. You can change a rating at any time.' },
      { audience: 'family', text: 'Tell us how you are finding the portal itself, on the Suggest a feature page.' },
      { audience: 'partner', text: 'Tell us how you are finding the portal, on the Suggest a feature page.' },
      { audience: 'charity', text: 'Tell us how you are finding the portal, on the Suggest a feature page.' },
      { audience: 'team', text: 'Feedback (The firm → Feedback): every rating families give, with the average, the share of four and five stars, the low ratings still open and what is waiting to be read. Mark each in hand or closed, keep a note for the team, and message the person in one click. Operations sees everything and is told when feedback arrives; advisers see their own families\u2019.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Insights, Messages and idle sign-out',
    changes: [
      { audience: 'family', text: 'Insights has a new layout: the featured article, three picked for where your family is, then the whole library to search, filter by part of the journey, or show only what you have not read or have saved. Bookmark any article to keep it. Articles now show a contents list and how far through you are.' },
      { audience: 'family', text: 'Messages is now a conversation centre: your family conversation and your private one with your advisor side by side, with who is in each, what is new since you last looked, and suggestions to start you off.' },
      { audience: 'family', text: 'Home now opens on your journey, with what is waiting for you and your advisers set out evenly below it.' },
      { audience: 'family', text: 'For your security you are signed out after 30 minutes without activity, with a two-minute warning first, and after 12 hours at most. Anything you were typing is kept in that browser tab and put back when you sign in again.' },
      { audience: 'partner', text: 'For your security you are signed out after 30 minutes without activity, with a two-minute warning first, and after 12 hours at most.' },
      { audience: 'charity', text: 'For your security you are signed out after 30 minutes without activity, with a two-minute warning first, and after 12 hours at most.' },
      { audience: 'team', text: 'Idle sign-out for everyone: 30 minutes without activity in any tab, a two-minute warning, 12 hours at most. Typed form text is kept in the tab and restored after signing back in.' },
      { audience: 'team', text: 'A family’s Hours tab is now a project budget: plan used, left and booked ahead, a burn chart against plan, time by stage and by person, booked time, and the full log with filters. Starting a plan lets you pick Family, Business and Giving Discovery and the number of children, with a preview before saving.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Time tracking, time off, profiles and forms',
    titles: { family: 'Forms, profiles and Trusted partners' },
    changes: [
      { audience: 'team', text: 'Your time (in the menu under The firm): log time with a timer that survives a refresh, by the day (hours, or from and to), on a weekly timesheet, or from a calendar week. Time is for a family (and a line in its plan) or for the firm: admin, sales, partners, training, travel. Your day shows the connections you held and the time you booked, ready to log in one click. Submit each week for the Ops lead to approve.' },
      { audience: 'team', text: 'Time off: ask for holiday, training or family time and see your allowance left; sick days are recorded at once. Everyone can see who is away. Your numbers shows your hours each week and day against your contracted hours.' },
      { audience: 'team', text: 'The Ops lead’s home now opens on The firm: utilisation for each person and role against the billable target, twelve weeks of trend, booked time against capacity for the next four months, hours used against each family’s plan, the pipeline and who is away. Hours and counts only: money comes with the Finance module.' },
      { audience: 'family', text: 'Trusted partners: while we welcome our first specialists, the page shows how we choose them and the kinds of help it will bring. Ask your advisor if you need someone now.' },
      { audience: 'family', text: 'Your profile has grown: add a photograph, a title, where you are and your time zone, so your advisers know when to call. Tap your advisor’s name to see their profile, their local time and how to reach them. Your phone and where you live are seen only by your family and the Entruvant team.' },
      { audience: 'team', text: 'Everyone has a profile now (Your profile, in the menu): photograph, title, a line about you, local time, working hours, phone and a status such as Travelling until Friday that clears itself. Photographs appear across the portal: the menu button, Team, Families and Tasks. The Team page links to each colleague’s profile, with how many families they advise and their open tasks.' },
      { audience: 'family', text: 'Forms: when we need to know something from you before a meeting or a weekend, it arrives as a short form under Forms in the menu and on your Home page. Each of you answers on your own; your answers save as you write and only you and your advisor see them. Once you send them they are locked.' },
      { audience: 'team', text: 'Forms (Your day → Forms): write a form once, with short and long answers, choices, a 1–10 scale, yes or no and dates, then send it to a whole family or chosen members with a due date, a note and, if you tick it, one email each saying only that a form is waiting. See who has answered at a glance, then read the answers by person or by question. Close a form to stop further answers.' },
      { audience: 'family', text: 'A new page, My journey, in the menu: all seven stages in full, what each involves for you, what you have already done, and what to expect when you reach the next. Each links to its page on entruvant.com. Home keeps the short version.' },
      { audience: 'family', text: 'The assistant (the round button, bottom right) now answers everyday questions straight from your portal: what is waiting for you, what is coming up, your next monthly connection and how to prepare, where you are in the journey, your Discovery progress, documents, messages and who your advisers are. Nothing you ask leaves the portal.' },
      { audience: 'team', text: 'The assistant answers from the portal first, in the browser, with no AI and nothing sent anywhere: connections still to record, who has prepared, what is due or overdue, families longer than usual in a stage. Only questions it does not recognise go to the AI, and only where the AI is switched on (not on live until the no-retention agreement).' },
      { audience: 'family', text: 'Your Giving Strategy and the documents written for you can now be printed or saved as a PDF: a clean, letter-headed copy marked confidential to your family. Look for “Print or save as PDF” above the strategy and on each document.' },
      { audience: 'team', text: 'Print or save as PDF for the Giving Strategy (any version, marked draft, shared or agreed) and for every document written in the portal. The browser makes the file, so no copy is kept on a server; opening it is logged like any other view.' },
      { audience: 'team', text: 'New task form: tick “Tell them by email” to send the person (or, for a whole-family task, each member) one email that a task is waiting, at the next ten-minute run. Unticked, a task is never emailed and simply appears in their bell. The email never says what the task is or who set it.' },
      { audience: 'family', text: 'Trusted partners now lists everything we can help you find, in seven groups: wealth and structure, family and the next generation, giving and faith, health and wellbeing, security and privacy, homes and assets. Ask your advisor for someone in any of them, even where no firm is listed yet.' },
      { audience: 'team', text: 'Trusted partners has thirty areas in seven groups (from trusts and cross-border tax to family mediation, biblically responsible investing, executive health, personal security, household staff and aviation), each with a line on what families ask for. Pick from the grouped list when adding a firm.' },
      { audience: 'family', text: 'Giving has a new home. It opens on what your giving is for, in your family’s words (or your own, before the family has agreed a purpose), with the split and your Giving advisor beside it. Below: your Giving path and where you are on it, the charities you give to with each gift followed to thanks, their news, chances to give your time, and one button to ask us to look into an organisation before you give.' },
      { audience: 'team', text: 'The family Giving page is redesigned around the family rather than a form: purpose first, the six-step Giving path (from Lawrence’s critical path) placed by stage and strategy status, a call to review when a draft is waiting, charities, news and volunteering together, and due diligence as a single action. No amounts anywhere.' },
      { audience: 'team', text: 'Today and This week are now one page, and it is where you land: the headline numbers first, then today’s desk for your role (the other roles a tab away), then the week’s charts. Old links to Today and the dashboard bring you here.' },
      { audience: 'team', text: 'Families have a new My journey page: the seven stages in full, with their own progress at each (tasks done, Snapshot and Discovery questions answered, lessons completed). Nothing new is stored; it reads what they can already see.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Menu as a panel',
    changes: [
      { audience: 'family', text: 'Discovery now opens on the area you are part-way through, with a photograph and the next question waiting for you. The ten areas sit beneath as tabs, each underlined by how much of it you have answered; the arrows move between them.' },
      { audience: 'family', text: 'The menu now opens as a panel over the page rather than covering it: your journey, your family’s work, keeping in touch, and your advisor, each on its own tile with a line on what it holds.' },
      { audience: 'team', text: 'The menu now opens as a panel over the page, with the four groups on tiles. A small number beside This week, Tasks, Academy and Trusted partners shows what is waiting there (families past their stage threshold, overdue tasks, connections to record, introduction requests).' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Menu in groups',
    changes: [
      { audience: 'family', text: 'The menu is now one page in three groups: your journey, your family’s work, and keeping in touch, with your advisor beside them. What’s new, the roadmap, security and signing out sit in one line at the foot.' },
      { audience: 'team', text: 'The menu is now four groups instead of two long lists: your day (Today, This week, Inbox, Tasks, Calendar), families, network, and the firm. Housekeeping is one line at the foot. On a phone it fits on one screen.' },
      { audience: 'charity', text: 'The menu is now two groups: work with our families, and your organisation.' },
    ],
  },
  {
    date: '2026-12-10',
    title: 'Monthly connections',
    changes: [
      { audience: 'family', text: 'Trusted partners lists a firm only once we have checked it in the last eighteen months and set out any commercial relationship we have with it.' },
      { audience: 'team', text: 'Trusted partners: when adding a firm, Ops now chooses “we have no commercial relationship” or describes the one we have; until then the firm is not shown to families. A firm also needs a check date (not in the future). Checks fall due after twelve months, and a firm is hidden from families after eighteen until it is checked again. Each Monday Ops is told how many firms need checking. The directory shows why any firm is hidden.' },
      { audience: 'team', text: 'Team invitations now arrive by email, from the Ops lead, with a one-time code. Sending again replaces any unused code.' },
      { audience: 'team', text: 'The assistant (prototype, test portal only): a round button bottom right on every page for families and the team. It answers from what the person asking can see in the portal, reads only, and every question is kept for 90 days, closed to the team. Not on the live portal until the AI provider’s terms are agreed and TechVision has tested it.' },
      { audience: 'family', text: 'The Academy now begins with your monthly connection: a standing appointment in your name, scheduled for the year, with its agenda. Before each one, note what has moved, what has stalled and where you would like help. Afterwards, the notes written for you build into a record of your year, which your Mantle review rests on. Only you and your advisor see it, not the rest of your family.' },
      { audience: 'family', text: 'Your monthly connections appear in your calendar, and you are reminded the day before.' },
      { audience: 'team', text: 'Monthly connections: in a family’s Academy tab, the family’s advisor schedules each participant’s year (up to twelve, the same day and time each month) and can hand any of them to a colleague to run. Move one, set its agenda, read the participant’s preparation, and record it as held or missed, with progress (on track, some progress, stalled), notes the participant reads, next steps, development chosen and team-only notes. The Academy page lists the next five weeks across your families, and which are still to record.' },
      { audience: 'team', text: 'This week (menu, under More): the Monday meeting on one page, drawn rather than listed: an eight-week trend, this week against last, families by stage, time in stage against when a family is flagged, connections and giving strategies as rings, introductions as a funnel. Families by stage with the typical time in each, families longer than usual in a stage, monthly connections held, missed and still to record, lessons and Discovery answers this week, overdue family tasks, giving strategies and due diligence, partner introductions, trusted-partner requests, and for Ops the hours logged and not yet invoiced. Counts only; a family is named only to someone who can already open it. Stage moves are recorded from today, so time in stage grows more accurate from here. Pipeline and conversion follow with our own records (F3).' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Phone bottom bar',
    changes: [
      { audience: 'team', text: 'What’s new by email: on any day the portal changes, the team gets one email at the end of the day with every line released, marked with who sees it. No change that day, no email.' },
      { audience: 'charity', text: 'On a phone, the bar at the bottom now holds Overview, In person, Due diligence and Messages. Everything else is under More.' },
      { audience: 'partner', text: 'On a phone, the bar at the bottom now holds Overview, Joint plan, Introductions and Documents. The agreement is under More.' },
      { audience: 'team', text: 'Phones: the charity bottom bar showed all eight pages squeezed together with placeholder icons. Every portal now shows at most four places plus More, each with its own icon.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Charity profiles and impact reports',
    changes: [
      { audience: 'family', text: 'The charities you give to now show what they do, where they work and whether Entruvant has approved them.' },
      { audience: 'team', text: 'Charities: each has a profile (mission, registration, causes, regions, and a contact only the team sees), a checklist of the five documents the Giving team needs with the date each stops counting, and a message thread with the Giving team. The Giving team approves a charity and can pause the approval. Reminders go to the charity and the Giving team thirty days before a document lapses and on the day.' },
      { audience: 'team', text: 'Charity users now get bell notifications and emails: a gift arriving, a document reviewed or questioned, a message, approval, and lapsing documents. They never say which family.' },
      { audience: 'family', text: 'Give in person: ask to hand over a gift, visit or serve at a charity you give to. Our Giving team arranges it, and the charity learns your name only if you agree. Confirmed visits appear in your calendar.' },
      { audience: 'family', text: 'Impact reports: the charities you give to tell you what your giving achieved, in outcomes such as beds and meals, never money.' },
      { audience: 'charity', text: 'A profile for your charity: your mission, registration, website, causes and regions. Families who give to you read it; your contact details stay with you and our Giving team.' },
      { audience: 'charity', text: 'Due diligence is now a checklist of the documents our Giving team needs, with the date each stops counting. We remind you thirty days before a document lapses and on the day.' },
      { audience: 'charity', text: 'Messages: one private thread with our Giving team.' },
      { audience: 'charity', text: 'Notifications: the bell and an email tell you when a gift arrives, a document is reviewed or has a question, a message comes in, or your charity is approved. They never say which family.' },
      { audience: 'charity', text: 'Impact reports: tell the families who give to you what their giving achieved, in outcomes such as beds and meals rather than money. Our Giving team may ask for one by a date, and we remind you three days before.' },
      { audience: 'charity', text: 'In person: families who would like to hand over a gift, visit or serve with you. Our Giving team sends each request with the family’s agreement. Confirm a time, a place and what to do on arrival, or say you cannot host.' },
      { audience: 'team', text: 'Charities: the Giving team asks a charity for an impact report with a due date, and sends in-person requests on to the charity with a note. The charity confirms a time, place and arrival instructions, or says it cannot host. A daily job reminds charities of reports due and families of visits the next day.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Document folders and PDF viewer',
    changes: [
      { audience: 'family', text: 'Documents now has folders down the side, a search across everything, and a list of what is coming next on your journey.' },
      { audience: 'family', text: 'PDFs open inside the page, every page, on any device, with zoom and download.' },
      { audience: 'family', text: 'When your advisor updates a document, the earlier version is kept and you can still read it. You are told it was updated.' },
      { audience: 'team', text: 'Document centre per family: create, rename and remove folders (one level of subfolders), file any document including family uploads, revise a published document (the last version is kept and the readers told), and see each document’s access log.' },
      { audience: 'team', text: 'A family member sees a folder only when it holds something they may read, so a folder’s name never reaches someone it is not about.' },
      { audience: 'family', text: 'Travel: tell us how you would like to fly, where you are coming from, your room, food and allergies, and any access needs, from set choices. You see when it is being arranged and when it is booked. Only you and our operations team see it.' },
      { audience: 'team', text: 'Travel requests (Operations only): every person’s preferences in one list, new first. Mark each in hand or booked with a note, and the person is told. Advisors do not see travel details. Passport and membership numbers are never collected in the portal.' },
      { audience: 'family', text: 'Trusted partners: specialists we have met and checked, by area, with what families often ask them for. Ask for an introduction and we make it. If we have a commercial relationship with a firm, you see it before you ask, and nothing about your journey is passed on unless you tick that it may be.' },
      { audience: 'team', text: 'Trusted partners: introduction requests go to Operations and the family’s advisor, never to the family’s shared task board. Each records the disclosure wording the member saw. Operations keeps the directory and can hide a firm from families.' },
      { audience: 'family', text: 'Insights: our articles, read inside the portal, with the ones for where your family is picked out for you. Save any article for later.' },
      { audience: 'team', text: 'Insights: how many family members read and saved each article (counts only, never who). Operations chooses the featured article. Articles are copied from entruvant.com by a script, so the portal shows text only, never the website’s code.' },
      { audience: 'partner', text: 'Your partner portal now shows the opportunity, impact so far, a joint plan both teams can add to and tick off, the agreement in outline, and documents under both our names that you can print or save as PDF.' },
      { audience: 'family', text: 'Giving: a page for the charities you give to. See each gift and pledge as it arrives and is thanked, read the charities’ updates, and sign up for times to help in person. Each charity sees “A family giving through Entruvant” unless you choose to share your name.' },
      { audience: 'team', text: 'Charities: record gifts and pledges for your families (no amounts), and the Giving team and Operations review each charity’s due diligence documents. Charities now have their own portal: gifts received, thank-yous, updates to donors, a volunteer rota and document uploads. A charity never sees a family’s name unless the family names itself, and sees a volunteer’s name only when that person signs up.' },
      { audience: 'charity', text: 'Your charity portal opens: gifts and pledges from families giving through Entruvant (each shown as “A family giving through Entruvant” unless the family chooses to share its name), marking gifts received and thanked, updates to donor families, a volunteer rota, and a private place to upload due diligence documents for our Giving team.' },
      { audience: 'charity', text: 'Suggest a feature, reset your password and see what is new, all from the menu under your account.' },
      { audience: 'team', text: 'Partners (Sales and Operations edit, everyone reads): each partner’s opportunity, lead, joint plan, agreement outline and co-branded documents, with drafts the partner does not see. You are told when a partner adds to the plan.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Sharing personal documents',
    changes: [
      { audience: 'family', text: 'A document your advisor wrote for you alone can now be shared with your family, with one button, and taken back at any time. Your family is told you shared it.' },
      { audience: 'team', text: 'Documents: a personal document shows when its owner has shared it with the family; sharing and taking back appear in the access log. Only the person it is for can share it.' },
      { audience: 'team', text: 'Header: the menu now measures what fits and puts the rest under More, so no link is ever cut off at any width or zoom. Today’s tabs name who holds each role.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Build log update',
    changes: [
      { audience: 'team', text: 'Build log: the community and the admin console now show as live, with the release that put them there.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Community and admin console',
    titles: { family: 'Community' },
    changes: [
      { audience: 'family', text: 'The Entruvant community: a private place to share what you are learning with other Entruvant families, or with your own family only. Posts for all families are read by the team first, and you can post without your name. It appears in your menu once it opens.' },
      { audience: 'team', text: 'Community (menu): the families’ conversations and a queue of posts and replies waiting for the team, with Publish or Do not publish and an optional note to the writer. Anything a family reports is hidden again until one of you looks.' },
      { audience: 'team', text: 'Admin console (Ops, in the menu): families, people, partners and charities, the access log, the switch that opens the community to families, and the build log.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Month calendar and badges',
    changes: [
      { audience: 'family', text: 'The calendar now opens on the whole month. Move between months, choose a day to see what is on it, or switch back to the list.' },
      { audience: 'family', text: 'Badges: complete every lesson of an Academy course and its badge is yours to keep. They appear on your new profile, with a line about yourself in your own words.' },
      { audience: 'family', text: 'Your profile is seen by your family and your advisers only. You can choose to let other Entruvant families see your name, your line and your badges; never anything else.' },
      { audience: 'team', text: 'Calendar: a month view with families’ dates and unpublished events shown faintly, alongside the list.' },
      { audience: 'team', text: 'Family Academy tab: the badges each person has earned.' },
      { audience: 'team', text: 'Tabs across the portal (a family’s page, the admin console, sign-in, calendars and others) are now a simple underlined row instead of grey blocks.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Academy rebuilt, and the build log',
    titles: { family: 'Academy rebuilt' },
    changes: [
      { audience: 'family', text: 'The Academy, rebuilt: each course opens with what you will take away, then its lessons in sections, with a tick as you finish each one. Pick up where you left off from the Academy page.' },
      { audience: 'family', text: 'Videos play inside the portal. Knowledge checks show how you did straight away, and you can try again. Each lesson has its own resources, private notes only you can read, and a discussion for your family and your advisor.' },
      { audience: 'family', text: 'Your advisor can now reply to your assignments, and only you see the reply. Live sessions for a course appear on its page with a Join link, and each course you complete gives you a certificate to print or save.' },
      { audience: 'team', text: 'Academy course builder: sections, reorder and delete lessons, knowledge checks with a pass mark (answers stay on the server), resources, video from YouTube, Vimeo, Loom or Cloudflare Stream, outcomes and format per course, and live sessions for every family or one.' },
      { audience: 'team', text: 'Family Academy tab: assignments waiting for your feedback, the family’s discussion with a reply box, and progress with scores and last opened, per person. Nobody’s private notes are ever shown to you.' },
      { audience: 'team', text: 'Build log (Ops): every piece of work on the portal in detail, by day and time: what it does, how we know it works (database, live and app checks), its plan reference and the commits behind it. Filter by status and area, or search. In the menu and as a tab of the admin console.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Hours, and personal documents',
    titles: { family: 'Your plan, and personal documents' },
    changes: [
      { audience: 'family', text: 'Your plan: the time Entruvant sets aside for your family at each stage, from the first conversation to the Mantle. Open it from Home, under “You are here”.' },
      { audience: 'family', text: 'A document written for one of you, such as your own Discovery Report, is now seen only by you and your advisor, not the rest of your family.' },
      { audience: 'family', text: 'Dates now show correctly wherever you are: due dates and event dates were a day early west of London.' },
      { audience: 'team', text: 'Documents have a “For” choice: the whole family, or one member only. Discovery report drafts are set to the person they are about. Only that person is notified when you publish.' },
      { audience: 'team', text: 'Fixed: dates showed a day early in Canada, and “today” moved to tomorrow from 4pm Pacific (due dates, logging hours). Phones no longer scroll sideways.' },
      { audience: 'team', text: 'Hours tab on each family: the plan from the client journey (set out in one click, with the number of children), time logged against each line, billable or not, and what is not yet invoiced. The family sees the plan, never the log.' },
      { audience: 'team', text: 'Hours (menu, under More; Akash only): every family’s allocated and logged hours, what is ready to invoice, and “Mark invoiced” with the invoice number. Hours only; no rates are kept.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Discovery, Calendar and Leadership Pathway',
    changes: [
      { audience: 'family', text: 'Discovery: a hundred questions in ten areas, answered in your own words and at your own pace, before or instead of some of your conversations. Rate each area as it is today and where you would like it to be in a year. You choose who reads each answer.' },
      { audience: 'family', text: 'If your family is walking Business or Giving Discovery as well, each has its own ten areas, on its own tab.' },
      { audience: 'family', text: 'A calendar: gatherings we would be glad to see you at, evenings Entruvant hosts, and your own calls and dates. Each of you answers for yourself; you see your family’s answers, and only how many other Entruvant families are going, never which. Add any date to your own calendar, or add a family date for us to plan around.' },
      { audience: 'family', text: 'For families on the Business track, the Leadership Pathway now opens in the Academy at the Academy stage: Leadership Advantage, Executive Leadership Advantage and Leadership Mastery, seven courses each. Until then you can see what each program covers, and what participants say about it.' },
      { audience: 'team', text: 'Discovery tab on each family: choose its tracks (Family, Business, Giving), see each member’s ratings side by side and the answers they shared with you in report order, and start the report draft in the sample report’s structure.' },
      { audience: 'team', text: 'Calendar (menu, under More): Lawrence’s 2027–28 gatherings with tier, room, access, cost, who goes and notes. Nothing reaches families until you publish it, and families never see the notes. See who replied, by name; add a family’s call or meeting to their calendar.' },
      { audience: 'team', text: 'The Leadership Pathway in the Academy: 21 courses in three programs, shown only to Business-track families from the Academy stage.' },
      { audience: 'team', text: 'The staff menu fits on one line. Feature requests says when votes are hidden because they came from test families, instead of showing nothing.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Home page',
    changes: [
      { audience: 'family', text: 'A new Home: what is waiting for you, where you are on the journey, your advisers with their photographs and how to reach them, and the whole journey in pictures.' },
      { audience: 'team', text: 'Family Home rebuilt on the entruvant.com demonstration layout: to-dos with Done buttons, a “You are here” card, advisers with photos (Akash for platform and logistics), the photo journey, Academy, Giving and questions at a glance.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Roadmap votes and feature requests',
    shot: { src: 'img/changes/2026-12-09-votes.webp', alt: 'The roadmap with one item open: under “Would this help your family?”, a family member has asked for it and written why it matters to them.', caption: 'Asking for something on the roadmap, with a line on why.' },
    changes: [
      { audience: 'family', text: 'Open anything on the roadmap that is not built yet and tell us you would use it, with a line on why if you like. Only your family and the Entruvant team see your vote.' },
      { audience: 'family', text: 'A reminder the day before a task is due, and the day after if it is still open. Comments on tasks for the whole family now reach everyone in it.' },
      { audience: 'family', text: 'Something you wish the portal did? Suggest a feature from the menu, under your account. Only the Entruvant team reads it, and you will see our reply there.' },
      { audience: 'partner', text: 'Suggest a feature from the menu, under your account. Only the Entruvant team reads it, and you will see our reply there.' },
      { audience: 'team', text: 'Anyone can now suggest a feature (menu, under your account). Feature requests has a Suggestions tab: set a status, link a roadmap item and reply; the sender is told. Akash is alerted to each new one.' },
      { audience: 'team', text: 'Feature requests (in the menu, under your account): every roadmap vote, ranked by how many families asked, with who voted and why. Vote counts also show on the roadmap.' },
      { audience: 'team', text: 'Due-date alerts each morning (day before, day after if open; the setter hears about overdue ones). A family member’s comment now reaches their advisor even on a task someone else set.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Notifications',
    shot: { src: 'img/changes/2026-12-09-menu.webp', alt: 'The new menu: the portal’s sections in large serif type on deep navy, your account and your advisor on the right, and a photograph of a seedling held in two hands.', caption: 'The new menu, as a family sees it.' },
    changes: [
      { audience: 'family', text: 'A bell at the top of the portal shows when your advisor gives you a task, writes to you, comments, or publishes a document. Tap one to go straight there.' },
      { audience: 'family', text: 'If you have not seen something within ten minutes, we send one short email. It never says what it is or who it is from, and you can switch it off under Security.' },
      { audience: 'family', text: 'Your journey now shows every stage, with a photo and a short description, and a link to read more on our website.' },
      { audience: 'family', text: 'A new menu: every part of the portal on one quiet page, with your advisor’s name and a way to write to them.' },
      { audience: 'family', text: 'What’s new now reads as a timeline, newest first, with a picture of each change where it helps.' },
      { audience: 'team', text: 'New menu (replaces the wheel): all sections on one full-screen page, account pages set apart. The scrolling “Together, we…” text on the family Home is gone.' },
      { audience: 'team', text: 'The bell: tasks given to you, messages in your families’ threads, comments on your tasks, and documents published, each linking to the right place. Emails say only how many things are waiting, at most one an hour, after ten minutes unseen.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Journey cards and charts',
    changes: [
      { audience: 'family', text: 'Your journey as cards: tap a stage to open it. A fresh greeting each visit, charts for your ten areas and your giving split, and a quick way to reach your advisor, our LinkedIn and our website.' },
      { audience: 'family', text: 'So your advisor can help, we now record when you open the portal and which sections you use, never what you type or read. See it, and what we have recorded, under Security.' },
      { audience: 'team', text: 'Usage: on each family, a Usage tab shows when each person signed in and which sections they opened in the last 30 days; Today shows it for all your families. Only sections and times are kept, for 12 months; families are told on their Security page.' },
      { audience: 'partner', text: 'Cohort progress as a chart, and WhatsApp or email Heath straight from the overview.' },
      { audience: 'team', text: 'Delivery: Heath’s calls today, and everyone else’s, live from HubSpot. Calls show once Heath’s Google Calendar is connected to HubSpot.' },
      { audience: 'team', text: 'Status badges everywhere (active, invited, due diligence pending, two-step off, last online), with a gentle pulse while something is live.' },
      { audience: 'team', text: 'Charts that draw themselves on Today and in Giving; What’s new as expanding cards; the phone menu is now a wheel.' },
    ],
  },
  {
    date: '2026-12-08',
    title: 'New task button and stage names',
    titles: { family: 'Journey stage names' },
    changes: [
      { audience: 'team', text: 'New task, from the + button top right, from ⌘K, or press c on Tasks: one form to give a task to a colleague, to someone in a family, or to the whole family, with details, a due date and a priority.' },
      { audience: 'team', text: 'Team-only tasks (🔒): about a family, but never shown to them, with comments kept inside the team. A task with no family is always team-only. A colleague you give a task to sees that task and the family’s name, nothing else of the family.' },
      { audience: 'team', text: 'Tasks page: “Mine” shows what is on your plate, and a filter for team tasks.' },
      { audience: 'team', text: 'Families see a task only once they reach its stage: each stage is paid for before it begins. Prepare a later stage’s tasks in advance from New task (Stage); they show ⏳ until the family gets there.' },
      { audience: 'team', text: 'Stage names and descriptions now match entruvant.com: Legacy Snapshot (start here), 1 Discovery, 2 Cornerstone, Blueprint, 3 Academy, 4 The Mantle, and the Cadence from year two.' },
      { audience: 'family', text: 'Your journey now uses the same words as entruvant.com, and your tasks show only the stage you are in and the ones before it.' },
    ],
  },
  {
    date: '2026-12-08',
    title: 'Lists, search and shortcuts',
    changes: [
      { audience: 'team', text: 'Families, Tasks, Inbox and Pipeline are now compact lists. Click a row to open it in a side panel without leaving the page; double-click (or Open family) for the full page.' },
      { audience: 'team', text: 'Press ⌘K (Ctrl+K on Windows), or the magnifying glass top right, to jump to any family, a family’s messages, tasks or giving, or any page. “g” then a letter jumps too: g h Today, g f Families, g t Tasks, g i Inbox, g g Giving, g p Pipeline.' },
      { audience: 'team', text: 'Keyboard: j and k (or arrows) move, Enter opens, Esc closes; c adds a family on Families. Tick tasks done straight from the Tasks list. The Inbox shows the conversation beside the list on wide screens.' },
    ],
  },
  {
    date: '2026-12-08',
    title: 'Roadmap',
    changes: [
      { audience: 'family', text: 'A Roadmap page: what we are building for families now, next and later. Open any item to read more.' },
      { audience: 'partner', text: 'A Roadmap page: what is coming for partners, now, next and later.' },
      { audience: 'team', text: 'Roadmap with list and board views, filters by who it affects, a detail panel, and keyboard shortcuts (j and k to move, Enter to open, Esc to close). Families and partners see only their items, reworded for them, with no dates.' },
      { audience: 'team', text: 'On desktop, Team, Roadmap, What’s new, Security and Sign out now sit in your account menu (your name, top right).' },
    ],
  },
  {
    date: '2026-12-08',
    title: 'Giving page and phone layout',
    changes: [
      { audience: 'family', text: 'A new Giving page. When your Giving advisor shares a draft of your family’s Giving Strategy, you can read it, comment, suggest a different split, and tell us whether you are happy with it.' },
      { audience: 'family', text: 'Ask Entruvant to look into an organisation before you give (due diligence), and follow its progress from request to report. You choose whether your family sees the request or only you do.' },
      { audience: 'family', text: 'The portal now works properly on a phone: a tab bar at the bottom for the main pages, and a menu for everything else.' },
      { audience: 'partner', text: 'The portal now works properly on a phone.' },
      { audience: 'team', text: 'Giving workspace on every family’s page (Giving tab) and a Giving page for the whole team: write drafts, preview them as the family sees them, share, make final and start new versions. Drafts are never visible to the family.' },
      { audience: 'team', text: 'Each family has a Giving advisor (Lawrence by default). They see the family’s giving work and members’ names only, nothing else. The family’s advisor can change or remove them.' },
      { audience: 'team', text: 'Due diligence requests arrive on Today’s Giving tab and the Giving page, with stages, findings and your view for the family.' },
      { audience: 'team', text: 'Phone layout for the console: bottom tab bar (Today, Families, Tasks, Inbox, More), tables shown as cards, tabs you swipe sideways.' },
      { audience: 'team', text: 'This What’s new page. Families and partners see only the changes that affect them.' },
    ],
  },
  {
    date: '2026-12-08',
    title: 'Task board and role home pages',
    titles: { family: 'Task board' },
    changes: [
      { audience: 'family', text: 'Tasks now have a board and a list. Move tasks between To do, In progress and Done, tick off checklists, and comment on a task with your family and advisor.' },
      { audience: 'team', text: 'Today page for each role: Delivery, Sales & Relationships, Giving, and Ops & Tech. Anyone can open any role’s view.' },
      { audience: 'team', text: 'Inbox across all your families, Tasks across all your families (overdue, this week, open), and a Team page showing roles and two-step status.' },
      { audience: 'team', text: 'Fixed: advisors could not add a new family.' },
    ],
  },
  {
    date: '2026-12-08',
    title: 'HubSpot pipeline',
    changes: [
      { audience: 'team', text: 'Pipeline page showing every HubSpot pipeline live. Click a deal to see everything HubSpot holds about it, its people and activity, without leaving the portal.' },
      { audience: 'team', text: '“Send access” on a deal is built but switched off, so nobody can send an invitation by mistake.' },
      { audience: 'team', text: 'Families and journey stages are kept in step with HubSpot automatically. Names, emails and stages only: never answers, documents or messages. Test families are never sent.' },
    ],
  },
  {
    date: '2026-12-08',
    title: 'Password reset, two-step and your data',
    changes: [
      { audience: 'family', text: 'Reset your password from the sign-in page, and turn on two-step verification under Security for extra protection.' },
      { audience: 'family', text: 'Download everything the portal holds about you, or ask for it to be deleted, from Security.' },
      { audience: 'family', text: 'Each answer can be kept to yourself, shared with your advisor, or shared with your family.' },
      { audience: 'team', text: 'Two-step verification is required for all staff before any family information can be seen.' },
      { audience: 'partner', text: 'Reset your password from the sign-in page, and turn on two-step verification under Security.' },
    ],
  },
  {
    date: '2026-12-08',
    title: 'First release',
    changes: [
      { audience: 'family', text: 'Your family’s portal: your journey, tasks, the Academy, your fifteen questions, your ten areas, documents and messages with your advisor.' },
      { audience: 'partner', text: 'Your partner portal: the families you introduced and the stage each is at, cohort totals, and a way to introduce new families. You never see what a family says.' },
      { audience: 'team', text: 'Advisor console with families, answers, documents, tasks, Academy progress, messages and an activity log every family can see.' },
    ],
  },
];
