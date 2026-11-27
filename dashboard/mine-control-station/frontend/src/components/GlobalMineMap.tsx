import { useState } from 'react';
import Panel from './Panel';
import Badge from './Badge';
import KV from './KV';
import MineMap from './MineMap';
import { fmtClock, pretty, xyz } from '../utils';
import type { MapData, Sel, Snapshot } from '../types';

function Detail({ sel, snap, close }: { sel: Sel; snap: Snapshot; close: () => void }) {
  let title = '', body: JSX.Element | null = null;
  if (sel.kind === 'point') {
    title = sel.s === 0 && sel.segment === 'main' ? 'Mine entrance' : `Tunnel point (${sel.segment})`;
    body = <><KV k="X / Y / Z (m)" v={xyz(sel)} /><KV k="Arc length" v={`${sel.s.toFixed(0)} m`} /><KV k="Status" v={sel.explored ? 'EXPLORED' : 'UNEXPLORED'} /></>;
  } else if (sel.kind === 'beacon') {
    const b = snap.beacons.find((e) => e.id === sel.id);
    if (b) { title = `Beacon ${b.code}`; body = <><KV k="X / Y / Z (m)" v={xyz(b)} /><KV k="State" v={<Badge label={b.state} />} /><KV k="Battery" v={`${b.battery.toFixed(0)}%`} /><KV k="Link quality" v={`${b.comm_quality.toFixed(0)}%`} /><KV k="Map version" v={`v${b.map_version}`} /><KV k="Last update" v={fmtClock(b.last_update)} /></>; }
  } else if (sel.kind === 'hazard') {
    const h = snap.hazards.find((e) => e.id === sel.id);
    if (h) { title = `H${String(h.id).padStart(2, '0')} ${pretty(h.kind)}`; body = <><KV k="X / Y / Z (m)" v={xyz(h)} /><KV k="Severity" v={<Badge label={h.severity} />} /><KV k="Confidence" v={`${Math.round(h.confidence * 100)}%`} /><KV k="Status" v={<Badge label={h.status} />} /><KV k="Detected" v={fmtClock(h.detected_at)} /></>; }
  } else if (sel.kind === 'robot') {
    const r = snap.robots.find((e) => e.id === sel.id);
    if (r) { title = r.code; body = <><KV k="X / Y / Z (m)" v={xyz(r)} /><KV k="State" v={<Badge label={r.state} />} /><KV k="Battery" v={`${r.battery.toFixed(1)}%`} /><KV k="Speed" v={`${r.speed.toFixed(2)} m/s`} /><KV k="Heading" v={`${r.heading.toFixed(0)}°`} /><KV k="Temperature" v={`${r.temperature.toFixed(1)} °C`} /><KV k="Comm" v={<Badge label={r.comm_status} />} /></>; }
  } else {
    const d = snap.drone;
    title = 'DRONE'; body = <><KV k="X / Y / Z (m)" v={xyz(d)} /><KV k="State" v={<Badge label={d.state} />} /><KV k="Altitude" v={`${d.altitude.toFixed(1)} m`} /><KV k="Battery" v={`${d.battery.toFixed(0)}%`} /><KV k="Target" v={d.target} /></>;
  }
  if (!body) return null;
  return <div className="detail"><header><b>{title}</b><button onClick={close} aria-label="Close">×</button></header>{body}</div>;
}

export default function GlobalMineMap({ snap, map }: { snap: Snapshot; map: MapData | null }) {
  const [sel, setSel] = useState<Sel | null>(null);
  return (
    <Panel title="GLOBAL MINE MAP" className="c-global" right={<span className="dim">scroll = zoom · drag = pan · click = coordinates</span>}>
      {map ? (
        <div className="global-wrap">
          <MineMap snap={snap} map={map} mode="global" selected={sel} onSelect={setSel} />
          {sel && <Detail sel={sel} snap={snap} close={() => setSel(null)} />}
          <ul className="legend">
            <li><i className="lg-solid" />Explored tunnel</li><li><i className="lg-dash" />Unexplored / frontier</li>
            <li><i className="lg-w" />WRITER</li><li><i className="lg-e" />EXECUTOR</li><li><i className="lg-b" />Beacon</li>
            <li><i className="lg-h" />Hazard</li><li><i className="lg-d" />Drone target</li>
          </ul>
        </div>
      ) : <div className="empty">Loading map…</div>}
    </Panel>
  );
}
