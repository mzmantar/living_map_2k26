import Panel from './Panel';
import Badge from './Badge';
import KV from './KV';
import { fmtDur } from '../utils';
import type { Snapshot } from '../types';

export default function MissionProgress({ snap }: { snap: Snapshot }) {
  const m = snap.mission;
  const done = snap.zones.filter((z) => z.status === 'EXPLORED').length;
  return (
    <Panel title="MISSION PROGRESS" right={<Badge label={m.status} />}>
      <KV k="Mission ID" v={m.code} />
      <KV k="Elapsed time" v={fmtDur(m.elapsed_s)} />
      <div className="meter">
        <div className="kv"><span>Explored area</span><b>{m.explored_pct.toFixed(1)}%</b></div>
        <div className="bar"><i className="t-info" style={{ width: `${m.explored_pct}%` }} /></div>
      </div>
      <KV k="Distance traveled" v={`${m.distance_m.toFixed(0)} m`} />
      <KV k="Explored / remaining zones" v={`${done} / ${snap.zones.length - done}`} />
      <div className="zones">
        {snap.zones.map((z) => (
          <div key={z.name} className="zone"><span>{z.name}</span><Badge label={z.status} /></div>
        ))}
      </div>
      <div className="objective"><span>Current objective</span>{m.objective}</div>
    </Panel>
  );
}
