import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { QUESTIONS } from '../../content';
import type { Answer, ShareLevel } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

export default function Questions() {
  const me = useUser();
  const { data, error } = useLoad(async () => {
    const f = await api.myFamily();
    const [answers, members] = await Promise.all([api.answers(f.id), api.familyMembers(f.id)]);
    return { answers, members };
  }, []);
  if (!data) return <Loading error={error} />;
  const mine = new Map(data.answers.filter((a) => a.userId === me.id).map((a) => [a.questionId, a]));
  const shared = data.answers.filter((a) => a.userId !== me.id);
  const nameOf = (id: string) => data.members.find((m) => m.id === id)?.name ?? 'A family member';

  return (
    <>
      <p className="dc-crumb"><Link to="/family/discovery">Discovery</Link><span aria-hidden> / </span>Legacy Snapshot</p>
      <PageHead label="Discovery" title="Your fifteen questions">
        Answer in your own words, in any order. Beside each answer, choose who can read it: only you, you and your advisor, or your family too. You can change it at any time.
      </PageHead>
      {QUESTIONS.map((q, i) => (
        <QuestionCard key={q.id} n={i + 1} q={q} existing={mine.get(q.id)} shared={shared.filter((a) => a.questionId === q.id)} nameOf={nameOf} />
      ))}
    </>
  );
}

function QuestionCard({ n, q, existing, shared, nameOf }: { n: number; q: (typeof QUESTIONS)[number]; existing?: Answer; shared: Answer[]; nameOf: (id: string) => string }) {
  const [text, setText] = useState(existing?.text ?? '');
  const [share, setShare] = useState<ShareLevel>(existing?.sharedWith ?? 'advisor');
  const [base, setBase] = useState({ text: existing?.text ?? '', share: existing?.sharedWith ?? 'advisor' });
  const [saving, setSaving] = useState(false);
  const dirty = text !== base.text || share !== base.share;

  async function save() {
    setSaving(true);
    await api.saveAnswer(q.id, text, share);
    setBase({ text, share });
    setSaving(false);
  }

  return (
    <section className="card q">
      <p className="lbl">{n} · {q.area}</p>
      <h3>{q.text}</h3>
      <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-label={q.text} />
      <div className="qrow">
        <label className="chk">
          Who can read this{' '}
          <select value={share} onChange={(e) => setShare(e.target.value as ShareLevel)}>
            <option value="me">Only me</option>
            <option value="advisor">Me and my advisor</option>
            <option value="family">My family and my advisor</option>
          </select>
        </label>
        <button className="btn" onClick={save} disabled={saving || !dirty}>
          {saving ? 'Saving…' : dirty ? 'Save' : base.text ? 'Saved' : 'Save'}
        </button>
      </div>
      {shared.map((a) => (
        <blockquote key={a.id}><b>{nameOf(a.userId)} shared:</b> {a.text}</blockquote>
      ))}
    </section>
  );
}
