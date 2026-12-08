// Portal emails. Plain functions with no dependencies, so the same code runs in a
// Supabase Edge Function (Deno) and in Node for previews and tests.
//
// Privacy rule for every email: say THAT something happened, never WHAT.
// No answers, message text or document contents ever go into an inbox.

const NAVY = '#0C2C55';
const GOLD = '#C8871F';
const INK = '#1F2A37';
const MUTE = '#5A6472';

export interface Email {
  subject: string;
  html: string;
  text: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function layout(o: { preheader: string; heading: string; paras: string[]; cta?: { label: string; url: string }; after?: string[] }): string {
  const p = (t: string) => `<p style="margin:0 0 16px;font:16px/1.55 Georgia,serif;color:${INK}">${t}</p>`;
  const small = (t: string) => `<p style="margin:0 0 8px;font:13px/1.5 Arial,sans-serif;color:${MUTE}">${t}</p>`;
  return `<!doctype html><html><body style="margin:0;background:#FCFAF6">
<span style="display:none;max-height:0;overflow:hidden">${esc(o.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FCFAF6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border:1px solid #E3DBCD;border-top:4px solid ${GOLD}">
<tr><td style="padding:28px 32px 8px;font:700 12px/1 Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#8E5C12">Entruvant</td></tr>
<tr><td style="padding:8px 32px 0"><h1 style="margin:0 0 20px;font:400 26px/1.25 Georgia,serif;color:${NAVY}">${esc(o.heading)}</h1>
${o.paras.map(p).join('')}
${o.cta ? `<p style="margin:24px 0"><a href="${esc(o.cta.url)}" style="display:inline-block;background:${GOLD};color:#071B33;font:700 15px/1 Arial,sans-serif;text-decoration:none;padding:15px 24px;border-radius:4px">${esc(o.cta.label)}</a></p>` : ''}
${(o.after ?? []).map(small).join('')}
</td></tr>
<tr><td style="padding:16px 32px 28px;border-top:1px solid #E3DBCD">${small('Entruvant · Building legacy through leadership')}${small('You are receiving this because your advisor invited you to the Entruvant family portal. Accounts are by invitation only.')}</td></tr>
</table></td></tr></table></body></html>`;
}

export function invitationEmail(o: { name: string; advisorName: string; familyName: string; code: string; portalUrl: string }): Email {
  const first = o.name.split(' ')[0];
  const url = `${o.portalUrl.replace(/\/$/, '')}/invite/${encodeURIComponent(o.code)}`;
  return {
    subject: `${o.advisorName} has invited you to the Entruvant family portal`,
    html: layout({
      preheader: `Your private place for ${o.familyName}'s journey.`,
      heading: `${first}, a place has been opened for you.`,
      paras: [
        `${esc(o.advisorName)} has invited you to join ${esc(o.familyName)} on the Entruvant portal.`,
        'It is a private place for your part of the journey. What you write is seen only by you and your advisor, unless you choose to share it with your family.',
      ],
      cta: { label: 'Accept your invitation', url },
      after: [
        `Or go to ${esc(o.portalUrl)} and enter this code: <b style="color:${NAVY};letter-spacing:.06em">${esc(o.code)}</b>`,
        'This invitation is for you alone. If you were not expecting it, you can ignore this email.',
      ],
    }),
    text: `${first},\n\n${o.advisorName} has invited you to join ${o.familyName} on the Entruvant portal.\n\nIt is a private place for your part of the journey. What you write is seen only by you and your advisor, unless you choose to share it with your family.\n\nAccept your invitation: ${url}\nOr enter this code at ${o.portalUrl}: ${o.code}\n\nIf you were not expecting this, you can ignore it.\n\nEntruvant`,
  };
}

export function documentPublishedEmail(o: { name: string; advisorName: string; portalUrl: string }): Email {
  const first = o.name.split(' ')[0];
  return {
    subject: 'A new document is ready in your portal',
    html: layout({
      preheader: `${o.advisorName} has shared something with your family.`,
      heading: `${first}, there is something new for you.`,
      paras: [`${esc(o.advisorName)} has published a document for your family. Sign in to read it.`],
      cta: { label: 'Open the portal', url: o.portalUrl },
    }),
    text: `${first},\n\n${o.advisorName} has published a document for your family. Sign in to read it: ${o.portalUrl}\n\nEntruvant`,
  };
}

export function newMessageEmail(o: { name: string; fromName: string; isPrivate: boolean; portalUrl: string }): Email {
  const first = o.name.split(' ')[0];
  const where = o.isPrivate ? 'a private message' : 'a message in your family thread';
  return {
    subject: `New message from ${o.fromName}`,
    html: layout({
      preheader: `${o.fromName} sent you ${where}.`,
      heading: `${first}, you have ${where}.`,
      paras: [`${esc(o.fromName)} has written to you. For your privacy, messages are only shown inside the portal.`],
      cta: { label: 'Read it in the portal', url: o.portalUrl },
    }),
    text: `${first},\n\n${o.fromName} has sent you ${where}. For your privacy, messages are only shown inside the portal: ${o.portalUrl}\n\nEntruvant`,
  };
}
