import Panel from './Panel';
import Badge from './Badge';
import { fmtClock, pretty } from '../utils';
import type { Snapshot } from '../types';

export function EmergencyBanner({ snap }: { snap: Snapshot }) {
  const emergency = snap.mission.status === 'EMERGENCY';
  if (!emergency && snap.countdown === null) return null;
  return (
    <div className={`banner ${emergency ? 'b-crit' : 'b-warn'}`} role="alert">
      {emergency ? (
        <><strong>WRITER UPDATE LOST</strong><strong>EXECUTOR DEPLOYED</strong><span>Mission state: EMERGENCY</span></>
      ) : (
        <><strong>NO WRITER UPDATE</strong><span>Automatic EMERGENCY and EXECUTOR activation in</span><strong className="big">{snap.countdown} s</strong></>
      )}
    </div>
  );
}

export default function EmergencyAlerts({ snap }: { snap: Snapshot }) {
  const emergency = snap.mission.status === 'EMERGENCY';
  return (
    <Panel title="EMERGENCY ALERTS" right={emergency ? <Badge label="EMERGENCY" /> : <span className="dim">WRITER watchdog {snap.timeout} s</span>}>
      <div className={`watchdog ${emergency ? 'w-crit' : snap.countdown !== null ? 'w-warn' : ''}`}>
        {emergency ? 'WRITER UPDATE LOST / EXECUTOR DEPLOYED'
          : snap.countdown !== null ? `No update for ${snap.silence_s.toFixed(0)} s, emergency in ${snap.countdown} s`
          : 'WRITER telemetry nominal'}
      </div>
      <ul className="events">
        {snap.events.map((ev) => (
          <li key={ev.id} className={`ev t-${ev.severity === 'CRITICAL' ? 'crit' : ev.severity === 'HIGH' ? 'warn' : 'info'}`}>
            <time>{fmtClock(ev.ts)}</time>
            <div><b>{pretty(ev.kind)}</b><span>{ev.message}</span></div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
