import { useState } from 'react';
import { command } from '../api';
import type { Snapshot } from '../types';

const BTNS: [string, string, string][] = [
  ['Start Mission', '/mission/start', 'primary'], ['Pause', '/mission/pause', ''],
  ['Simulate Hazard', '/simulate/hazard', ''], ['Simulate Drone Inspection', '/simulate/drone', ''],
  ['Simulate WRITER Failure', '/simulate/writer-failure', 'danger'], ['Reset Mission', '/mission/reset', ''],
];

export default function ControlBar({ snap }: { snap: Snapshot }) {
  const [err, setErr] = useState<string | null>(null);
  const st = snap.mission.status;
  const disabled = (p: string) => (p === '/mission/start' && !['READY', 'PAUSED'].includes(st)) || (p === '/mission/pause' && st !== 'RUNNING');
  return (
    <div className="controls">
      <span className="dim">DEMO CONTROLS</span>
      {BTNS.map(([label, path, cls]) => (
        <button key={path} className={cls} disabled={disabled(path)} onClick={async () => setErr(await command(path))}>{label}</button>
      ))}
      {err && <span className="err">{err}</span>}
    </div>
  );
}
