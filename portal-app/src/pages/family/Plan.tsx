import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { STAGES, stageIndex } from '../../content';
import { fmtH, hoursText } from '../../hours';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

/** The family's plan: the hours Entruvant sets aside for them, stage by stage. Never the team's log. */
export default function Plan() {
  const me = useUser();
  const { data, error } = useLoad(async () => {
    const [plan, f] = await Promise.all([api.myHoursPlan(), api.myFamily()]);
    return { plan, f };
  }, [me.id]);
  if (!data) return <Loading error={error} />;
  const at = stageIndex(data.f.stage);
  const stages = STAGES.filter((s) => data.plan.some((l) => l.stage === s.id));
  const once = data.plan.filter((l) => !l.perYear);
  const lo = once.reduce((n, l) => n + l.allocated, 0), hi = once.reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0);

  return (
    <>
      <PageHead label="Your plan" title="The time set aside for you">
        The hours Entruvant sets aside for your family at each stage: conversations with you, and the reading, writing and preparation behind them. If you need more at any point, ask your advisor.
      </PageHead>
      {data.plan.length === 0 ? (
        <p className="muted">Your advisor has not set out your plan yet. It appears here once they have.</p>
      ) : (
        <>
          <p className="pl-total"><b>{fmtH(lo)}{hi !== lo ? ` to ${fmtH(hi)}` : ''} hours</b> across your journey{data.plan.some((l) => l.perYear) ? ', plus the ongoing support below each year' : ''}.</p>
          <div className="pl-stages">
            {stages.map((s) => {
              const i = stageIndex(s.id);
              const ls = data.plan.filter((l) => l.stage === s.id);
              return (
                <section key={s.id} className={`card pl-stage${i < at ? ' done' : i === at ? ' now' : ''}`}>
                  <div className="pl-head">
                    <div><p className="lbl">{s.step}{i < at ? ' · Done' : i === at ? ' · You are here' : ''}</p><h2>{s.name}</h2></div>
                  </div>
                  <table className="pl-tbl">
                    <tbody>
                      {ls.map((l, k) => (
                        <tr key={k}><td>{l.item}{l.note && <span className="muted small"> · {l.note}</span>}</td><td className="num">{hoursText(l)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
