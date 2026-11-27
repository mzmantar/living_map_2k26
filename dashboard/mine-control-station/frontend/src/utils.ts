export const fmtDur = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return [h, m, sec].map((n) => String(n).padStart(2, '0')).join(':');
};
export const fmtClock = (iso?: string) => (iso ? new Date(iso).toISOString().slice(11, 19) + 'Z' : '-');
export const xyz = (v: { x: number; y: number; z: number }) => `${v.x.toFixed(1)} / ${v.y.toFixed(1)} / ${v.z.toFixed(1)}`;
export const pretty = (s: string) => s.replace(/_/g, ' ');

export type Tone = 'ok' | 'info' | 'warn' | 'crit' | 'idle';
const TONES: Record<string, Tone> = {
  OK: 'ok', 'LINK OK': 'ok', EXPLORING: 'ok', RUNNING: 'ok', DEPLOYED: 'ok', ON_SITE: 'ok', EXPLORED: 'ok',
  RELAY: 'info', FLYING: 'info', CHARGING: 'info', READY: 'info', SCANNING: 'info', ACTIVE: 'info', MONITORING: 'info',
  HOLD: 'info', LOW: 'info', INFO: 'info', 'IN PROGRESS': 'info', COMPLETE: 'info', CONFIRMED: 'warn',
  PAUSED: 'warn', DEGRADED: 'warn', NEW: 'warn', MEDIUM: 'warn', HIGH: 'warn',
  LOST: 'crit', EMERGENCY: 'crit', CRITICAL: 'crit', 'NO UPDATE': 'crit',
};
export const toneOf = (s: string): Tone => TONES[s] ?? 'idle';
