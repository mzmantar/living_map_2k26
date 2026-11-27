import Panel from './Panel';
import Badge from './Badge';
import MineMap from './MineMap';
import type { MapData, Snapshot } from '../types';

export default function LocalMap({ snap, map }: { snap: Snapshot; map: MapData | null }) {
  const v = Math.max(...snap.beacons.map((b) => b.map_version), 1);
  return (
    <Panel title="LOCAL MAP / SLAM" className="c-map" right={<><span className="dim">map v{v} · follows {snap.mission.executor_active ? 'EXECUTOR' : 'WRITER'}</span> <Badge label={snap.mission.status} /></>}>
      {map ? <MineMap snap={snap} map={map} mode="local" /> : <div className="empty">Loading map…</div>}
    </Panel>
  );
}
