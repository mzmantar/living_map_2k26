import Panel from './Panel';
import Badge from './Badge';
import { fmtClock, pretty } from '../utils';
import type { Snapshot } from '../types';

export default function HazardsTable({ snap }: { snap: Snapshot }) {
  return (
    <Panel title="HAZARDS" right={<span className="dim">{snap.hazards.length} logged</span>}>
      <div className="scroll">
        <table>
          <thead><tr><th>Type</th><th>Severity</th><th>Conf.</th><th>X</th><th>Y</th><th>Z</th><th>Time</th><th>Status</th></tr></thead>
          <tbody>
            {[...snap.hazards].reverse().map((h) => (
              <tr key={h.id}>
                <td>H{String(h.id).padStart(2, '0')} {pretty(h.kind)}</td>
                <td><Badge label={h.severity} /></td>
                <td>{Math.round(h.confidence * 100)}%</td>
                <td>{h.x.toFixed(1)}</td><td>{h.y.toFixed(1)}</td><td>{h.z.toFixed(1)}</td>
                <td>{fmtClock(h.detected_at)}</td>
                <td><Badge label={h.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
