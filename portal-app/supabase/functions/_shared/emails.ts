// Portal emails. Plain functions with no dependencies, so the same code runs in a
// Supabase Edge Function (Deno), in Node, and to generate the Resend dashboard templates
// (scripts/resend-templates.mjs). One design, three uses.
//
// Privacy rule for every email: say THAT something happened, never WHAT.
// No answers, message text or document contents ever go into an inbox.

const NAVY = '#0C2C55';
const GOLD = '#C8871F';
const INK = '#1F2A37';
const MUTE = '#5A6472';
const LOGO = 'https://portal.entruvant.com/email-logo.png';

export interface Email {
  subject: string;
  html: string;
  text: string;
}

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// Everything below takes strings that are already safe to place in HTML:
// either escaped values, or Resend placeholders such as {{{FAMILY_NAME}}}.

function layout(o: { preheader: string; heading: string; paras: string[]; cta?: { label: string; url: string }; steps?: { title: string; steps: string[] }; sign?: string[]; after?: string[]; why: string }): string {
  const p = (t: string) => `<p style="margin:0 0 16px;font:16px/1.55 Georgia,serif;color:${INK}">${t}</p>`;
  const small = (t: string) => `<p style="margin:0 0 8px;font:13px/1.5 Arial,sans-serif;color:${MUTE}">${t}</p>`;
  return `<!doctype html><html><body style="margin:0;background:#FCFAF6">
<span style="display:none;max-height:0;overflow:hidden">${o.preheader}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FCFAF6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border:1px solid #E3DBCD;border-top:4px solid ${GOLD}">
<tr><td style="padding:28px 32px 8px"><img src="${LOGO}" width="180" height="37" alt="Entruvant" style="display:block;border:0;width:180px;height:auto;font:700 16px Arial,sans-serif;color:${NAVY}"></td></tr>
<tr><td style="padding:8px 32px 0"><h1 style="margin:0 0 20px;font:400 26px/1.25 Georgia,serif;color:${NAVY}">${o.heading}</h1>
${o.paras.map(p).join('')}
${o.cta ? `<p style="margin:24px 0"><a href="${o.cta.url}" style="display:inline-block;background:${GOLD};color:#071B33;font:700 15px/1 Arial,sans-serif;text-decoration:none;padding:15px 24px;border-radius:4px">${o.cta.label}</a></p>` : ''}
${o.steps ? `<p style="margin:8px 0 8px;font:700 13px/1.4 Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8E5C12">${o.steps.title}</p><ol style="margin:0 0 20px;padding-left:20px;font:15px/1.55 Georgia,serif;color:${INK}">${o.steps.steps.map((s) => `<li style="margin:0 0 10px">${s}</li>`).join('')}</ol>` : ''}
${o.sign ? `<p style="margin:8px 0 20px;font:16px/1.55 Georgia,serif;color:${INK}">${o.sign.join('<br>')}</p>` : ''}
${(o.after ?? []).map(small).join('')}
</td></tr>
<tr><td style="padding:16px 32px 28px;border-top:1px solid #E3DBCD">${small('Entruvant · Building legacy through leadership')}${small(o.why)}</td></tr>
</table></td></tr></table></body></html>`;
}

const WHY_MEMBER = 'You are receiving this because you have an account on the Entruvant family portal. Accounts are by invitation only.';

// ---------- invitation

interface InviteParts { first: string; advisor: string; advisorFirst: string; advisorEmail: string; family: string; code: string; url: string; portal: string }

function invitationParts(v: InviteParts): Email {
  return {
    subject: `${v.advisor} has invited you to the Entruvant family portal`,
    html: layout({
      preheader: `${v.advisorFirst} has opened a private place for you on the Entruvant portal.`,
      heading: `${v.first}, a place has been opened for you.`,
      paras: [
        `I have invited you to join ${v.family} on the Entruvant portal. It is a private place for your part of the journey: your questions, your reflections, and the documents we prepare together.`,
        'What you write is seen only by you and me, unless you choose to share it with your family. You can also keep an answer just for yourself.',
      ],
      cta: { label: 'Accept your invitation', url: v.url },
      steps: {
        title: 'Getting started',
        steps: [
          '<b>Accept and choose a password.</b> The button above takes you straight there. Use at least 10 characters; a short sentence you will remember works well.',
          '<b>Turn on two-step verification.</b> Once you are in, open <i>Security</i> at the top of the page. It takes a minute with an app such as Google Authenticator on your phone, and means no one can get in with your password alone. We strongly recommend it.',
          '<b>Go at your own pace.</b> Start with your questions whenever suits you. Nothing is shared with your family unless you choose.',
        ],
      },
      sign: [
        `If anything is unclear, or you would simply rather talk it through, reply to this email and it comes straight to me.`,
        '',
        'Warmly,',
        `<b>${v.advisor}</b>`,
        `Entruvant · <a href="mailto:${v.advisorEmail}" style="color:${NAVY}">${v.advisorEmail}</a>`,
      ],
      after: [
        `Button not working? Go to ${v.portal}/invite and enter this code: <b style="color:${NAVY};letter-spacing:.06em">${v.code}</b>`,
        'This invitation is for you alone. Entruvant will never ask for your password or a verification code, and never changes bank or payment details by email.',
      ],
      why: 'You are receiving this because your advisor invited you to the Entruvant family portal. Accounts are by invitation only.',
    }),
    text: `${v.first},\n\nI have invited you to join ${v.family} on the Entruvant portal. It is a private place for your part of the journey. What you write is seen only by you and me, unless you choose to share it with your family.\n\nAccept your invitation: ${v.url}\n(Or go to ${v.portal}/invite and enter this code: ${v.code})\n\nGetting started\n1. Accept and choose a password of at least 10 characters.\n2. Turn on two-step verification: once you are in, open Security at the top of the page. It takes a minute with an app such as Google Authenticator, and means no one can get in with your password alone.\n3. Go at your own pace. Nothing is shared with your family unless you choose.\n\nIf anything is unclear, reply to this email and it comes straight to me.\n\nWarmly,\n${v.advisor}\nEntruvant · ${v.advisorEmail}\n\nEntruvant will never ask for your password or a verification code, and never changes bank or payment details by email.`,
  };
}

export function invitationEmail(o: { name: string; advisorName: string; advisorEmail: string; familyName: string; code: string; portalUrl: string }): Email {
  const portal = o.portalUrl.replace(/\/$/, '');
  return invitationParts({
    first: esc(o.name.split(' ')[0]), advisor: esc(o.advisorName), advisorFirst: esc(o.advisorName.split(' ')[0]), advisorEmail: esc(o.advisorEmail),
    family: esc(o.familyName), code: esc(o.code), url: esc(`${portal}/invite/${encodeURIComponent(o.code)}`), portal: esc(portal),
  });
}

// ---------- team invitation (someone joining the Entruvant team on the portal)

export function teamInvitationEmail(o: { name: string; fromName: string; fromEmail: string; code: string; portalUrl: string }): Email {
  const portal = esc(o.portalUrl.replace(/\/$/, ''));
  const first = esc(o.name.split(' ')[0]), from = esc(o.fromName), fromEmail = esc(o.fromEmail), code = esc(o.code);
  const url = `${portal}/invite/${encodeURIComponent(o.code)}`;
  return {
    subject: 'Your Entruvant portal account is ready',
    html: layout({
      preheader: 'Your place on the Entruvant team portal is ready.',
      heading: `${first}, your portal account is ready.`,
      paras: [
        'You have been invited to the Entruvant portal as a member of the team. It is where we work with each family: their journey, tasks, documents, giving and the Academy.',
        'Families trust us with private things here, so every team account signs in with two-step verification.',
      ],
      cta: { label: 'Accept your invitation', url },
      steps: {
        title: 'Getting started',
        steps: [
          '<b>Accept and choose a password.</b> At least 10 characters; a short sentence you will remember works well.',
          '<b>Set up two-step verification.</b> You will be asked straight away. Have an app such as Google Authenticator on your phone ready.',
          '<b>Look around.</b> There are no real families on the portal yet, so nothing you do can reach one.',
        ],
      },
      sign: ['Any questions, reply to this email.', '', `<b>${from}</b>`, `Entruvant · <a href="mailto:${fromEmail}" style="color:${NAVY}">${fromEmail}</a>`],
      after: [
        `Button not working? Go to ${portal}/invite and enter this code: <b style="color:${NAVY};letter-spacing:.06em">${code}</b>`,
        'This invitation is for you alone and can be used once. Entruvant will never ask for your password or a verification code.',
      ],
      why: 'You are receiving this because you were invited to the Entruvant portal as a member of the team. Accounts are by invitation only.',
    }),
    text: `${o.name.split(' ')[0]},\n\nYou have been invited to the Entruvant portal as a member of the team.\n\nAccept your invitation: ${url}\n(or go to ${o.portalUrl.replace(/\/$/, '')}/invite and enter the code ${o.code})\n\nChoose a password of at least 10 characters, then set up two-step verification with an authenticator app on your phone.\n\n${o.fromName}\nEntruvant · ${o.fromEmail}`,
  };
}

// ---------- demo invitation (a team member's login to a TEST family, partner or charity, for showing the portal)

export function demoInvitationEmail(o: { name: string; portalName: string; fromName: string; fromEmail: string; code: string; portalUrl: string }): Email {
  const portal = esc(o.portalUrl.replace(/\/$/, ''));
  const first = esc(o.name.split(' ')[0]), which = esc(o.portalName), from = esc(o.fromName), fromEmail = esc(o.fromEmail), code = esc(o.code);
  const url = `${portal}/invite/${encodeURIComponent(o.code)}`;
  return {
    subject: `Your demo login: the ${o.portalName}`,
    html: layout({
      preheader: `A demo login to the ${o.portalName}, for showing it to prospects.`,
      heading: `${first}, your demo login to the ${which} is ready.`,
      paras: [
        `This login opens the ${which} as a demo account. It sees only invented TEST records, never a real family, so it is safe to show on screen to prospective clients and partners.`,
        'Sign in with this login, not your team account, whenever someone else can see your screen: your team account shows real families.',
      ],
      cta: { label: 'Accept your invitation', url },
      steps: {
        title: 'Getting started',
        steps: [
          '<b>Accept and choose a password.</b> At least 10 characters.',
          '<b>Use a private browser window</b> for each demo login, so it does not sign you out of your team account.',
        ],
      },
      sign: ['Any questions, reply to this email.', '', `<b>${from}</b>`, `Entruvant · <a href="mailto:${fromEmail}" style="color:${NAVY}">${fromEmail}</a>`],
      after: [
        `Button not working? Go to ${portal}/invite and enter this code: <b style="color:${NAVY};letter-spacing:.06em">${code}</b>`,
        'This invitation can be used once. Entruvant will never ask for your password or a verification code.',
      ],
      why: 'You are receiving this because the Entruvant team set up a demo login for you. Accounts are by invitation only.',
    }),
    text: `${o.name.split(' ')[0]},\n\nYour demo login to the ${o.portalName} is ready. It sees only invented TEST records, never a real family, so it is safe to show to prospects. Use it, not your team account, whenever someone else can see your screen.\n\nAccept your invitation: ${url}\n(or go to ${o.portalUrl.replace(/\/$/, '')}/invite and enter the code ${o.code})\n\nTip: use a private browser window for each demo login.\n\n${o.fromName}\nEntruvant · ${o.fromEmail}`,
  };
}

// ---------- document published

interface DocParts { first: string; advisor: string; portal: string }

function documentParts(v: DocParts): Email {
  return {
    subject: 'A new document is ready in your portal',
    html: layout({
      preheader: `${v.advisor} has shared something with your family.`,
      heading: `${v.first}, there is something new for you.`,
      paras: [`${v.advisor} has published a document for your family. Sign in to read it.`],
      cta: { label: 'Open the portal', url: v.portal },
      why: WHY_MEMBER,
    }),
    text: `${v.first},\n\n${v.advisor} has published a document for your family. Sign in to read it: ${v.portal}\n\nEntruvant`,
  };
}

export function documentPublishedEmail(o: { name: string; advisorName: string; portalUrl: string }): Email {
  return documentParts({ first: esc(o.name.split(' ')[0]), advisor: esc(o.advisorName), portal: esc(o.portalUrl) });
}

// ---------- new message

interface MsgParts { first: string; from: string; where: string; portal: string }

function messageParts(v: MsgParts): Email {
  return {
    subject: `New message from ${v.from}`,
    html: layout({
      preheader: `${v.from} sent you ${v.where}.`,
      heading: `${v.first}, you have ${v.where}.`,
      paras: [`${v.from} has written to you. For your privacy, messages are only shown inside the portal.`],
      cta: { label: 'Read it in the portal', url: v.portal },
      why: WHY_MEMBER,
    }),
    text: `${v.first},\n\n${v.from} has sent you ${v.where}. For your privacy, messages are only shown inside the portal: ${v.portal}\n\nEntruvant`,
  };
}

export function newMessageEmail(o: { name: string; fromName: string; isPrivate: boolean; portalUrl: string }): Email {
  return messageParts({
    first: esc(o.name.split(' ')[0]), from: esc(o.fromName),
    where: o.isPrivate ? 'a private message' : 'a message in your family thread', portal: esc(o.portalUrl),
  });
}

// ---------- something is waiting (notifications digest)

export function waitingEmail(o: { name: string; count: number; portalUrl: string }): Email {
  const first = esc(o.name.split(' ')[0]);
  const n = Math.max(1, Math.floor(o.count));
  const what = n === 1 ? 'something new' : `${n} new things`;
  const portal = esc(o.portalUrl);
  return {
    subject: n === 1 ? 'Something is waiting for you in the portal' : `${n} things are waiting for you in the portal`,
    html: layout({
      preheader: `You have ${what} in the Entruvant portal.`,
      heading: `${first}, you have ${what} in the portal.`,
      paras: ['For your privacy, we never say in an email what it is or who it is from. Sign in to see it.'],
      cta: { label: 'Open the portal', url: portal },
      why: 'You are receiving this because notification emails are on in your portal. You can switch them off on your Security page.',
    }),
    text: `${first},\n\nYou have ${what} in the Entruvant portal. For your privacy, we never say in an email what it is or who it is from. Sign in to see it: ${portal}\n\nSwitch these emails off on your Security page.\n\nEntruvant`,
  };
}

// ---------- a task, emailed only because whoever set it ticked "Tell them by email" (B13, 0047)

export function taskEmail(o: { name: string; count: number; portalUrl: string }): Email {
  const first = esc(o.name.split(' ')[0]);
  const n = Math.max(1, Math.floor(o.count));
  const what = n === 1 ? 'a task' : `${n} tasks`;
  const portal = esc(o.portalUrl);
  return {
    subject: n === 1 ? 'You have been given a task in the portal' : `You have been given ${n} tasks in the portal`,
    html: layout({
      preheader: `You have been given ${what} in the Entruvant portal.`,
      heading: `${first}, you have been given ${what}.`,
      paras: ['Whoever set it asked us to let you know by email. For your privacy, we never say in an email what it is or who it is from. Sign in to see it.'],
      cta: { label: 'Open your tasks', url: portal },
      why: 'You are receiving this because the task was marked to be sent by email and notification emails are on in your portal. You can switch them off on your Security page.',
    }),
    text: `${first},\n\nYou have been given ${what} in the Entruvant portal. For your privacy, we never say in an email what it is or who it is from. Sign in to see it: ${portal}\n\nSwitch these emails off on your Security page.\n\nEntruvant`,
  };
}

// ---------- password reset

export function passwordResetEmail(o: { name: string; url: string; portalUrl: string }): Email {
  const first = esc(o.name.split(' ')[0]);
  const url = esc(o.url);
  return {
    subject: 'Reset your Entruvant portal password',
    html: layout({
      preheader: 'A link to choose a new password. It works once, for one hour.',
      heading: `${first}, here is your password reset link.`,
      paras: ['Someone, hopefully you, asked to reset the password for your Entruvant portal account. The link works once, for one hour.'],
      cta: { label: 'Choose a new password', url },
      after: [
        'If you did not ask for this, ignore this email. Your password has not changed, and no one can sign in without it.',
        'Entruvant will never ask for your password, or change bank or payment details, by email or message.',
      ],
      why: WHY_MEMBER,
    }),
    text: `${first},\n\nSomeone, hopefully you, asked to reset your Entruvant portal password. Choose a new one here (works once, for one hour):\n${o.url}\n\nIf you did not ask for this, ignore this email. Your password has not changed.\n\nEntruvant will never ask for your password, or change bank or payment details, by email or message.\n\nEntruvant`,
  };
}

// ---------- Resend dashboard templates

export interface ResendTemplateDef extends Email {
  alias: string;
  name: string;
  variables: { key: string; type: 'string'; fallbackValue?: string }[];
}

const V = (k: string) => `{{{${k}}}}`;
const PORTAL = 'https://portal.entruvant.com';

/**
 * The same three emails as Resend templates. The sender must pass values already
 * HTML-escaped (use esc()), because Resend inserts them as they are.
 */
// ---------- daily "What's new" for the team

export interface ChangelogRelease { date: string; title: string; changes: { audience: string; text: string }[] }
const AUD_LABEL: Record<string, string> = { family: 'Families', partner: 'Partners', charity: 'Charities', team: 'Team only' };
const AUD_ORDER = ['family', 'partner', 'charity', 'team'];

/** One email for one day's releases. Changelog text only: never a family, a person or anything they wrote. */
export function changelogEmail(o: { day: string; releases: ChangelogRelease[]; portalUrl: string }): Email {
  const when = new Date(o.day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const n = o.releases.reduce((k, r) => k + r.changes.length, 0);
  const lines = (r: ChangelogRelease) => [...r.changes].sort((a, b) => AUD_ORDER.indexOf(a.audience) - AUD_ORDER.indexOf(b.audience));
  const block = (r: ChangelogRelease) =>
    `<p style="margin:24px 0 8px;font:400 19px/1.3 Georgia,serif;color:${NAVY}">${esc(r.title)}</p>` +
    `<ul style="margin:0 0 8px;padding-left:18px">${lines(r).map((c) => `<li style="margin:0 0 10px;font:15px/1.5 Georgia,serif;color:${INK}"><span style="font:700 10.5px/1 Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:${c.audience === 'team' ? '#8E5C12' : MUTE}">${AUD_LABEL[c.audience] ?? esc(c.audience)}</span>&nbsp; ${esc(c.text)}</li>`).join('')}</ul>`;
  const html = layout({
    preheader: `${o.releases.length === 1 ? 'One release' : `${o.releases.length} releases`} and ${n} ${n === 1 ? 'change' : 'changes'} to the portal on ${when}.`,
    heading: `What’s new in the portal, ${when}`,
    paras: [`${o.releases.length === 1 ? 'One release went' : `${o.releases.length} releases went`} out today. Each line says who sees it in the portal.`],
    after: [],
    why: 'You receive this as a member of the Entruvant team. It is sent only on days the portal changes.',
  }).replace('</td></tr>\n<tr><td style="padding:16px 32px 28px', `${o.releases.map(block).join('')}<p style="margin:24px 0"><a href="${o.portalUrl}/updates" style="display:inline-block;background:${GOLD};color:#071B33;font:700 15px/1 Arial,sans-serif;text-decoration:none;padding:15px 24px;border-radius:4px">Open What’s new</a></p></td></tr>\n<tr><td style="padding:16px 32px 28px`);
  const text = [`What’s new in the portal, ${when}`, '', ...o.releases.flatMap((r) => [r.title, ...lines(r).map((c) => `- [${AUD_LABEL[c.audience] ?? c.audience}] ${c.text}`), '']), `${o.portalUrl}/updates`].join('\n');
  return { subject: `What’s new in the portal: ${when}`, html, text };
}

export function resendTemplates(): ResendTemplateDef[] {
  return [
    {
      alias: 'portal-invitation',
      name: 'Portal: invitation',
      ...invitationParts({
        first: V('MEMBER_FIRST_NAME'), advisor: V('ADVISOR_NAME'), advisorFirst: V('ADVISOR_FIRST_NAME'), advisorEmail: V('ADVISOR_EMAIL'),
        family: V('FAMILY_NAME'), code: V('INVITE_CODE'), url: V('INVITE_URL'), portal: V('PORTAL_URL'),
      }),
      variables: [
        { key: 'MEMBER_FIRST_NAME', type: 'string', fallbackValue: 'Hello' },
        { key: 'ADVISOR_NAME', type: 'string', fallbackValue: 'Your advisor' },
        { key: 'ADVISOR_FIRST_NAME', type: 'string', fallbackValue: 'Your advisor' },
        { key: 'ADVISOR_EMAIL', type: 'string', fallbackValue: 'hello@entruvant.com' },
        { key: 'FAMILY_NAME', type: 'string', fallbackValue: 'your family' },
        { key: 'INVITE_CODE', type: 'string' },
        { key: 'INVITE_URL', type: 'string' },
        { key: 'PORTAL_URL', type: 'string', fallbackValue: PORTAL },
      ],
    },
    {
      alias: 'portal-document-published',
      name: 'Portal: document published',
      ...documentParts({ first: V('MEMBER_FIRST_NAME'), advisor: V('ADVISOR_NAME'), portal: V('PORTAL_URL') }),
      variables: [
        { key: 'MEMBER_FIRST_NAME', type: 'string', fallbackValue: 'Hello' },
        { key: 'ADVISOR_NAME', type: 'string', fallbackValue: 'Your advisor' },
        { key: 'PORTAL_URL', type: 'string', fallbackValue: PORTAL },
      ],
    },
    {
      alias: 'portal-new-message',
      name: 'Portal: new message',
      ...messageParts({ first: V('MEMBER_FIRST_NAME'), from: V('SENDER_NAME'), where: V('THREAD_DESCRIPTION'), portal: V('PORTAL_URL') }),
      variables: [
        { key: 'MEMBER_FIRST_NAME', type: 'string', fallbackValue: 'Hello' },
        { key: 'SENDER_NAME', type: 'string', fallbackValue: 'Your advisor' },
        { key: 'THREAD_DESCRIPTION', type: 'string', fallbackValue: 'a new message' },
        { key: 'PORTAL_URL', type: 'string', fallbackValue: PORTAL },
      ],
    },
  ];
}
