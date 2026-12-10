// What the assistant can look at. Every tool READS, through a database client that acts as the person
// asking, so the database's own rules decide what comes back: a family member sees what they see in the
// portal (never another person's private thread or "only me" answers), an advisor sees their families.
// Results leave out ids the person never sees, money and file links.
import type { AssistantTool } from './agent.ts';

// deno-lint-ignore no-explicit-any
type Db = { from: (t: string) => any; rpc: (f: string, a?: Record<string, unknown>) => any };
// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

async function q<T = Row[]>(p: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}

const tool = (name: string, description: string, properties: Record<string, unknown> = {}, required: string[] = []) =>
  ({ name, description, strict: true, input_schema: { type: 'object' as const, properties, required, additionalProperties: false } });

const FAMILY_ID = { family_id: { type: ['string', 'null'], description: 'Team only: which family (an id from my_families). Null for all, or for your own family.' } };
const short = (s: unknown, n = 600) => (typeof s === 'string' ? (s.length > n ? s.slice(0, n) + '…' : s) : s);

export interface Me { id: string; name: string; role: 'family' | 'advisor'; familyId?: string; relation?: string }

export function toolsFor(db: Db, me: Me): AssistantTool[] {
  const staff = me.role === 'advisor';
  const famFilter = (input: Record<string, unknown>) => (staff ? (input.family_id as string | null) ?? null : me.familyId ?? null);
  let namesCache: Map<string, string> | null = null;
  async function names() {
    if (namesCache) return namesCache;
    const rows = await q(db.from('profiles').select('id, name'));
    namesCache = new Map(rows.map((r: Row) => [r.id, r.name]));
    return namesCache;
  }
  const nameOf = async (id?: string | null) => (id ? (await names()).get(id) ?? 'someone at Entruvant' : null);

  const tools: AssistantTool[] = [
    {
      label: staff ? 'your families' : 'your family',
      def: tool(staff ? 'my_families' : 'about_me',
        staff ? 'The families you advise, with their stage and members.' : 'Who you are, your family, its stage in the journey, and its members.'),
      run: async () => {
        const fams = staff
          ? await q(db.from('families').select('id, name, stage, tracks').eq('advisor_id', me.id).order('name'))
          : await q(db.from('families').select('id, name, stage, tracks').eq('id', me.familyId));
        const people = await q(db.from('profiles').select('family_id, name, relation, status').eq('role', 'family').in('family_id', fams.map((f: Row) => f.id)));
        return {
          you: { name: me.name, role: staff ? 'Entruvant team' : 'family member', relation: me.relation ?? null },
          families: fams.map((f: Row) => ({
            ...(staff ? { family_id: f.id } : {}), name: f.name, stage: f.stage, discovery_tracks: f.tracks ?? ['family'],
            members: people.filter((p: Row) => p.family_id === f.id && p.status !== 'disabled').map((p: Row) => ({ name: p.name, relation: p.relation, joined: p.status === 'active' })),
          })),
        };
      },
    },
    {
      label: 'tasks',
      def: tool('tasks', 'Tasks you can see: title, who it is for, due date, status and notes.', {
        ...(staff ? FAMILY_ID : {}),
        include_done: { type: 'boolean', description: 'Include finished tasks.' },
      }, staff ? ['family_id', 'include_done'] : ['include_done']),
      run: async (input) => {
        let s = db.from('tasks').select('*').order('due', { nullsFirst: false }).limit(150);
        const fid = famFilter(input);
        if (fid) s = s.eq('family_id', fid);
        if (!input.include_done) s = s.eq('done', false);
        const rows = await q(s);
        return Promise.all(rows.map(async (t: Row) => ({
          title: t.title, for: t.assignee_id ? await nameOf(t.assignee_id) : 'the whole family', due: t.due ?? null,
          status: t.status ?? (t.done ? 'done' : 'to do'), priority: t.priority ?? null, notes: short(t.notes, 400) ?? null,
          ...(staff ? { team_only: t.visibility === 'team', family_id: t.family_id } : {}),
        })));
      },
    },
    {
      label: 'calendar',
      def: tool('calendar', 'Dates coming up: gatherings, Entruvant events, family dates, and monthly connections.', {
        days: { type: 'integer', description: 'How many days ahead, 1 to 365.' },
      }, ['days']),
      run: async (input) => {
        const days = Math.min(Math.max(Number(input.days) || 60, 1), 365);
        const until = Date.now() + days * 864e5, now = Date.now() - 864e5;
        const inRange = (iso: string) => { const t = new Date(iso).getTime(); return t >= now && t <= until; };
        if (staff) {
          const [events, conns] = await Promise.all([q(db.rpc('team_events')), q(db.rpc('staff_connections', { fid: null }))]);
          return {
            events: (events as Row[]).filter((e) => inRange(e.starts)).map((e) => ({ title: e.title, kind: e.kind, starts: e.starts, ends: e.ends, place: e.place, family: e.family_name ?? null, confirmed: e.date_status === 'confirmed', published: e.published })),
            monthly_connections: (conns as Row[]).filter((c) => c.status === 'scheduled' && inRange(c.starts_at)).map((c) => ({ with: c.member_name, family: c.family_name, starts: c.starts_at, run_by: c.runner_name, prepared: !!c.prep_at })),
          };
        }
        const [events, conns] = await Promise.all([q(db.rpc('my_calendar')), q(db.rpc('my_connections'))]);
        return {
          events: (events as Row[]).filter((e) => inRange(e.starts)).map((e) => ({ title: e.title, kind: e.kind, starts: e.starts, ends: e.ends, place: e.place, confirmed: e.date_status === 'confirmed', reply_by: e.reply_by, your_family_replies: e.replies })),
          your_monthly_connections: (conns as Row[]).filter((c) => c.status === 'scheduled' && inRange(c.starts_at)).map((c) => ({ starts: c.starts_at, with: c.runner_name, place: c.place, agenda: c.agenda, you_prepared: !!c.prep_at })),
        };
      },
    },
    {
      label: 'the Academy',
      def: tool('academy', staff
        ? 'Monthly connections you run or advise on: preparation, progress and notes, including team-only notes.'
        : 'Your monthly connections (agenda, your preparation, notes written for you, next steps) and the courses open to you with your progress.',
        staff ? FAMILY_ID : {}, staff ? ['family_id'] : []),
      run: async (input) => {
        if (staff) {
          const rows = await q(db.rpc('staff_connections', { fid: famFilter(input) }));
          return (rows as Row[]).filter((c) => c.status !== 'cancelled').map((c) => ({
            participant: c.member_name, family: c.family_name, starts: c.starts_at, status: c.status, run_by: c.runner_name, agenda: c.agenda,
            preparation: c.prep_at ? { moved: c.prep_moved, stalled: c.prep_stalled, help: c.prep_help } : null,
            progress: c.progress, notes_for_participant: c.shared_notes, team_only_notes: c.private_notes, next_steps: c.next_steps, development: c.development,
          }));
        }
        const [conns, courses, lessons, done] = await Promise.all([
          q(db.rpc('my_connections')), q(db.from('courses').select('id, title, stage, program')), q(db.from('lessons').select('id, course_id')),
          q(db.from('lesson_progress').select('lesson_id').eq('user_id', me.id)),
        ]);
        const finished = new Set(done.map((d: Row) => d.lesson_id));
        return {
          monthly_connections: (conns as Row[]).map((c) => ({ starts: c.starts_at, status: c.status, with: c.runner_name, agenda: c.agenda,
            your_preparation: c.prep_at ? { moved: c.prep_moved, stalled: c.prep_stalled, help: c.prep_help } : null,
            progress: c.progress, notes_for_you: c.shared_notes, next_steps: c.next_steps, development: c.development })),
          courses: courses.map((c: Row) => {
            const ls = lessons.filter((l: Row) => l.course_id === c.id);
            return { title: c.title, program: c.program ?? null, lessons: ls.length, you_completed: ls.filter((l: Row) => finished.has(l.id)).length };
          }),
        };
      },
    },
    {
      label: 'documents',
      def: tool('documents', 'The documents you can see: title, kind and date. Use read_document for the words of one.', staff ? FAMILY_ID : {}, staff ? ['family_id'] : []),
      run: async (input) => {
        let s = db.from('documents').select('id, title, kind, status, created_at, published_at, file_name, family_id').order('created_at', { ascending: false }).limit(100);
        const fid = famFilter(input);
        if (fid) s = s.eq('family_id', fid);
        return (await q(s)).map((d: Row) => ({ document_id: d.id, title: d.title, kind: d.kind, status: d.status, date: d.published_at ?? d.created_at, uploaded_file: !!d.file_name }));
      },
    },
    {
      label: 'a document',
      def: tool('read_document', 'The words of one document you can see.', { document_id: { type: 'string', description: 'From documents.' } }, ['document_id']),
      run: async (input) => {
        const d = await q<Row | null>(db.from('documents').select('title, kind, status, body, file_name').eq('id', String(input.document_id)).maybeSingle());
        if (!d) return { error: 'Not found, or not yours to read.' };
        return { title: d.title, kind: d.kind, status: d.status, text: d.body || (d.file_name ? `An uploaded file (${d.file_name}). Its contents can be opened in Documents; I cannot read files.` : '') };
      },
    },
    {
      label: 'messages',
      def: tool('messages', staff
        ? 'Recent messages in one family’s shared thread.'
        : 'Recent messages: your family’s shared thread with your advisor, and your private thread with them.', {
        ...(staff ? { family_id: { type: 'string', description: 'Which family.' } } : { thread: { type: 'string', enum: ['family', 'private'], description: 'Which thread.' } }),
        limit: { type: 'integer', description: 'How many of the latest, up to 40.' },
      }, staff ? ['family_id', 'limit'] : ['thread', 'limit']),
      run: async (input) => {
        const n = Math.min(Math.max(Number(input.limit) || 15, 1), 40);
        let s = db.from('messages').select('from_user_id, body, at, private_to');
        if (staff) s = s.eq('family_id', String(input.family_id)).is('private_to', null);
        else s = input.thread === 'private' ? s.eq('family_id', me.familyId).eq('private_to', me.id) : s.eq('family_id', me.familyId).is('private_to', null);
        const rows = (await q(s.order('at', { ascending: false }).limit(n))).reverse();
        return Promise.all(rows.map(async (m: Row) => ({ from: m.from_user_id === me.id ? 'you' : await nameOf(m.from_user_id), at: m.at, text: short(m.body, 1500) })));
      },
    },
    {
      label: 'giving',
      def: tool('giving', 'The giving strategy you can see: purpose, principles and focus areas. Never amounts.', staff ? FAMILY_ID : {}, staff ? ['family_id'] : []),
      run: async (input) => {
        let s = db.from('giving_strategies').select('title, purpose, principles, status, version, family_id, giving_areas(name, description, next_step, position)').order('version', { ascending: false }).limit(10);
        const fid = famFilter(input);
        if (fid) s = s.eq('family_id', fid);
        return (await q(s)).map((g: Row) => ({
          title: g.title, status: g.status, version: g.version, purpose: short(g.purpose, 2000), principles: short(g.principles, 2000),
          focus_areas: [...(g.giving_areas ?? [])].sort((a: Row, b: Row) => a.position - b.position).map((a: Row) => ({ name: a.name, description: short(a.description, 400), next_step: a.next_step || null })),
        }));
      },
    },
  ];
  return tools;
}
