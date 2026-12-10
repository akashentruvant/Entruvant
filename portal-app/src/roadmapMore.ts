// More about each roadmap item, shown when a card is opened.
// The team sees `team`; families and partners see only their own block, which
// must read as a description, never a promise: no dates, targets or owners.
// Keep in step with PLAN.md, like src/roadmap.ts.

export interface MoreTeam {
  /** What it does, one line each. */
  what: string[];
  /** Why we are building it. */
  why?: string;
  /** What is still to do. */
  left?: string[];
  /** Other roadmap items this waits on. */
  needs?: string[];
  /** Where it is in the code or database: migrations, functions, PLAN refs. */
  ref?: string;
  /** Where to see it in the portal. */
  open?: string;
}
export interface MoreOutside {
  what: string[];
  why?: string;
  open?: string;
}
export interface More { team: MoreTeam; family?: MoreOutside; partner?: MoreOutside }

export const MORE: Record<string, More> = {
  // ---------------- A
  A1: { team: { what: ['One account per person, each with a team role: Ops, Sales, Delivery or Giving.', 'Roles decide the desk each person lands on and what they can change.'], why: 'Everything else rests on knowing who is signed in and what they may see.', open: '/advisor/team' } },
  A3: {
    team: { what: ['A one-hour link by email from the sign-in page.', 'Resetting signs the person out everywhere else.', 'Every reset is written to the access log.'], why: 'Families should never need to ring us to get back in.' },
    family: { what: ['Ask for a link from the sign-in page; it works for one hour.', 'Setting a new password signs you out on every other device.'], why: 'You can get back in on your own, at any hour.' },
    partner: { what: ['Ask for a link from the sign-in page; it works for one hour.', 'Setting a new password signs you out on every other device.'] },
  },
  A4: {
    team: { what: ['A code from an authenticator app at every sign-in.', 'Required for every member of staff; offered to families and partners.', 'Enforced by the database, so a page cannot skip it.'], why: 'Staff accounts can read every family; a password alone is not enough.', open: '/security' },
    family: { what: ['Turn it on under Security with any authenticator app.', 'After that, signing in asks for a six-digit code from your phone.'], why: 'Even if someone learns your password, they cannot sign in as you.', open: '/security' },
  },
  A5: { team: { what: ['Sign in with a Google or Microsoft account instead of a password.'], why: 'Parked: two-step verification and email sign-in cover what families need for now.', left: ['If picked up again: match the account to the invited email, never create one.'] } },
  A7: { team: { what: ['A second database, built from the migrations alone.', 'Live checks run against it unless told otherwise.', 'Proves the code, not hand edits, describes the database.'], why: 'Nothing is tried out on real families first.', ref: 'scripts/test-live.sh, scripts/apply-migrations.py' } },
  A8: {
    team: { what: ['A family member downloads everything we hold about them in one file.', 'A deletion request goes to their advisor to act on.', 'The access log is kept for seven years whatever is deleted.'], why: 'Data protection law, and families should feel the information is theirs.', open: '/security' },
    family: { what: ['Download everything we hold about you, in one file, from Security.', 'Ask for your information to be deleted; your advisor takes it from there.'], why: 'What you tell us stays yours.', open: '/security' },
  },
  A9: { team: { what: ['Move the code from a personal GitHub account to one Entruvant owns.', 'Give TechVision access there, not to anyone’s own account.'], why: 'The firm must own its code before an outside firm works on it.', left: ['Create the organisation, transfer the repository, update Cloudflare.'] } },

  // ---------------- B
  B1: {
    team: { what: ['A board and a list for every family, shared with them.', 'Status, priority, due date, checklist, notes and comments on each task.', 'One list across all your families, with filters, for the team.', 'Ops can add a task for any family; others for the families they advise.'], why: 'Work with a family needs one place both sides can see, not email threads.', ref: 'Migration 0055 (Ops tasks for any family)', open: '/advisor/tasks' },
    family: { what: ['Every task between your family and your advisor in one place.', 'See it as a board or a list; tick off checklists; comment on any task.', 'Only your family and the Entruvant team see your tasks.'], why: 'You always know what is waiting and who is doing it.', open: '/family/tasks' },
  },
  B2: {
    team: { what: ['A Giving Strategy in draft, shared and final versions.', 'The family comments, reviews and suggests how giving is split, by share, never amounts.', 'Due diligence requests go to the Giving advisor.', 'Downloadable as a PDF.'], why: 'The strategy is the centre of Lawrence’s work; families should read it where they work with us.', open: '/advisor/giving' },
    family: { what: ['Read your Giving Strategy as it develops, and comment on it.', 'Suggest how your giving is split between causes.', 'Ask us to look into an organisation before you give.', 'Download it as a PDF.'], why: 'Your giving reflects your values; you shape it with us rather than receive it.', open: '/family/giving' },
  },
  'B2.8': {
    team: { what: ['A giving thread in each journey stage: Overview, Discovery 1 and 2, Cornerstone presentation, Blueprint strategy, Cadence, Mantle.', 'Each stage says what the family does on giving and what the advisor prepares.'], why: 'Giving should run through the journey, not sit beside it.', left: ['Team to agree Lawrence’s critical path.', 'Then the stage content and tasks.'] },
    family: { what: ['Each stage of your journey includes the giving conversations that belong there.'], why: 'Giving becomes part of how your family plans, not an extra meeting.' },
  },
  'B2.9': {
    team: { what: ['Giving questions per family member, each with a sharing level.', 'The advisor’s summary goes back to the member to correct before anyone else reads it.', '“No attribution” answers feed the Cornerstone presentation without names.'], why: 'People speak more freely about giving when they control who hears it.', left: ['Question list from Lawrence.', 'Summary and correction flow.'], needs: ['B2.8', 'B23'] },
    family: { what: ['Answer giving questions privately, at your own pace.', 'Read our summary of what you said and correct it before anyone else sees it.', 'Choose for each answer whether it is shared, shared without your name, or kept private.'], why: 'Your views are heard as you meant them.' },
  },
  'B2.10': {
    team: { what: ['A short giving checklist each family rates at Cadence, each quarter or half-year.', 'Ratings kept over time, like the ten areas.'], why: 'Shows whether the strategy is being lived, not just written.', needs: ['B2.8', 'B5'] },
    family: { what: ['A short check-in on your giving every quarter or half-year.', 'See how it has moved since you started.'] },
  },
  B3: {
    team: { what: ['Courses in sections, with video that resumes where you stopped.', 'Knowledge checks, live sessions and certificates.', 'A badge for every course finished, on the member’s profile.', 'A course builder and progress review for the team.'], why: 'The Academy carries the teaching between meetings.', ref: 'Migration 0027', open: '/advisor/academy' },
    family: { what: ['Videos that pick up where you stopped, on any device.', 'Short knowledge checks to make the ideas stick.', 'Live sessions you can join from the course.', 'A certificate and badge for each course you finish.'], why: 'Learn at your own pace, between our meetings.', open: '/family/academy' },
  },
  B4: {
    team: { what: ['Folders and subfolders per family, with search.', 'Earlier versions kept on every upload.', 'A PDF viewer, and print to PDF for portal documents.', 'Personal documents shared with the family only when the owner chooses.'], why: 'Families should not need a separate file share for what we produce together.', open: '/advisor/families' },
    family: { what: ['Your family’s documents in folders, with search.', 'Earlier versions kept whenever a document is updated.', 'Read any document in the portal or download it as a PDF.', 'Keep a document to yourself, or share it with your family.'], open: '/family/documents' },
  },
  B5: {
    team: { what: ['Every ten-areas check-in kept, not overwritten.', 'First and latest side by side; which areas moved most.', 'Whether the hopes set a year ago were reached.', 'A chart per area; sliders save as they move.'], why: 'The journey should show change over years, which a single score cannot.', left: ['Apply migration 0053 to TEST, then live.', 'Release.'], ref: 'Migration 0053 (rating history)' },
    family: { what: ['Every check-in on your ten areas is kept.', 'See how each area has moved since you began.', 'See whether you reached what you hoped for a year ago.', 'Only you and your advisers see your ratings.'], why: 'Progress is easier to see over years than week to week.', open: '/family/areas' },
  },
  B6: {
    team: { what: ['A bell with everything that needs you, across the portal.', 'Email alerts that say something happened, never what.'], why: 'People act on what reaches them; emails must never carry private content.' },
    family: { what: ['A bell in the portal when something needs you.', 'An email to say there is something new; the detail stays in the portal.'], why: 'Nothing private ever sits in your inbox.' },
    partner: { what: ['A heads-up when an introduction moves on.', 'Emails say there is something new; the detail stays in the portal.'] },
  },
  B7: {
    team: { what: ['One calendar per family: gatherings, Entruvant events and the family’s own dates.', 'A month view and a list.', 'Add any event to your own calendar.'], why: 'Families plan around dates; ours should sit beside theirs.', open: '/advisor/calendar' },
    family: { what: ['Your sessions, gatherings and Entruvant events in one calendar.', 'Add your own family dates.', 'Add any event to your own calendar in one tap.'], open: '/family/calendar' },
  },
  B8: { team: { what: ['Needs attention: staff without two-step, open deletion requests against the one-month limit, invitations not taken up, families nobody has signed in to, what is waiting.', 'Families: move to another advisor or stage; delete test families.', 'People: set team roles, name the expenses deputy, see two-step and last sign-in, switch accounts off and on, download.', 'Partners and charities; the Community switch.', 'The access log by dates, by person and family, with a download; the build log.'], why: 'The team runs the portal without asking a developer, and the Ops lead sees what needs doing first.', left: ['Apply migration 0057 to TEST, then live.', 'Invite a new member of staff from the console (needs send access).'], ref: 'Migrations 0017, 0057', open: '/advisor/admin' } },
  B9: {
    team: { what: ['A desk per role on This week: Ops, Sales, Delivery and Giving.', 'Headline figures and a ranked Do next for each desk.', 'Families see their week at a glance.'], why: 'Each person should open the portal and know what to do first.', left: ['Heath, Bob and Lawrence to confirm their desk defaults.'], open: '/advisor/today' },
    family: { what: ['What is next, what is new and who is waiting on you, on one page.'], why: 'You can see where things stand in a minute.', open: '/family' },
  },
  B10: {
    team: { what: ['A phone layout for every page.', 'No page scrolls sideways; tables of figures line up in columns.', 'Buttons line up with their fields.'], why: 'Most families will open the portal on a phone first.', left: ['Our own WCAG 2.1 AA pass.', 'Install to the home screen like an app.', 'Check on a real iPhone (Safari) before release.'], needs: ['E11'] },
    family: { what: ['Every page laid out for your phone.', 'Next: add the portal to your home screen like an app.'] },
    partner: { what: ['Every page laid out for your phone.', 'Next: add the portal to your home screen.'] },
  },
  B11: {
    team: { what: ['What’s new: each release, worded for each audience.', 'This roadmap: families and partners see only their items, without dates.'], why: 'People trust a portal that tells them what changed and what is coming.', ref: 'src/changelog.ts, src/roadmap.ts' },
    family: { what: ['See what has changed in the portal for your family.', 'See what we are working on and what comes next.'], open: '/updates' },
    partner: { what: ['See what has changed for partners, and what is planned.'], open: '/updates' },
  },
  B18: {
    team: { what: ['Family members open an item not yet built and say they would use it.', 'An optional line on why.', 'The team sees every vote with the family’s name; families see only their own family’s.'], why: 'Families’ votes help decide what we build next.', open: '/advisor/requests' },
    family: { what: ['Open anything not yet built and tell us you would use it.', 'Add a line on why it matters, if you like.', 'Change or take back your vote at any time.'], why: 'It helps us decide what to build first. Other families never see your vote.' },
  },
  B19: {
    team: { what: ['All twelve questions in one list, marked Open or Answered.', 'Three ways to share each answer: private; the point without my name (the advisor paraphrases); my own words to chosen family members.'], why: 'Families say more when they decide exactly who reads it.', left: ['Build the three sharing levels into the answer screen.', 'Advisor paraphrase step.'] },
    family: { what: ['A list of all twelve questions, showing which you have answered and which are still open.', 'Private: only you and your advisor read it.', 'The point, without your name: your advisor puts it in their own words for the family.', 'Your own words: shared with the family members you choose, and no one else.', 'Change your choice on any answer at any time.'], why: 'You decide exactly how far each answer goes.' },
  },
  B20: {
    team: { what: ['The seven stages in full, with what each involves.', 'What the family has already done in each stage.'], why: 'Families should see the whole road, not just the next step.' },
    family: { what: ['Every stage of your journey, what it involves and what you have already done.'], open: '/family/journey' },
  },
  B22: {
    team: { what: ['A profile for every person: family, team, partners.', 'A photo kept in private storage, removable at any time.', 'Each person chooses what to share on it.'], why: 'People engage more when they can see who they are working with.', open: '/profile' },
    family: { what: ['Add a photo and a few lines about yourself, if you would like.', 'Choose what others see; remove it at any time.'], open: '/family/profile' },
  },
  B23: {
    team: { what: ['Family, Business and Giving Discovery: 100 questions each, in ten areas.', 'A sharing choice on every answer.', 'Progress per member for the advisor.'], why: 'Discovery is where we learn what a family values; it should be thorough and private.', open: '/advisor/families' },
    family: { what: ['Three Discovery tracks: Family, Business and Giving.', 'Answer at your own pace; it saves as you go.', 'Choose who reads each answer.'], open: '/family/discovery' },
  },
  B23F: {
    team: { what: ['Write a form once; send it to a whole family or chosen members.', 'Answers save as they are typed and are kept.', 'Export answers for the file.'], why: 'Replaces questionnaires sent as attachments.', open: '/advisor/forms' },
    family: { what: ['Short forms from your advisor, inside the portal.', 'Your answers save as you go; finish when it suits you.'], open: '/family/forms' },
  },
  B24: {
    team: { what: ['Each family’s plan of hours by stage.', 'Timer, day view, weekly timesheets and approvals.', 'Time off, utilisation, forecast, bookings and invoice drafts (hours only).', 'Ops tabs: budgets, people, approvals and sales time.'], why: 'We need to know what a family costs us in time before we can price well.', left: ['Release the Ops tabs.', 'Amounts come with Finance (G).'], ref: 'Migration 0054 (sales time)', open: '/advisor/hours' },
    family: { what: ['See the hours set aside for each part of your journey.', 'See how much has been used so far.'], why: 'You can see the care going into your family’s work.' },
  },
  B28: {
    team: { what: ['A month grid on family and team calendars, with each day’s events below.'], open: '/advisor/calendar' },
    family: { what: ['See the month at a glance; tap a day for its events.'], open: '/family/calendar' },
  },
  B29: {
    team: { what: ['A badge for every course finished.', 'A short profile per family member, showing their badges.'], open: '/advisor/academy' },
    family: { what: ['A badge for every course you finish, kept on your profile.'], open: '/family/academy' },
  },
  B30: {
    team: { what: ['A form per person per trip, with set choices.', 'Ops sees everyone’s preferences for a gathering in one place.', 'Never passport details.'], why: 'Gatherings run smoothly when preferences are asked once and kept.', open: '/advisor/travel' },
    family: { what: ['Tell us once how you like to travel for each gathering.', 'We never ask for passport details in the portal.'], open: '/family/travel' },
  },
  B31: {
    team: { what: ['Families rate courses, documents and each stage once finished.', 'Anyone rates the portal.', 'A Feedback inbox for the team.'], why: 'We hear early when something is not landing.', left: ['Agree who clears the Feedback inbox each week.'], ref: 'Migration 0052', open: '/advisor/feedback' },
    family: { what: ['Rate courses, documents and each stage of your journey once it is finished.', 'Only your advisor and our Operations lead read what you write.'], why: 'We would rather hear it from you than guess.' },
    partner: { what: ['Rate the portal from the Suggest a feature page.'], open: '/suggest' },
  },
  B32: { team: { what: ['Log sales time against a prospect and a step: research, outreach, meeting, proposal, follow-up, admin.', 'Time to convert: hours and weeks from first contact to joining.', 'HubSpot tasks, meetings and key dates on the Sales desk, read live and never stored.', 'Ops can give a task to any family.'], why: 'We need to know what it costs to win a family, not only to serve one.', left: ['HubSpot key needs the tasks read scope.', 'Choose which HubSpot fields hold birthdays and anniversaries.'], needs: ['F2'], ref: 'Migrations 0054, 0055; function hubspot-reminders', open: '/advisor/time' } },
  B34: {
    team: { what: ['A guide for families, partners, charities and the team, inside the portal.', 'Search across every page, contents for each page, previous and next.', 'Each person sees only their own guide; the team reads them all, to help the people they serve.'], why: 'Fewer "where do I find" questions, and one place to send new staff.', left: ['Read each guide through and correct anything that has changed.', 'Add a page whenever a feature ships.'], ref: 'src/docs/content.ts', open: '/docs' },
    family: { what: ['A guide to every part of your portal: signing in, your journey, tasks, documents, messages, giving and more.', 'Search for any word, or browse by topic.'], why: 'Answers to how things work, whenever you need them.', open: '/docs' },
    partner: { what: ['A guide to your partner portal, with search.'], why: 'Answers to how things work, whenever you need them.', open: '/docs' },
  },

  // ---------------- C
  C1: {
    team: { what: ['An assistant on every page that answers from portal data first.', 'It reads only what the signed-in person may see.', 'AI only as a fallback, and only when switched on.'], why: 'Families should be able to ask where something is, or what comes next, at any hour.', left: ['Zero retention agreed (C2).', 'TechVision’s adversarial test (E2).', 'Then switch on for a first family.'], needs: ['C2', 'C3', 'E2'] },
    family: { what: ['Ask questions about your journey, documents and tasks.', 'It only ever sees what you can already see.', 'It will not be switched on until independent security checks are done.'], why: 'Answers when you need them, without waiting for a reply.' },
  },
  C2: { team: { what: ['An AI provider that neither trains on nor keeps what families write.'], why: 'Families’ words must never leave our control.', left: ['Sign the zero-retention agreement with Anthropic.'] } },
  C3: { team: { what: ['Every assistant answer logged for 90 days.', 'Read-only tools; it cannot change anything.', 'Limits per round and per day.'], why: 'If anything goes wrong we can see exactly what was asked and answered.', left: ['TechVision to test (E2).'], needs: ['E2'] } },

  // ---------------- D
  D1: {
    team: { what: ['Opportunity and cohorts per partner.', 'A joint plan with shared tasks.', 'Impact reporting and co-branded documents.', 'An outline of the agreement.'], why: 'Partners send families; they should see the relationship working.', open: '/advisor/partners' },
    partner: { what: ['Your cohorts and the families you have introduced, in one place.', 'A joint plan with shared tasks.', 'Impact reporting and co-branded materials.'], open: '/partner' },
  },
  D2: {
    team: { what: ['Each charity has its own portal.', 'Gifts recorded without amounts.', 'Volunteer rota, due diligence documents, updates and reports to donors.', 'Families stay anonymous unless they choose to be named.'], why: 'Families should hear what their giving achieves, on their own terms.', open: '/advisor/charities' },
    family: { what: ['Updates and reports from the organisations you support.', 'You choose whether a charity knows your name.'], open: '/family/giving/charities' },
  },
  D3: {
    team: { what: ['Forum, groups, family-only posts and gatherings.', 'Moderation tools for the team.', 'Switched off for families from the admin console.'], why: 'Families value meeting others on the same path.', left: ['Decide who moderates, and how often.', 'Then switch on for families.'] },
    family: { what: ['Meet other Entruvant families: groups, gatherings and conversations.', 'Family-only spaces for your own household.', 'Moderated by the Entruvant team.'] },
  },
  D4: {
    team: { what: ['entruvant.com articles inside the portal.', 'Featured pieces, picks by journey stage, and saved articles.'], open: '/advisor/insights' },
    family: { what: ['Our articles on legacy, succession and stewardship, inside the portal.', 'The ones that fit your stage are picked out for you.', 'Save articles to read later.'], open: '/family/insights' },
  },
  D5: {
    team: { what: ['Vetted firms by category, from cyber security to tax.', 'A request goes to Ops and the family’s advisor.', 'Any commercial relationship disclosed before an introduction.'], why: 'Families ask us who to trust; we should answer with firms we have checked.', open: '/advisor/specialists' },
    family: { what: ['Firms we have met and checked, by category.', 'Ask us for an introduction; we tell you about any commercial relationship first.', 'Nothing about you is shared without your say.'], open: '/family/specialists' },
  },

  // ---------------- E
  E1: { team: { what: ['An outside firm tries to break in, as an attacker would.', 'Criticals fixed in 7 days, highs in 30.'], why: 'No real family signs in before an independent test.', needs: ['A9'] } },
  E2: { team: { what: ['Review of every database rule and server function.', 'An adversarial test of the assistant.'], why: 'The database rules are what keep one family from another; they need a second pair of eyes.', needs: ['A9'] } },
  E3: { team: { what: ['Extra encryption for answers, ratings and anything sensitive.', 'Keys rotated on a schedule.'], why: 'If the database were ever copied, the most private answers would still be unreadable.' } },
  E5: { team: { what: ['Supabase Pro with point-in-time recovery.', 'A restore tested every quarter.', 'A status page.'], why: 'A backup only counts once we have restored from it.' } },
  E8: {
    team: { what: ['Passkeys (built, waiting on Supabase support).', 'See and end your sessions; alerts on new devices.', 'Step-up checks before sensitive actions.'], why: 'Lets families see and control where they are signed in.' },
    family: { what: ['See every device you are signed in on, and sign out of any.', 'An alert when you sign in on a new device.', 'Sign in with a passkey instead of a password.'] },
  },
  E11: { team: { what: ['An independent WCAG 2.1 AA audit.'], why: 'Some family members will rely on screen readers or larger text.', needs: ['B10'] } },

  // ---------------- F
  F1: { team: { what: ['The HubSpot pipeline as a board, live.', 'A deal page with contacts and stage.', 'Only names, emails and stages are read.'], open: '/advisor/hubspot' } },
  F2: { team: { what: ['Move a deal’s stage from the portal.', 'Add notes, log calls and meetings, create tasks.', 'Edit key fields.'], why: 'Heath should work in one place, not two.', left: ['HubSpot key with write scopes.', 'Decide which fields the portal may change.'] } },
  F3: { team: { what: ['People, organisations and deals kept in our own database.', 'Synced both ways with HubSpot.', 'Search across everything.'], why: 'The first step to not depending on HubSpot.', needs: ['F2'] } },
  F4: { team: { what: ['One timeline per family: CRM activity, journey, partners, charities and introductions.'], why: 'Anyone picking up a family sees the whole relationship.', needs: ['F3'] } },
  F5: { team: { what: ['Keep HubSpot, move to the free tier, or keep it for email only.'], why: 'HubSpot costs money every month; our own CRM may cover daily work.', needs: ['F2', 'F3', 'F4'] } },
  F8: { team: { what: ['One page for the team each Monday.', 'Pipeline and conversion; families by stage and time in stage.', 'Families that look stuck; Academy and Discovery progress.', 'Giving activity and charity readiness, in counts only.'], why: 'One honest picture of the firm each week.', left: ['Numbers from Heath, Bob and Lawrence’s answers (question A5).', 'Anything beyond the pipeline needs F3.'], needs: ['F3'], open: '/advisor/dashboard' } },

  // ---------------- G
  G1: {
    team: { what: ['A quote built from the rate card: stages, hours, fixed or hourly, discounts by line or on the whole.', 'Duplicate as a new version to compare; send to chosen family members.', 'Discounts above the Sales limit need Operations to agree.', 'Accepting sets up the plan, each line\u2019s rate and a budget for each stage.'], why: 'Quotes today live in spreadsheets; acceptance should set everything up.', left: ['Apply the finance changes to TEST, then live.', 'Standard journey prices agreed (the rate card holds demo prices).', 'Placeholders by role when nobody is named yet; bookings from acceptance.'], needs: ['G2'], ref: 'Migration 0058 (finance)', open: '/advisor/quotes' },
    family: { what: ['Read your proposal in the portal.', 'Ask questions about it and accept it in one place.'] },
  },
  G2: { team: { what: ['Standard services and prices kept once.', 'Operations edits them; Sales reads them when quoting.', 'Changing a price never changes a quote already made.'], left: ['Apply the finance changes to TEST, then live.', 'Real prices entered.'], ref: 'Migration 0058 (finance)', open: '/advisor/finance?tab=rates' } },
  G3: { team: { what: ['A budget per stage from the accepted proposal.', 'Operations told once at the warning level.', 'A cap refuses more billable time, except from Operations.', 'Each plan line charged as fixed, hourly or included.'], left: ['Apply the finance changes to TEST, then live.'], ref: 'Migration 0058 (finance)', open: '/advisor/finance?tab=budgets' } },
  G4: { team: { what: ['Each person\u2019s cost an hour from a date, with overtime.', 'Overheads by month.', 'Profit and margin by month, family and stage.'], left: ['Apply the finance changes to TEST, then live.', 'Real cost rates and overheads entered.'], ref: 'Migration 0058 (finance)', open: '/advisor/finance' } },
  G5: { team: { what: ['Any member of staff claims back what they spent: amount, currency, what for, where, and a family if it was for one.', 'A photo or PDF of the receipt, or a reason there is none; mileage worked out at 45p a mile.', 'Operations approves or sends back with a reason, then marks claims paid with a payment reference.', 'Nobody decides their own claim; amounts are seen by the claimant and Operations only.', 'CSV download for the accounts.'], why: 'Claims by email and spreadsheet get lost; this keeps the receipt, the decision and the payment together.', left: ['Apply migration 0056 to TEST, then live.', 'A second Operations lead, so Akash\u2019s own claims can be approved.', 'Approval limits by amount (G8); recharging a family (G3, G6); sending to the accounts system (G7).'], needs: ['G8'], ref: 'Migration 0056 (expenses, receipts store)', open: '/advisor/expenses' } },
  G6: { team: { what: ['Revenue counted as work is done: hourly at its rate, fixed fees by share of hours.', 'Agreed revenue forecast over six months, spread by booked time.', 'Proposals waiting listed apart.'], left: ['Apply the finance changes to TEST, then live.', 'Deals from the pipeline in the forecast.'], ref: 'Migration 0058 (finance)', open: '/advisor/finance?tab=forecast' } },
  G7: { team: { what: ['Invoice drafts carry amounts: time at line rates, fixed-fee instalments, other charges, VAT.', 'A due date, marking paid, and a file for the accounts system.'], left: ['Apply the finance changes to TEST, then live.', 'Choose the accounts system, then send invoices to it and bring payments back.'], ref: 'Migration 0058 (finance)', open: '/advisor/hours' } },
  G8: { team: { what: ['Invoice only approved timesheet weeks (optional).', 'A receipt above a set amount; a note to approve claims above a set amount.', 'The Sales discount limit.', 'Nobody approves their own time or expenses.'], left: ['Apply the finance changes to TEST, then live.', 'A second Operations lead for the Ops lead\u2019s own claims.'], ref: 'Migration 0058 (finance)', open: '/advisor/finance?tab=policies' } },
};
