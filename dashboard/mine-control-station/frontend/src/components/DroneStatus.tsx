import Panel from './Panel';
import Badge from './Badge';
import Meter from './Meter';
import KV from './KV';
import { xyz } from '../utils';
import type { Snapshot } from '../types';

export default function DroneStatus({ snap }: { snap: Snapshot }) {
  const d = snap.drone;
  return (
    <Panel title="DRONE STATUS" right={<Badge label={d.state} />}>
      <Meter label="Battery" value={d.battery} />
      <KV k="Altitude" v={`${d.altitude.toFixed(1)} m`} />
      <KV k="Position X/Y/Z (m)" v={xyz(d)} />
      <KV k="LiDAR" v={<Badge label={d.lidar_status} />} />
      <KV k="Current target" v={d.target} />
      <div className="objective"><span>Inspection result</span>{d.inspection_result}</div>
    </Panel>
  );
}
