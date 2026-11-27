import Panel from './Panel';
import Badge from './Badge';
import Meter from './Meter';
import KV from './KV';
import { fmtClock, xyz } from '../utils';
import type { Snapshot } from '../types';

export default function RobotStatus({ snap }: { snap: Snapshot }) {
  const w = snap.robots.find((r) => r.role === 'WRITER');
  const e = snap.robots.find((r) => r.role === 'EXECUTOR');
  if (!w || !e) return null;
  const a = snap.mission.executor_active ? e : w;
  return (
    <Panel title="ROBOT STATUS" right={<Badge label={a.state} />}>
      <KV k="Active robot" v={`${a.code}`} />
      <KV k="WRITER / EXECUTOR" v={<><Badge label={w.state} /> <Badge label={e.state} /></>} />
      <Meter label="Battery" value={a.battery} />
      <KV k="Speed" v={`${a.speed.toFixed(2)} m/s`} />
      <KV k="Position X/Y/Z (m)" v={xyz(a)} />
      <KV k="Heading" v={`${a.heading.toFixed(0)}°`} />
      <KV k="Temperature" v={`${a.temperature.toFixed(1)} °C`} />
      <KV k="Communication" v={<Badge label={a.comm_status} />} />
      <KV k="Last update" v={fmtClock(a.last_update)} />
    </Panel>
  );
}
