import { useState } from 'react';
import { api } from '../../data';
import { AREAS } from '../../content';
import type { Rating } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

export default function Areas() {
  const { data, error } = useLoad(async () => api.ratings((await api.myFamily()).id), []);
  if (!data) return <Loading error={error} />;
  const byArea = new Map(data.map((r) => [r.area, r]));
  return (
    <>
      <PageHead label="Legacy Snapshot" title="Your ten areas">
        Rate each one twice: where it stands today, and where you hope it will be in a year. Only you and your advisor see these.
      </PageHead>
      <div className="areas">
        {AREAS.map((a) => <AreaRow key={a} area={a} r={byArea.get(a)} />)}
      </div>
    </>
  );
}

function AreaRow({ area, r }: { area: string; r?: Rating }) {
  const [now, setNow] = useState(r?.now ?? 5);
  const [hope, setHope] = useState(r?.hope ?? 5);
  const [saved, setSaved] = useState(!!r);
  const set = (f: (n: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => { f(+e.target.value); setSaved(false); };
  return (
    <section className="card area">
      <h3>{area}</h3>
      <label>Today <b>{now}</b><input type="range" min={1} max={10} value={now} onChange={set(setNow)} /></label>
      <label>In a year <b>{hope}</b><input type="range" min={1} max={10} value={hope} onChange={set(setHope)} /></label>
      <button className="btn ghost" disabled={saved} onClick={async () => { await api.saveRating(area, now, hope); setSaved(true); }}>
        {saved ? 'Saved' : 'Save'}
      </button>
    </section>
  );
}
