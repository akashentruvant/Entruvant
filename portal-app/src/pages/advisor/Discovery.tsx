import { useState } from 'react';
import { api } from '../../data';
import type { Family, User } from '../../data/types';
import { TRACKS, questionId, type DTrack, type Track } from '../../discovery';
import { familyTracks } from '../family/Discovery';
import { useLoad } from '../../ui/hooks';
import { Loading } from '../../ui/bits';

/**
 * Staff view of a family's Discovery: which tracks it walks, and for each member the ratings and the answers
 * they chose to share with their advisor, laid out in the order of the report. Reading answers is logged.
 */
export default function AdvisorDiscovery({ family, members, reload }: { family: Family; members: User[]; reload: () => void }) {
  const tracks = familyTracks(family.tracks);
  const [track, setTrack] = useState<Track>(tracks[0].id);
  const [who, setWho] = useState(members[0]?.id ?? '');
  const [note, setNote] = useState('');
  const { data, error } = useLoad(async () => ({ answers: await api.answers(family.id), ratings: await api.ratings(family.id) }), [family.id]);
  const t = tracks.find((x) => x.id === track) ?? tracks[0];

  async function toggle(id: Track, on: boolean) {
    const next = TRACKS.map((x) => x.id).filter((x) => (x === id ? on : tracks.some((y) => y.id === x)));
    if (!next.length) return setNote('A family walks at least one track.');
    setNote('');
    try { await api.setTracks(family.id, next); reload(); } catch (e) { setNote((e as Error).message); }
  }

  if (!data) return <Loading error={error} />;
  const person = members.find((m) => m.id === who);
  const mine = data.answers.filter((a) => a.userId === who && a.text.trim());
  const rs = data.ratings.filter((r) => r.userId === who);
  const rated = t.areas.map((a) => rs.find((r) => r.area === a.id)).filter(Boolean) as typeof rs;
  const avg = (k: 'now' | 'hope') => (rated.length ? (rated.reduce((n, r) => n + r[k], 0) / rated.length).toFixed(1) : '–');

  async function draft() {
    if (!person) return;
    const d = await api.saveDocument({ familyId: family.id, forUserId: person.id, kind: 'discovery', title: `${t.short === 'Family' ? 'Discovery' : t.name} Report: ${person.name}`, body: skeleton(t, person.name, rs) });
    setNote(`Draft “${d.title}” saved in Documents. It stays with the team until you publish it.`);
  }

  return (
    <>
      <section className="card">
        <p className="lbl">Tracks this family walks</p>
        <div className="row" style={{ borderTop: 0, paddingTop: 0 }}>
          {TRACKS.map((x) => (
            <label key={x.id} className="small"><input type="checkbox" checked={tracks.some((y) => y.id === x.id)} onChange={(e) => toggle(x.id, e.target.checked)} /> {x.name}</label>
          ))}
        </div>
        <p className="muted small" style={{ margin: 0 }}>Family members see the questions for each track ticked here, and answer them under Discovery.</p>
        {note && <p className="small" role="status" style={{ margin: 0 }}>{note}</p>}
      </section>

      <div className="card slim">
        {tracks.length > 1 && (
          <label className="inl">Track
            <select value={t.id} onChange={(e) => setTrack(e.target.value as Track)}>{tracks.map((x) => <option key={x.id} value={x.id}>{x.short}</option>)}</select>
          </label>
        )}
        <label className="inl">Member
          <select value={who} onChange={(e) => setWho(e.target.value)}>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        </label>
        <span className="muted small" style={{ flex: 1 }}>Only answers the person shared with their advisor appear. Opening this tab is recorded and shown to the family.</span>
        <button className="btn secondary" onClick={draft} disabled={!person}>Start the report draft</button>
      </div>

      <section className="card">
        <div className="between"><p className="lbl">Numerical snapshot</p><span className="small"><b>{rated.length}</b> of 10 areas rated · average today <b>{avg('now')}</b> · in a year <b>{avg('hope')}</b></span></div>
        <table className="dk-table">
          <thead><tr><th>Area</th><th>Today</th><th>In a year</th><th>Answered</th></tr></thead>
          <tbody>
            {t.areas.map((a) => {
              const r = rs.find((x) => x.area === a.id);
              const n = a.questions.filter((_, i) => mine.some((x) => x.questionId === questionId(a.id, i))).length;
              return <tr key={a.id}><td>{a.name}</td><td>{r?.now ?? '–'}</td><td>{r?.hope ?? '–'}</td><td>{n} of 10</td></tr>;
            })}
          </tbody>
        </table>
      </section>

      {t.areas.map((a, ai) => {
        const qs = a.questions.map((q, i) => ({ q, ans: mine.find((x) => x.questionId === questionId(a.id, i)) })).filter((x) => x.ans);
        return (
          <details key={a.id} className="card dk-ans" open={qs.length > 0 && ai < 2}>
            <summary><span><span className="lbl">Section {ai + 1}</span> <b>{a.name}</b></span><small className="muted">{qs.length ? `${qs.length} answered` : 'Nothing shared yet'}</small></summary>
            {qs.map(({ q, ans }) => (
              <div key={q} className="dk-qa"><p className="small muted">{q}</p><p>{ans!.text}</p></div>
            ))}
          </details>
        );
      })}
    </>
  );
}

/** The report's outline, as in the sample Discovery Report, with the person's ratings filled in. */
function skeleton(t: DTrack, name: string, rs: { area: string; now: number; hope: number }[]) {
  const rows = t.areas.map((a) => { const r = rs.find((x) => x.area === a.id); return `${a.name}: ${r ? `${r.now}/10 today, ${r.hope}/10 hoped for in a year` : 'not rated'}`; });
  return [
    `${t.name} · Report for ${name}`, '', 'This report is private to the person it is written for. Before publishing, confirm with them who may read it.', '',
    'OVERALL SUMMARY', '[Who this person is, what stands out, the consistent pattern.]', '',
    'NUMERICAL SNAPSHOT (self-ratings)', ...rows, '', 'High-level pattern', '- Highest confidence: ', '- Lowest self-ratings: ', '- Interpretation: ', '',
    ...t.areas.flatMap((a, i) => [`SECTION ${i + 1}: ${a.name.toUpperCase()}`, 'What they appear strong at', '', 'Where the gaps appear', '', 'Development reflection', '', 'Practical actions', '1. ', '2. ', '3. ', '']),
    'PRIORITIES FOR THE BLUEPRINT', '1. ', '2. ', '3. ',
  ].join('\n');
}
