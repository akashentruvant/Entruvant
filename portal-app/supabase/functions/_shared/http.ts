// Small helpers shared by the server functions.
import { createClient } from 'jsr:@supabase/supabase-js@2';

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Errors a person can act on. Anything else is logged and shown as a generic failure. */
export class UserError extends Error {
  constructor(msg: string, public status = 400) { super(msg); }
}

export function handler(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof UserError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  };
}

/** Full-access client. Only ever used on the server, after the caller has been checked. */
export const admin = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

/** A client that acts as the person calling, so the database's own rules apply to them. */
export const asCaller = (req: Request) =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  });

/** Send through Resend when it is configured; otherwise skip (the advisor still sees the code). */
export async function sendEmail(to: string, email: { subject: string; html: string; text: string }, opts: { fromName?: string; replyTo?: string } = {}): Promise<boolean> {
  const key = Deno.env.get('RESEND_API_KEY');
  let from = Deno.env.get('EMAIL_FROM');
  if (!key || !from) return false;
  // "Akash Thakrar at Entruvant <portal@entruvant.com>": personal, but always from our own address.
  if (opts.fromName) from = `${opts.fromName.replace(/[<>"]/g, '')} at Entruvant <${/<([^>]+)>/.exec(from)?.[1] ?? from}>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject: email.subject, html: email.html, text: email.text, ...(opts.replyTo ? { reply_to: opts.replyTo } : {}) }),
  });
  if (!r.ok) console.error('resend', r.status, await r.text());
  return r.ok;
}
