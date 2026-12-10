import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Answer, Rating, ShareLevel } from '../../data/types';
import { TRACKS, questionId, type DArea, type Track } from '../../discovery';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { QUESTIONS } from '../../content';

/** The tracks a family walks, in the website's order. */
export const familyTracks = (t?: Track[]) => TRACKS.filter((x) => (t?.length ? t : ['family']).includes(x.id));

function useDiscovery() {
  const me = useUser();
  return useLoad(async () => {
    const f = await api.myFamily();
    const [answers, ratings, members] = await Promise.all([api.answers(f.id), api.ratings(f.id), api.familyMembers(f.id)]);
    return { family: f, mine: answers.filter((a) => a.userId === me.id), others: answers.filter((a) => a.userId !== me.id), ratings: ratings.filter((r) => r.userId === me.id), members };
  }, [me.id]);
}

const answered = (mine: Answer[], a: DArea) => a.questions.filter((_, i) => mine.some((x) => x.questionId === questionId(a.id, i) && x.text.trim())).length;

/** Overview: one card per track, each listing its ten areas with progress and your ratings. */
export default function Discovery() {
  const { data, error } = useDiscovery();
  const [pick, setPick] = useState<Track | null>(null);
  if (!data) return <Loading error={error} />;
  const tracks = familyTracks(data.family.tracks);
  const t = tracks.find((x) => x.id === pick) ?? tracks[0];
  const done = t.areas.reduce((n, a) => n + answered(data.mine, a), 0);
  const total = t.areas.length * 10;

  return (
    <>
      <PageHead label="Discovery" title={tracks.length > 1 ? 'Your Discovery' : t.name}>
        A hundred questions across ten areas, in your own words and at your own pace. Answer before your conversations with your advisor, or instead of some of them. Choose who reads each answer; nothing is shared unless you say so.
      </PageHead>

      {tracks.length > 1 && (
        <div className="tabs" role="tablist">
          {tracks.map((x) => <button key={x.id} role="tab" aria-selected={x.id === t.id} className={x.id === t.id ? 'on' : ''} onClick={() => setPick(x.id)}>{x.short}</button>)}
        </div>
      )}

      <section className="card dk-intro">
        <div>
          <p className="lbl">{t.name}</p>
          <p className="dk-who">{t.who}</p>
        </div>
        <dl className="dk-out">
          <div><dt>What you receive</dt><dd>{t.report}</dd></div>
          <div><dt>What it leads to</dt><dd>{t.blueprint}</dd></div>
        </dl>
        <div className="dk-prog">
          <span><b>{done}</b> of {total} answered</span>
          <div className="bar"><i style={{ width: `${Math.round((done / total) * 100)}%` }} /></div>
        </div>
      </section>

      <Snapshot familyId={data.family.id} />

      <AreaExplorer areas={t.areas} mine={data.mine} ratings={data.ratings} />
    </>
  );
}

/** Photographs for the explorer, in area order. Seven pictures for ten areas, so three repeat. */
const AREA_IMG: [string, string][] = [
  ['in_pray', '50% 40%'], ['walk3', '50% 50%'], ['cn_walk', '50% 45%'], ['gen2', '35% 40%'], ['mentor', '50% 35%'],
  ['bk_plan', '50% 50%'], ['cn_table', '45% 35%'], ['gen2', '70% 50%'], ['bk_plan', '20% 60%'], ['in_pray', '30% 60%'],
];
const imgOf = (i: number) => ({ src: `${import.meta.env.BASE_URL}img/journey/${AREA_IMG[i % AREA_IMG.length][0]}.webp`, pos: AREA_IMG[i % AREA_IMG.length][1] });

/** The ten areas as an explorer: a photograph, the open area on a card over it, and ten tabs beneath.
 *  Opens on the first area you have not finished. Each tab's underline is how much of it you have answered. */
function AreaExplorer({ areas, mine, ratings }: { areas: DArea[]; mine: Answer[]; ratings: Rating[] }) {
  const start = Math.max(0, areas.findIndex((a) => answered(mine, a) < 10));
  const [i, setI] = useState(start);
  const a = areas[i];
  const n = answered(mine, a);
  const r = ratings.find((x) => x.area === a.id);
  const nextQ = a.questions.find((_, k) => !mine.some((x) => x.questionId === questionId(a.id, k) && x.text.trim()));
  const go = (k: number) => setI((k + areas.length) % areas.length);
  const img = imgOf(i);
  const num = String(i + 1).padStart(2, '0');
  return (
    <section className="dx" aria-label="The ten areas">
      <div className="dx-top">
        <p className="lbl">Explore the ten areas</p>
        <div className="dx-arrows">
          <button onClick={() => go(i - 1)} aria-label="Previous area">‹</button>
          <button onClick={() => go(i + 1)} aria-label="Next area">›</button>
        </div>
      </div>
      <div className="dx-stage">
        <div className="dx-pic"><img key={img.src + i} src={img.src} alt="" style={{ objectPosition: img.pos }} /></div>
        <article className="dx-card" key={a.id} aria-live="polite">
          <p className="dx-k">{num} · Area {i + 1} of {areas.length}</p>
          <h2>{a.name}</h2>
          <p className="dx-intro">{a.intro}</p>
          {nextQ && n < 10 && <p className="dx-next"><span>{n ? 'Next question' : 'The first question'}</span>{nextQ}</p>}
          <p className="dx-meta">{n === 10 ? 'All ten answered' : `${n} of 10 answered`}{r ? ` · Today ${r.now}, in a year ${r.hope}` : ' · Not rated yet'}</p>
          <Link className="dx-go" to={`/family/discovery/${a.id}`}>
            <span>{n === 0 ? 'Begin this area' : n === 10 ? 'Read your answers' : 'Continue'}</span><i aria-hidden="true">→</i>
          </Link>
        </article>
      </div>
      <div className="dx-tabs" role="tablist" aria-label="Areas">
        {areas.map((x, k) => {
          const m = answered(mine, x);
          const im = imgOf(k);
          return (
            <button key={x.id} role="tab" aria-selected={k === i} className={`dx-tab${k === i ? ' on' : ''}`} onClick={() => setI(k)} title={x.name}>
              <img src={im.src} alt="" style={{ objectPosition: im.pos }} />
              <span className="dx-tn">{String(k + 1).padStart(2, '0')}</span>
              {k === i && <span className="dx-tl">{x.name}</span>}
              <i className="dx-prog" style={{ width: `${m * 10}%` }} aria-hidden="true" />
              <span className="sr-only">{m} of 10 answered</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** One area: rate it, then answer its ten questions. */
/** The fifteen Legacy Snapshot questions, which live with Discovery rather than in a tab of their own. */
function Snapshot({ familyId }: { familyId: string }) {
  const me = useUser();
  const { data } = useLoad(() => api.answers(familyId), [familyId]);
  const mine = new Set((data ?? []).filter((a) => a.userId === me.id && QUESTIONS.some((q) => q.id === a.questionId)).map((a) => a.questionId)).size;
  return (
    <Link to="/family/questions" className="card dk-snap">
      <div>
        <p className="lbl">Legacy Snapshot</p>
        <b>Your fifteen questions</b>
        <span className="muted small">Where most families begin. {data ? `${mine} of ${QUESTIONS.length} answered.` : ''}</span>
      </div>
      <span className="btn secondary">{mine ? 'Continue' : 'Begin'}</span>
    </Link>
  );
}

export function DiscoveryArea() {
  const { area = '' } = useParams();
  const { data, error, reload } = useDiscovery();
  if (!data) return <Loading error={error} />;
  const track = TRACKS.find((t) => t.areas.some((a) => a.id === area));
  const a = track?.areas.find((x) => x.id === area);
  if (!track || !a || !familyTracks(data.family.tracks).some((t) => t.id === track.id)) return <p className="err">This area is not part of your Discovery.</p>;
  const idx = track.areas.indexOf(a);
  const prev = track.areas[idx - 1], next = track.areas[idx + 1];
  const nameOf = (id: string) => data.members.find((m) => m.id === id)?.name ?? 'A family member';

  return (
    <>
      <p className="small"><Link to="/family/discovery">← {track.name}</Link></p>
      <PageHead label={`${track.short} · Area ${idx + 1} of 10`} title={a.name}>{a.intro}</PageHead>
      <RateArea key={a.id} area={a.id} existing={data.ratings.find((r) => r.area === a.id)} onSaved={reload} />
      {a.questions.map((q, i) => {
        const qid = questionId(a.id, i);
        return <QuestionCard key={qid} n={i + 1} qid={qid} text={q} existing={data.mine.find((x) => x.questionId === qid)}
          shared={data.others.filter((x) => x.questionId === qid)} nameOf={nameOf} />;
      })}
      <nav className="dk-pager" aria-label="Areas">
        {prev ? <Link className="btn secondary" to={`/family/discovery/${prev.id}`}>← {prev.name}</Link> : <span />}
        {next ? <Link className="btn" to={`/family/discovery/${next.id}`}>{next.name} →</Link> : <Link className="btn" to="/family/discovery">Back to all areas</Link>}
      </nav>
    </>
  );
}

function RateArea({ area, existing, onSaved }: { area: string; existing?: Rating; onSaved: () => void }) {
  const [now, setNow] = useState(existing?.now ?? 5);
  const [hope, setHope] = useState(existing?.hope ?? 7);
  const [busy, setBusy] = useState(false);
  const dirty = !existing || existing.now !== now || existing.hope !== hope;
  return (
    <section className="card dk-rate">
      <p className="lbl">Rate this area</p>
      <p className="muted small" style={{ margin: 0 }}>From 1 to 10: where it is today, and where you hope it will be in a year. Only you and your advisor see your ratings.</p>
      <div className="dk-sliders">
        <label>Today <b>{now}</b><input type="range" min={1} max={10} value={now} onChange={(e) => setNow(+e.target.value)} /></label>
        <label>In a year <b>{hope}</b><input type="range" min={1} max={10} value={hope} onChange={(e) => setHope(+e.target.value)} /></label>
        <button className="btn secondary" disabled={busy || !dirty} onClick={async () => { setBusy(true); await api.saveRating(area, now, hope); setBusy(false); onSaved(); }}>
          {busy ? 'Saving…' : dirty ? 'Save rating' : 'Saved'}
        </button>
      </div>
    </section>
  );
}

export function QuestionCard({ n, qid, text: q, existing, shared, nameOf }: { n: number; qid: string; text: string; existing?: Answer; shared: Answer[]; nameOf: (id: string) => string }) {
  const [text, setText] = useState(existing?.text ?? '');
  const [share, setShare] = useState<ShareLevel>(existing?.sharedWith ?? 'advisor');
  const [base, setBase] = useState({ text: existing?.text ?? '', share: existing?.sharedWith ?? 'advisor' });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const dirty = text !== base.text || share !== base.share;

  async function save() {
    setSaving(true); setErr('');
    try { await api.saveAnswer(qid, text, share); setBase({ text, share }); } catch (e) { setErr((e as Error).message); }
    setSaving(false);
  }

  return (
    <section className="card q">
      <p className="lbl">Question {n}</p>
      <h3>{q}</h3>
      <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => dirty && text.trim() && save()} aria-label={q} />
      <div className="qrow">
        <label className="chk">
          Who can read this{' '}
          <select value={share} onChange={(e) => setShare(e.target.value as ShareLevel)}>
            <option value="me">Only me</option>
            <option value="advisor">Me and my advisor</option>
            <option value="family">My family and my advisor</option>
          </select>
        </label>
        <button className="btn" onClick={save} disabled={saving || !dirty}>{saving ? 'Saving…' : dirty ? 'Save' : base.text ? 'Saved' : 'Save'}</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {shared.map((a) => <blockquote key={a.id}><b>{nameOf(a.userId)} shared:</b> {a.text}</blockquote>)}
    </section>
  );
}
