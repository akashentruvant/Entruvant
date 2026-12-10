import { api } from '../data';
import type { Session } from '../data/types';
import { QUESTIONS, STAGES, STAGE_PAGE, stageIndex, stageName } from '../content';
import { TRACKS } from '../discovery';
import { fmtDate, localDay } from './hooks';

// The assistant's first resort: questions answered in the browser from what the portal already shows the person,
// through the same calls (and the same database rules) as the pages. No AI, no tokens, nothing sent anywhere.
// Only a question none of these recognise goes to the AI, and only where the AI is switched on.

export type QuickLink = { to: string; label: string };
export interface QuickAnswer { text: string; links: QuickLink[]; used: string[] }
export type Intent =
  | 'connection' | 'tasks' | 'upcoming' | 'stage' | 'discovery' | 'academy' | 'documents' | 'messages' | 'advisor' | 'giving'
  | 'record' | 'prepared' | 'due' | 'attention' | 'families' | 'help';

type Rule = [Intent, RegExp];
const FAMILY: Rule[] = [
  ['help', /\b(what can you|help me with|what do you (do|know))\b/],
  ['connection', /\b(monthly connection|connection|prepare for|preparation|one[- ]to[- ]one)\b/],
  ['stage', /(\bwhat('s| is| comes) next\b|\bnext step|\bwhere (am i|are we)\b)/],
  ['tasks', /\b(tasks?|to ?do|waiting (for|on) me|outstanding|what should i do|need to do|for me to do)\b/],
  ['discovery', /\b(discovery|questions? (have i |i've )?answered|how many questions|fifteen questions|snapshot questions)\b/],
  ['academy', /\b(academy|lessons?|courses?|learning)\b/],
  ['documents', /\b(documents?|reports?|files?|received|blueprint document|pdf)\b/],
  ['messages', /\b(messages?|wrote|replied|reply|heard from)\b/],
  ['advisor', /\b(who is my|who's my|my advis[oe]r|contact|who do i (ask|speak|talk))\b/],
  ['giving', /\b(giving|strategy|charit(y|ies)|generosity)\b/],
  ['upcoming', /\b(coming up|calendar|this month|next (week|month)|when is|dates?|events?|weekend|schedule)\b/],
  ['stage', /\b(stage|journey|next step|what('s| is) next|where (am i|are we)|cornerstone|mantle|cadence|blueprint)\b/],
];
const TEAM: Rule[] = [
  ['help', /\b(what can you|help me with|what do you (do|know))\b/],
  ['record', /\b(to record|not (yet )?recorded|still to record|record)\b/],
  ['prepared', /\b(prepared|preparation|prep)\b/],
  ['attention', /\b(stuck|longer than|attention|behind|overrun|flagged)\b/],
  ['due', /\b(due|overdue|this week|tasks?)\b/],
  ['families', /\b(how many families|families (by|in) stage|where (are )?(the )?families|pipeline)\b/],
];

/** Which question this is, or null: then the AI (where it is on) or the list of what can be answered here. */
export function matchIntent(q: string, role: 'family' | 'advisor'): Intent | null {
  const s = q.toLowerCase().replace(/[’']/g, "'");
  for (const [intent, re] of role === 'family' ? FAMILY : TEAM) if (re.test(s)) return intent;
  return null;
}

export const QUICK_TOPICS: Record<'family' | 'advisor', string> = {
  family: 'your tasks, what is coming up, your next monthly connection, where you are in the journey, Discovery, the Academy, your documents, messages, Giving and who your advisers are',
  advisor: 'connections still to record, who has prepared, what is due or overdue this week, families longer than usual in a stage and where families are',
};

const n = (k: number, one: string, many = `${one}s`) => `${k === 0 ? 'No' : k === 1 ? 'One' : k} ${k === 1 ? one : many}`;
const day = (iso: string) => fmtDate(iso.slice(0, 10));
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export async function quickAnswer(intent: Intent, me: Session['user']): Promise<QuickAnswer> {
  return me.role === 'family' ? family(intent, me) : team(intent);
}

async function family(intent: Intent, me: Session['user']): Promise<QuickAnswer> {
  const f = await api.myFamily();
  const today = localDay();
  switch (intent) {
    case 'help':
      return { text: `I can answer straight from your portal about ${QUICK_TOPICS.family}. For anything else, your advisor is a message away.`, links: [{ to: '/family/messages', label: 'Message your advisor' }], used: [] };
    case 'tasks': {
      const open = (await api.tasks(f.id)).filter((t) => !t.done && (!t.assigneeId || t.assigneeId === me.id))
        .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'));
      const late = open.filter((t) => t.due && t.due < today).length;
      const forms = (await api.myForms().catch(() => [])).filter((x) => x.status !== 'submitted' && !x.closed);
      if (forms.length) return { text: `${n(forms.length, 'form')} to answer (${forms.map((x) => x.title).join(', ')}) and ${n(open.length, 'task').toLowerCase()}.${open.length ? `\n${open.slice(0, 5).map((t) => `• ${t.title}${t.due ? ` (due ${day(t.due)})` : ''}`).join('\n')}` : ''}`,
        links: [{ to: '/family/forms', label: 'Your forms' }, { to: '/family/tasks', label: 'Your tasks' }], used: ['your tasks', 'your forms'] };
      if (!open.length) return { text: 'Nothing is waiting on you. Anything new from your advisor will appear in Tasks.', links: [{ to: '/family/tasks', label: 'Tasks' }], used: ['your tasks'] };
      const list = open.slice(0, 5).map((t) => `• ${t.title}${t.due ? ` (due ${day(t.due)})` : ''}`).join('\n');
      return { text: `${n(open.length, 'task')} waiting for you${late ? `, ${late} past its date` : ''}:\n${list}${open.length > 5 ? `\nand ${open.length - 5} more.` : ''}`, links: [{ to: '/family/tasks', label: 'Open your tasks' }], used: ['your tasks'] };
    }
    case 'connection': {
      const mine = (await api.myConnections()).filter((c) => c.memberId === me.id && c.status === 'scheduled' && c.startsAt >= new Date().toISOString())
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      const c = mine[0];
      if (!c) return { text: 'You have no monthly connection booked yet. They begin in the Academy stage; your advisor sets the first one with you.', links: [{ to: '/family/academy', label: 'The Academy' }], used: ['your connections'] };
      const prepared = !!c.prepAt;
      return {
        text: `Your next monthly connection is ${when(c.startsAt)} with ${c.runnerName}${c.place ? `, ${c.place}` : ''}. ${prepared ? 'You have already sent your preparation.' : 'To prepare, write three short lines beforehand: what moved since last time, what stalled, and where you would like help.'}${c.agenda.length ? `\nOn the agenda: ${c.agenda.join('; ')}.` : ''}`,
        links: [{ to: '/family/academy', label: prepared ? 'See your connection' : 'Prepare now' }], used: ['your connections'],
      };
    }
    case 'upcoming': {
      const soon = (await api.myCalendar()).filter((e) => e.starts.slice(0, 10) >= today).sort((a, b) => a.starts.localeCompare(b.starts)).slice(0, 5);
      if (!soon.length) return { text: 'Nothing is in your calendar yet.', links: [{ to: '/family/calendar', label: 'Calendar' }], used: ['your calendar'] };
      return { text: `Coming up:\n${soon.map((e) => `• ${day(e.starts)}: ${e.title}${e.dateStatus === 'estimate' ? ' (date to be confirmed)' : ''}${e.replyBy ? `, reply by ${day(e.replyBy)}` : ''}`).join('\n')}`, links: [{ to: '/family/calendar', label: 'Open the calendar' }], used: ['your calendar'] };
    }
    case 'stage': {
      const at = stageIndex(f.stage);
      const next = STAGES[at + 1];
      return {
        text: `Your family is in ${stageName(f.stage)}. ${STAGE_PAGE[f.stage].about}${next ? `\n\nNext comes ${next.name}: ${next.blurb}` : ''}`,
        links: [{ to: '/family/journey', label: 'Your whole journey' }], used: ['your journey'],
      };
    }
    case 'discovery': {
      const mine = (await api.answers(f.id)).filter((a) => a.userId === me.id && a.text.trim());
      const snap = mine.filter((a) => QUESTIONS.some((q) => q.id === a.questionId)).length;
      const total = TRACKS.filter((t) => (f.tracks?.length ? f.tracks : ['family']).includes(t.id)).reduce((k, t) => k + t.areas.length * 10, 0);
      return { text: `You have answered ${snap} of ${QUESTIONS.length} Snapshot questions and ${mine.length - snap} of ${total} Discovery questions. Answers save as you write, and you choose who sees each one.`, links: [{ to: '/family/discovery', label: 'Continue Discovery' }], used: ['your answers'] };
    }
    case 'academy': {
      const [courses, progress] = await Promise.all([api.courses(), api.progress(f.id)]);
      const done = progress.filter((p) => p.userId === me.id).length;
      return { text: courses.length ? `${n(courses.length, 'course')} open to you, and you have completed ${n(done, 'lesson').toLowerCase()}.` : 'Your first course opens as your journey begins.', links: [{ to: '/family/academy', label: 'The Academy' }], used: ['the Academy'] };
    }
    case 'documents': {
      const docs = (await api.documents(f.id)).filter((d) => d.status === 'published').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (!docs.length) return { text: 'Nothing has been shared with you yet. Your Snapshot and reports arrive in Documents.', links: [{ to: '/family/documents', label: 'Documents' }], used: ['your documents'] };
      return { text: `The latest shared with you:\n${docs.slice(0, 4).map((d) => `• ${d.title} (${day(d.createdAt)})`).join('\n')}`, links: [{ to: '/family/documents', label: 'Open documents' }], used: ['your documents'] };
    }
    case 'messages': {
      const m = (await api.messages(f.id)).filter((x) => !x.privateTo).sort((a, b) => b.at.localeCompare(a.at))[0];
      if (!m) return { text: 'No messages yet. You can write to your advisor any time.', links: [{ to: '/family/messages', label: 'Messages' }], used: ['your messages'] };
      const who = m.fromUserId === me.id ? 'You' : await api.userName(m.fromUserId).catch(() => 'Entruvant');
      return { text: `The latest message is from ${who}, ${day(m.at)}.`, links: [{ to: '/family/messages', label: 'Open messages' }], used: ['your messages'] };
    }
    case 'advisor': {
      const [a, g] = await Promise.all([api.userName(f.advisorId).catch(() => ''), f.givingAdvisorId ? api.userName(f.givingAdvisorId).catch(() => '') : Promise.resolve('')]);
      return { text: `${a ? `${a} is your family advisor.` : 'Your advisor will be introduced shortly.'}${g && g !== a ? ` ${g} looks after Giving.` : ''} Messages reach them directly.`, links: [{ to: '/family/messages', label: 'Write to them' }], used: ['your family'] };
    }
    case 'giving': {
      const s = (await api.givingStrategies(f.id).catch(() => [])).sort((a, b) => b.version - a.version)[0];
      return { text: s ? (s.status === 'final' ? `Your Giving Strategy (version ${s.version}) is agreed.` : `Draft ${s.version} of your Giving Strategy is shared for your comments.`) : 'Your Giving Strategy is written with you once your Giving Discovery is complete.', links: [{ to: '/family/giving', label: 'Giving' }], used: ['your giving'] };
    }
    default:
      return { text: '', links: [], used: [] };
  }
}

async function team(intent: Intent): Promise<QuickAnswer> {
  const today = localDay();
  switch (intent) {
    case 'help':
      return { text: `I can answer straight from the portal about ${QUICK_TOPICS.advisor}.`, links: [{ to: '/advisor', label: 'This week' }], used: [] };
    case 'record':
    case 'prepared': {
      const all = await api.staffConnections();
      if (intent === 'record') {
        const due = all.filter((c) => c.status === 'scheduled' && c.startsAt < new Date().toISOString()).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
        return { text: due.length ? `${n(due.length, 'connection')} held but not yet recorded:\n${due.slice(0, 6).map((c) => `• ${c.memberName}, ${c.familyName}: ${day(c.startsAt)}`).join('\n')}` : 'Every past connection is recorded.', links: [{ to: '/advisor/academy', label: 'Academy' }], used: ['connections'] };
      }
      const next = all.filter((c) => c.status === 'scheduled' && c.startsAt >= new Date().toISOString()).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 8);
      if (!next.length) return { text: 'No connections are booked ahead.', links: [{ to: '/advisor/academy', label: 'Academy' }], used: ['connections'] };
      return { text: `Coming connections:\n${next.map((c) => `• ${c.memberName}, ${c.familyName}, ${day(c.startsAt)}: ${c.prepAt ? 'prepared' : 'not prepared yet'}`).join('\n')}`, links: [{ to: '/advisor/academy', label: 'Academy' }], used: ['connections'] };
    }
    case 'due': {
      const open = (await api.allTasks()).filter((t) => !t.done && t.due);
      const week = localDay(7);
      const late = open.filter((t) => t.due! < today);
      const soon = open.filter((t) => t.due! >= today && t.due! <= week);
      return { text: `${n(late.length, 'task')} overdue and ${n(soon.length, 'task').toLowerCase()} due in the next seven days.${soon.length ? `\n${soon.slice(0, 6).map((t) => `• ${t.title} (${day(t.due!)})`).join('\n')}` : ''}`, links: [{ to: '/advisor/tasks', label: 'Tasks' }], used: ['tasks'] };
    }
    case 'attention': {
      const d = await api.teamDashboard();
      return { text: d.needsAttention.length ? `${n(d.needsAttention.length, 'family', 'families')} longer than usual in a stage:\n${d.needsAttention.map((x) => `• ${x.name ?? 'A family you do not advise'}: ${stageName(x.stage)}, ${x.days} days`).join('\n')}` : 'No family is past its usual time in a stage.', links: [{ to: '/advisor', label: 'This week' }], used: ['the dashboard'] };
    }
    case 'families': {
      const d = await api.teamDashboard();
      return { text: `${d.families} families. ${d.stages.filter((s) => s.families).map((s) => `${stageName(s.stage)}: ${s.families}`).join(', ') || 'None in a stage yet'}.`, links: [{ to: '/advisor', label: 'This week' }], used: ['the dashboard'] };
    }
    default:
      return { text: '', links: [], used: [] };
  }
}
