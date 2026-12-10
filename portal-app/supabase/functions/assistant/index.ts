// The portal assistant (Phase C). A family member or someone on the team asks a question; Claude answers
// using read-only tools that act AS THEM, so it sees exactly what they see in the portal and nothing more.
// Every question and answer is logged (assistant_log, closed to everyone signed in). Off unless the
// project has ASSISTANT_ENABLED=on and an ANTHROPIC_API_KEY secret.
import Anthropic from 'npm:@anthropic-ai/sdk@1.19.0';
import { admin, asCaller, handler, json, UserError } from '../_shared/http.ts';
import { runAssistant, type Turn } from './agent.ts';
import { toolsFor, type Me } from './tools.ts';

const DAILY_LIMIT = 40;

Deno.serve(handler(async (req) => {
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key || Deno.env.get('ASSISTANT_ENABLED') !== 'on') throw new UserError('The assistant is not switched on yet.', 503);

  const db = asCaller(req);
  const { data: auth } = await db.auth.getUser();
  if (!auth?.user) throw new UserError('Please sign in.', 401);
  // my_role() is null unless the account is active AND signed in with two-step where it is required.
  const { data: role } = await db.rpc('my_role');
  if (role !== 'family' && role !== 'advisor') throw new UserError('The assistant is for families and the Entruvant team.', 403);
  const { data: p } = await db.from('profiles').select('id, name, family_id, relation').eq('id', auth.user.id).single();
  if (!p) throw new UserError('Please sign in.', 401);
  const me: Me = { id: p.id, name: p.name, role, familyId: p.family_id ?? undefined, relation: p.relation ?? undefined };

  const body = await req.json().catch(() => ({}));
  const history: Turn[] = Array.isArray(body?.messages) ? body.messages.slice(-12) : [];
  const question = history[history.length - 1];
  if (!question || question.role !== 'user' || typeof question.text !== 'string' || !question.text.trim()) throw new UserError('Ask a question.');
  if (question.text.length > 2000) throw new UserError('Please keep a question under 2,000 characters.');

  const server = admin();
  const { count } = await server.from('assistant_log').select('id', { count: 'exact', head: true })
    .eq('user_id', me.id).gte('at', new Date(Date.now() - 864e5).toISOString());
  if ((count ?? 0) >= DAILY_LIMIT) throw new UserError('You have asked a lot today. The assistant will be back for you tomorrow.', 429);

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });
  const context = `[Asked by ${me.name}, ${role === 'advisor' ? 'a member of the Entruvant team' : `a family member${me.relation ? ` (${me.relation})` : ''}`}. Today is ${today}.]`;
  const started = Date.now();
  const log = { user_id: me.id, role, family_id: me.familyId ?? null, question: question.text.slice(0, 2000) };
  try {
    const r = await runAssistant(new Anthropic({ apiKey: key }), { context, history, tools: toolsFor(db, me) });
    await server.from('assistant_log').insert({ ...log, answer: r.text, tools: r.used, model: r.model, stop_reason: r.stopReason,
      input_tokens: r.inputTokens, output_tokens: r.outputTokens, ms: Date.now() - started });
    return json({ text: r.text, used: r.used });
  } catch (e) {
    await server.from('assistant_log').insert({ ...log, error: String((e as Error).message ?? e).slice(0, 500), ms: Date.now() - started });
    if (e instanceof UserError) throw e;
    if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) throw new UserError('The assistant is busy. Please try again in a minute.', 503);
    throw e;
  }
}));
