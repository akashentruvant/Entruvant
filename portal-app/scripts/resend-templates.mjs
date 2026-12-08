#!/usr/bin/env node
// Creates (or updates) and publishes the portal's email templates in Resend.
// Needs a Resend API key with FULL access (send-only keys cannot manage templates):
//   RESEND_API_KEY=re_... node scripts/resend-templates.mjs
// Add --dry-run to write the templates to ./resend-templates/ without calling Resend.
// Safe to run again: templates are matched by alias and updated in place.

import { mkdirSync, writeFileSync } from 'node:fs';
import { resendTemplates } from '../supabase/functions/_shared/emails.ts';

const DRY = process.argv.includes('--dry-run');
const API = 'https://api.resend.com';
const key = process.env.RESEND_API_KEY;
if (!DRY && !key) {
  console.error('Set RESEND_API_KEY (a full-access key), or use --dry-run.');
  process.exit(1);
}

async function call(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await r.json().catch(() => ({}));
  return { status: r.status, json };
}

for (const t of resendTemplates()) {
  if (DRY) {
    mkdirSync('resend-templates', { recursive: true });
    writeFileSync(`resend-templates/${t.alias}.html`, t.html);
    writeFileSync(`resend-templates/${t.alias}.txt`, `Subject: ${t.subject}\nVariables: ${t.variables.map((v) => v.key).join(', ')}\n\n${t.text}`);
    console.log(`wrote resend-templates/${t.alias}.html`);
    continue;
  }
  const body = {
    name: t.name,
    alias: t.alias,
    subject: t.subject,
    html: t.html,
    text: t.text,
    variables: t.variables.map((v) => ({ key: v.key, type: v.type, fallback_value: v.fallbackValue ?? null })),
  };
  const existing = await call('GET', `/templates/${t.alias}`);
  const saved = existing.status === 200 ? await call('PATCH', `/templates/${t.alias}`, body) : await call('POST', '/templates', body);
  if (saved.status >= 300) {
    console.error(`${t.alias}: could not save (${saved.status})`, saved.json);
    process.exitCode = 1;
    continue;
  }
  const id = saved.json.id ?? existing.json.id;
  const pub = await call('POST', `/templates/${id}/publish`);
  console.log(`${t.alias}: ${existing.status === 200 ? 'updated' : 'created'} ${id}, ${pub.status < 300 ? 'published' : `NOT published (${pub.status}) ${JSON.stringify(pub.json)}`}`);
}
