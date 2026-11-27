import Panel from './Panel';
import Badge from './Badge';
import { toneOf } from '../utils';
import type { Snapshot } from '../types';

export default function GatewayPanel({ snap }: { snap: Snapshot }) {
  const g = snap.gateway;
  const [wb, bg, gs, sc] = g.links;
  const total = g.rx + g.lost;
  const nodes = ['WRITER', `BEACONS ×${snap.beacons.length}`, 'GATEWAY', 'SATELLITE', 'CONTROL'];
  const arrows = [['⇄', wb], ['⇄', bg], ['→', gs], ['→', sc]] as const;
  return (
    <Panel title="GATEWAY / COMMUNICATION" right={<Badge label={wb.state} />}>
      <div className="chain">
        {nodes.map((n, i) => (
          <span key={n} className="chain-i">
            <span className="node">{n}</span>
            {i < arrows.length && <span className={`arrow tx-${toneOf(arrows[i][1].state)}`}>{arrows[i][0]}</span>}
          </span>
        ))}
      </div>
      <table className="links">
        <tbody>
          {g.links.map((l) => (
            <tr key={l.id}><td>{l.label}</td><td><Badge label={l.state} /></td><td>{l.quality}%</td><td>{l.latency_ms} ms</td></tr>
          ))}
        </tbody>
      </table>
      <div className="packets">
        <div><span>Packets RX</span><b>{g.rx}</b></div>
        <div><span>Lost</span><b>{total ? ((g.lost / total) * 100).toFixed(1) : '0.0'}%</b></div>
        <div><span>Rate</span><b>{g.rate_pps} pkt/s</b></div>
        <div><span>Last packet</span><b>{g.age_s.toFixed(0)} s ago</b></div>
      </div>
      <span className="hidden">{sc.id}</span>
    </Panel>
  );
}
