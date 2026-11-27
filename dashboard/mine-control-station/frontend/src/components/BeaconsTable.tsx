import Panel from './Panel';
import Badge from './Badge';
import { fmtClock } from '../utils';
import type { Snapshot } from '../types';

export default function BeaconsTable({ snap }: { snap: Snapshot }) {
  return (
    <Panel title="BEACON POSITIONS" right={<span className="dim">origin (0,0,0) = mine entrance</span>}>
      <div className="scroll">
        <table>
          <thead><tr><th>Beacon</th><th>X</th><th>Y</th><th>Z</th><th>Batt.</th><th>Link</th><th>State</th><th>Map v</th><th>Updated</th></tr></thead>
          <tbody>
            {snap.beacons.map((b) => (
              <tr key={b.id}>
                <td>{b.code}</td>
                <td>{b.x.toFixed(1)}</td><td>{b.y.toFixed(1)}</td><td>{b.z.toFixed(1)}</td>
                <td>{b.battery.toFixed(0)}%</td><td>{b.comm_quality.toFixed(0)}%</td>
                <td><Badge label={b.state} /></td>
                <td>v{b.map_version}</td><td>{fmtClock(b.last_update)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
