import { useEffect, useRef, useState } from 'react';
import { api } from '../../data';
import { AREAS } from '../../content';
import type { Rating } from '../../data/types';
import { useUser } from '../../auth/AuthContext';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Chart } from '../../ui/motion';
import { AreasOverTime } from '../../ui/areasOverTime';

const DAY = 86400000;

export default function Areas() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const fid = (await api.myFamily()).id;
    const [ratings, history] = await Promise.all([api.ratings(fid), api.ratingHistory(fid)]);
    return { ratings, history };
  }, []);
  if (!data) return <Loading error={error} />;
  const byArea = new Map(data.ratings.map((r) => [r.area, r]));
  const rated = AREAS.filter((a) => byArea.has(a));
  const last = data.ratings.map((r) => r.updatedAt).sort().pop();
  const due = last && Date.now() - Date.parse(last) > 90 * DAY;
  return (
    <>
      <PageHead label="Legacy Snapshot" title="Your ten areas">
        Rate each one twice: where it stands today, and where you hope it will be in a year. Come back every few months and the change shows below. Only you and your advisor see these.
      </PageHead>
      {due && <p className="ot-due" role="status">Your last check-in was {fmtDate(last!.slice(0, 10))}. Move any slider that has changed; each check-in is kept.</p>}
      {rated.length > 0 && (
        <div className="ot-two">
          <section className="card">
            <p className="lbl">Today and in a year</p>
            <Chart type="bar" title="Your ten areas" max={10} height={240}
              labels={rated}
              series={[{ name: 'Today', values: rated.map((a) => byArea.get(a)!.now), colour: '#0C2C55' },
                { name: 'In a year', values: rated.map((a) => byArea.get(a)!.hope), colour: '#C8871F' }]} />
          </section>
          <section className="card">
            <p className="lbl">Over time</p>
            <AreasOverTime history={data.history} userId={me.id} />
          </section>
        </div>
      )}
      <h2 className="ot-h">Check in</h2>
      <p className="muted small ot-hint">Each slider saves as you move it. Saving again on the same day keeps the latest.</p>
      <div className="areas">
        {AREAS.map((a) => <AreaRow key={a} area={a} r={byArea.get(a)} onSaved={reload} />)}
      </div>
    </>
  );
}

function AreaRow({ area, r, onSaved }: { area: string; r?: Rating; onSaved: () => void }) {
  const [now, setNow] = useState(r?.now ?? 5);
  const [hope, setHope] = useState(r?.hope ?? 5);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>(r ? 'saved' : 'idle');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const change = (n: number, h: number) => {
    setNow(n); setHope(h); setState('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { await api.saveRating(area, n, h); setState('saved'); onSaved(); } catch { setState('error'); }
    }, 700);
  };
  return (
    <section className="card area">
      <div className="ot-ahead"><h3>{area}</h3>
        <span className={`ot-st is-${state}`} role="status">{state === 'saving' ? 'Saving…' : state === 'saved' ? (r ? `Saved · ${fmtDate(r.updatedAt.slice(0, 10))}` : 'Saved') : state === 'error' ? 'Not saved. Try again.' : 'Not rated yet'}</span></div>
      <label><span className="ot-lab">Today <b>{now}</b></span><input type="range" min={1} max={10} value={now} onChange={(e) => change(+e.target.value, hope)} /></label>
      <label><span className="ot-lab">In a year <b>{hope}</b></span><input type="range" min={1} max={10} value={hope} onChange={(e) => change(now, +e.target.value)} /></label>
    </section>
  );
}
