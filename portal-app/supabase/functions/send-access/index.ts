// "Send access": from a deal in HubSpot, create the family in the portal and email the invitation.
// Entruvant team only, after two-step verification. Two steps, so nobody is emailed by accident:
//   { action: 'preview', dealId }                      -> who would be invited
//   { action: 'send', dealId, contactId, familyName }  -> creates the family, sends the invitation
// The person who clicks becomes the family's advisor. The sales deal is left where it is.
import { admin, asCaller, handler, json, UserError } from '../_shared/http.ts';
import { hs } from '../_shared/hubspot.ts';

type Contact = { id: string; name: string; email?: string; hasAccount: boolean };

async function lookUp(dealId: string) {
  if (!/^\d+$/.test(String(dealId))) throw new UserError('Unknown deal.');
  const deal = await hs('GET', `/crm/v3/objects/deals/${dealId}?properties=dealname&associations=contacts,companies`).catch(() => null);
  if (!deal) throw new UserError('That deal is no longer in HubSpot.');
  const ids: string[] = (deal.associations?.contacts?.results ?? []).map((r: { id: string }) => String(r.id));
  const company: string | undefined = deal.associations?.companies?.results?.[0]?.id;
  let people: { id: string; properties: Record<string, string | null> }[] = [];
  if (ids.length) {
    people = (await hs('POST', '/crm/v3/objects/contacts/batch/read', {
      properties: ['email', 'firstname', 'lastname'], inputs: ids.slice(0, 50).map((id) => ({ id })),
    })).results ?? [];
  }
  const emails = people.map((p) => (p.properties.email ?? '').toLowerCase()).filter(Boolean);
  const { data: taken } = emails.length ? await admin().from('profiles').select('email').in('email', emails) : { data: [] };
  const takenSet = new Set((taken ?? []).map((t) => t.email));
  const contacts: Contact[] = people.map((p) => {
    const email = (p.properties.email ?? '').toLowerCase() || undefined;
    return {
      id: String(p.id),
      name: [p.properties.firstname, p.properties.lastname].filter(Boolean).join(' ') || email || 'Unnamed contact',
      email, hasAccount: email ? takenSet.has(email) : false,
    };
  });
  return { dealName: String(deal.properties?.dealname ?? ''), company, contacts };
}

/** "David Wills | National Christian Foundation" -> "The Wills family". */
function suggestName(dealName: string, c?: Contact) {
  const person = c?.name && !c.name.includes('@') ? c.name : dealName.split('|')[0];
  const last = person.replace(/^.*\band\b/i, '').trim().split(/\s+/).pop();
  return last ? `The ${last} family` : dealName.trim();
}

Deno.serve(handler(async (req) => {
  const { data: role } = await asCaller(req).rpc('my_role');
  if (role !== 'advisor') throw new UserError('Entruvant team only.', 403);
  const { data: who } = await asCaller(req).auth.getUser();
  const body = await req.json();
  const db = admin();

  const { data: linked } = await db.from('hubspot_links').select('family_id').or(`source_deal_id.eq.${Number(body.dealId)},deal_id.eq.${Number(body.dealId)}`).maybeSingle();
  if (linked) throw new UserError('This deal already has a family in the portal.');

  const d = await lookUp(body.dealId);
  const usable = d.contacts.filter((c) => c.email && !c.hasAccount);

  if (body.action === 'preview') {
    return json({ dealName: d.dealName, contacts: d.contacts, familyName: suggestName(d.dealName, usable[0]) });
  }
  if (body.action !== 'send') throw new UserError('Unknown action.');
  // Switched off until the function secret SEND_ACCESS_ON is set to "true".
  if (Deno.env.get('SEND_ACCESS_ON') !== 'true') throw new UserError('Send access is switched off for now.', 403);

  const c = d.contacts.find((x) => x.id === String(body.contactId));
  if (!c?.email) throw new UserError('Choose a contact with an email address.');
  if (c.hasAccount) throw new UserError(`${c.email} already has a portal account.`);
  const familyName = String(body.familyName ?? '').trim();
  if (!familyName) throw new UserError('Give the family a name.');

  const { data: familyId, error } = await db.rpc('create_family_from_deal', { p_name: familyName, p_advisor: who.user!.id, p_company: d.company ?? null, p_deal: String(body.dealId) });
  if (error) throw new UserError(error.message);

  // The normal invitation, sent as the person who clicked (their name, their reply-to address).
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/invite-member`, {
    method: 'POST',
    headers: { Authorization: req.headers.get('Authorization')!, apikey: Deno.env.get('SUPABASE_ANON_KEY')!, 'Content-Type': 'application/json' },
    body: JSON.stringify({ familyId, name: c.name, email: c.email, relation: '' }),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) {
    await db.from('families').delete().eq('id', familyId); // nothing half-made is left behind
    throw new UserError(out.error ?? 'The invitation could not be sent.');
  }
  return json({ familyId, email: c.email, emailed: out.emailed === true, code: out.code });
}));
