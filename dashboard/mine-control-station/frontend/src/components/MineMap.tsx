import { useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { MapData, Sel, Snapshot } from '../types';

const C = { cyan: '#2ec4d6', green: '#3ddc84', orange: '#f5a524', red: '#ef4444', dim: '#7d909c', amber: '#e0b341' };
const beaconColor: Record<string, string> = { DEPLOYED: C.green, RELAY: C.cyan, MEMORY: '#b8c4cf', LOST: C.red };
const hazardColor = (s: string) => (s === 'CRITICAL' ? C.red : s === 'HIGH' ? C.orange : s === 'MEDIUM' ? C.amber : C.cyan);

function useSize(ref: RefObject<HTMLDivElement>) {
  const [s, setS] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setS({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setS({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [ref]);
  return s;
}

interface Props { snap: Snapshot; map: MapData; mode: 'local' | 'global'; selected?: Sel | null; onSelect?: (s: Sel | null) => void }
interface Run { pts: string; ex: boolean }

export default function MineMap({ snap, map, mode, selected, onSelect }: Props) {
  const g = mode === 'global';
  const ref = useRef<HTMLDivElement>(null);
  const { w, h } = useSize(ref);
  const [view, setView] = useState({ cx: 130, cy: 60, mpp: 0.6 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const writer = snap.robots.find((r) => r.role === 'WRITER');
  const exec = snap.robots.find((r) => r.role === 'EXECUTOR');
  const lead = !g && snap.mission.executor_active ? exec : writer;

  const fit = () => {
    if (!w || !h) return;
    const all = Object.values(map.segments).flat();
    if (!all.length) return;
    const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    setView({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, mpp: Math.max((x1 - x0 + 60) / w, (y1 - y0 + 60) / h) });
  };
  useEffect(() => { if (g) fit(); /* eslint-disable-next-line */ }, [g, w, h, map]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !g) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      setView((v) => {
        const nm = Math.min(3, Math.max(0.05, v.mpp * (e.deltaY > 0 ? 1.15 : 1 / 1.15)));
        const wx = v.cx + (mx - w / 2) * v.mpp, wy = v.cy - (my - h / 2) * v.mpp;
        return { mpp: nm, cx: wx - (mx - w / 2) * nm, cy: wy + (my - h / 2) * nm };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [g, w, h]);

  const v = g ? view : { cx: lead?.x ?? 0, cy: lead?.y ?? 0, mpp: Math.max(0.05, 110 / Math.max(w, 1)) };
  const k = v.mpp;
  const vw = w * k, vh = h * k;
  const vx = v.cx - vw / 2, vy = -v.cy - vh / 2;

  const runs = useMemo(() => {
    const out: Run[] = [];
    for (const [name, pts] of Object.entries(map.segments)) {
      let cur: { pts: string[]; ex: boolean } | null = null;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const ex = name === 'main' ? p.s <= snap.explored_s : p.explored;
        const pt = `${p.x},${-p.y}`;
        if (!cur || cur.ex !== ex) {
          if (cur) out.push({ pts: cur.pts.join(' '), ex: cur.ex });
          cur = { ex, pts: i > 0 ? [`${pts[i - 1].x},${-pts[i - 1].y}`, pt] : [pt] };
        } else cur.pts.push(pt);
      }
      if (cur) out.push({ pts: cur.pts.join(' '), ex: cur.ex });
    }
    return out;
  }, [map, snap.explored_s]);

  const frontier = map.segments.main?.find((p) => p.s > snap.explored_s);
  const junctions = ['branchA', 'branchB'].map((n) => ({ n, p: map.segments[n]?.[0] })).filter((j) => j.p);

  const steps = [5, 10, 20, 50, 100, 200];
  const step = steps.find((s) => s / k >= 50) ?? 200;
  const gx: number[] = [], gy: number[] = [];
  for (let x = Math.ceil(vx / step) * step; x <= vx + vw; x += step) gx.push(x);
  for (let y = Math.ceil((v.cy - vh / 2) / step) * step; y <= v.cy + vh / 2; y += step) gy.push(y);
  const scaleLen = steps.find((s) => s / k >= 50) ?? 200;

  const pick = (clientX: number, clientY: number) => {
    const r = ref.current!.getBoundingClientRect();
    const wx = v.cx + (clientX - r.left - w / 2) * k, wy = v.cy - (clientY - r.top - h / 2) * k;
    const tol = 14 * k;
    const cands: { d: number; sel: Sel }[] = [];
    const add = (x: number, y: number, sel: Sel) => { const d = Math.hypot(x - wx, y - wy); if (d <= tol) cands.push({ d, sel }); };
    snap.beacons.forEach((b) => add(b.x, b.y, { kind: 'beacon', id: b.id }));
    snap.hazards.forEach((hz) => add(hz.x, hz.y, { kind: 'hazard', id: hz.id }));
    snap.robots.forEach((rb) => add(rb.x, rb.y, { kind: 'robot', id: rb.id }));
    add(snap.drone.x, snap.drone.y, { kind: 'drone', id: snap.drone.id });
    if (cands.length) { cands.sort((a, b) => a.d - b.d); onSelect?.(cands[0].sel); return; }
    let best: { d: number; sel: Sel } | null = null;
    for (const [seg, pts] of Object.entries(map.segments))
      for (const p of pts) {
        const d = Math.hypot(p.x - wx, p.y - wy);
        if (d <= tol * 1.3 && (!best || d < best.d))
          best = { d, sel: { kind: 'point', x: p.x, y: p.y, z: p.z, s: p.s, segment: seg, explored: seg === 'main' ? p.s <= snap.explored_s : p.explored } };
      }
    onSelect?.(best ? best.sel : null);
  };

  const selPos = (() => {
    if (!selected) return null;
    if (selected.kind === 'point') return selected;
    const list = selected.kind === 'beacon' ? snap.beacons : selected.kind === 'hazard' ? snap.hazards : selected.kind === 'robot' ? snap.robots : [snap.drone];
    return list.find((e) => e.id === selected.id) ?? null;
  })();

  const zoomBy = (f: number) => setView((o) => ({ ...o, mpp: Math.min(3, Math.max(0.05, o.mpp * f)) }));
  const bandW = Math.max(7, 3 * k);

  return (
    <div className={`map-box ${g ? 'interactive' : ''}`} ref={ref}
      onPointerDown={g ? (e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } : undefined}
      onPointerMove={g ? (e) => {
        const d = drag.current; if (!d) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
        if (d.moved) { setView((o) => ({ ...o, cx: o.cx - dx * o.mpp, cy: o.cy + dy * o.mpp })); d.x = e.clientX; d.y = e.clientY; }
      } : undefined}
      onPointerUp={g ? (e) => { const d = drag.current; drag.current = null; if (d && !d.moved) pick(e.clientX, e.clientY); } : undefined}>
      {w > 0 && (
        <svg width={w} height={h} viewBox={`${vx} ${vy} ${vw} ${vh}`}>
          <rect x={vx} y={vy} width={vw} height={vh} fill="#0a1015" />
          {gx.map((x) => <line key={`x${x}`} x1={x} x2={x} y1={vy} y2={vy + vh} className={x === 0 ? 'grid0' : 'grid'} vectorEffect="non-scaling-stroke" />)}
          {gy.map((y) => <line key={`y${y}`} y1={-y} y2={-y} x1={vx} x2={vx + vw} className={y === 0 ? 'grid0' : 'grid'} vectorEffect="non-scaling-stroke" />)}
          {gx.map((x) => <text key={`tx${x}`} x={x + 3 * k} y={vy + vh - 4 * k} fontSize={10 * k} className="axis">{x}</text>)}
          {gy.map((y) => <text key={`ty${y}`} x={vx + 4 * k} y={-y - 3 * k} fontSize={10 * k} className="axis">{y}</text>)}

          {runs.filter((r) => r.ex).map((r, i) => (
            <g key={`e${i}`}>
              <polyline points={r.pts} fill="none" stroke="#2f5a66" strokeWidth={bandW} strokeLinejoin="round" strokeLinecap="round" />
              <polyline points={r.pts} fill="none" stroke="#0c1a21" strokeWidth={bandW * 0.72} strokeLinejoin="round" strokeLinecap="round" />
              <polyline points={r.pts} fill="none" stroke={C.cyan} strokeWidth={1.2} vectorEffect="non-scaling-stroke" opacity={0.7} />
            </g>
          ))}
          {runs.filter((r) => !r.ex).map((r, i) => (
            <polyline key={`u${i}`} points={r.pts} fill="none" stroke="#8a97a3" strokeWidth={1.4} strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
          ))}

          <polyline points={snap.trajectory.map(([x, y]) => `${x},${-y}`).join(' ')} fill="none" stroke={C.green} strokeWidth={2} vectorEffect="non-scaling-stroke" />

          <g transform={`translate(0,0)`}>
            <rect x={-5 * k} y={-5 * k} width={10 * k} height={10 * k} fill="none" stroke="#e6edf2" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            <text x={9 * k} y={-8 * k} fontSize={11 * k} className="lbl">ENTRANCE (0,0,0)</text>
          </g>

          {frontier && (
            <g transform={`translate(${frontier.x},${-frontier.y})`}>
              <circle r={9 * k} fill="none" stroke={C.orange} strokeWidth={1.5} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
              <text x={12 * k} y={4 * k} fontSize={10 * k} fill={C.orange}>FRONTIER</text>
            </g>
          )}
          {junctions.map(({ n, p }) => (
            <g key={n} transform={`translate(${p!.x},${-p!.y})`}>
              <rect x={-4 * k} y={-4 * k} width={8 * k} height={8 * k} transform="rotate(45)" fill="none" stroke={C.orange} strokeWidth={1.3} vectorEffect="non-scaling-stroke" />
              {g && <text x={8 * k} y={-6 * k} fontSize={10 * k} fill={C.orange}>{n === 'branchA' ? 'F-A' : 'F-B'}</text>}
            </g>
          ))}

          {snap.hazards.map((hz) => (
            <g key={hz.id} transform={`translate(${hz.x},${-hz.y})`} opacity={hz.status === 'CLEARED' ? 0.4 : 1}>
              {hz.kind === 'INJURED_PERSON'
                ? <circle r={6 * k} fill={C.red} />
                : <polygon points={`0,${-7 * k} ${6.5 * k},${5 * k} ${-6.5 * k},${5 * k}`} fill={hazardColor(hz.severity)} />}
              <text x={9 * k} y={4 * k} fontSize={10 * k} className="lbl">H{String(hz.id).padStart(2, '0')}</text>
            </g>
          ))}

          {snap.beacons.map((b) => (
            <g key={b.id} transform={`translate(${b.x},${-b.y})`}>
              <circle r={5 * k} fill="#0a1015" stroke={beaconColor[b.state] ?? C.dim} strokeWidth={2} vectorEffect="non-scaling-stroke" />
              <circle r={1.8 * k} fill={beaconColor[b.state] ?? C.dim} />
              <text x={8 * k} y={-6 * k} fontSize={10 * k} className="lbl">{b.code}</text>
            </g>
          ))}

          {snap.drone.active && (
            <g>
              <line x1={snap.drone.x} y1={-snap.drone.y} x2={snap.drone.target_x} y2={-snap.drone.target_y} stroke={C.cyan} strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
              <circle cx={snap.drone.target_x} cy={-snap.drone.target_y} r={10 * k} fill="none" stroke={C.cyan} strokeWidth={1.5} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
              <text x={snap.drone.target_x + 12 * k} y={-snap.drone.target_y + 4 * k} fontSize={10 * k} fill={C.cyan}>INSPECT</text>
            </g>
          )}
          <g transform={`translate(${snap.drone.x},${-snap.drone.y})`}>
            <rect x={-3.5 * k} y={-3.5 * k} width={7 * k} height={7 * k} transform="rotate(45)" fill={snap.drone.state === 'FLYING' ? C.cyan : 'none'} stroke={C.cyan} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            {g && snap.drone.state === 'FLYING' && <text x={8 * k} y={10 * k} fontSize={10 * k} fill={C.cyan}>DRONE</text>}
          </g>

          {exec && (
            <g transform={`translate(${exec.x},${-exec.y})`}>
              <rect x={-5.5 * k} y={-5.5 * k} width={11 * k} height={11 * k} fill={snap.mission.executor_active ? C.orange : 'none'} stroke={C.orange} strokeWidth={2} vectorEffect="non-scaling-stroke" />
              <text x={9 * k} y={14 * k} fontSize={10 * k} fill={C.orange}>EXECUTOR</text>
            </g>
          )}
          {writer && (
            <g transform={`translate(${writer.x},${-writer.y})`}>
              {snap.mission.status !== 'EMERGENCY' && <circle r={22 * k} fill="none" stroke={C.cyan} opacity={0.35} strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />}
              <g transform={`rotate(${writer.heading})`}>
                <polygon points={`0,${-9 * k} ${6 * k},${7 * k} 0,${4 * k} ${-6 * k},${7 * k}`} fill={snap.mission.status === 'EMERGENCY' ? C.red : C.cyan} />
              </g>
              <text x={10 * k} y={14 * k} fontSize={11 * k} fill={snap.mission.status === 'EMERGENCY' ? C.red : C.cyan} fontWeight={600}>WRITER</text>
            </g>
          )}
          {selPos && <circle cx={selPos.x} cy={-selPos.y} r={13 * k} fill="none" stroke="#fff" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
        </svg>
      )}
      <div className="map-tag">GPS-DENIED · local frame X/Y (m), Z on select</div>
      <div className="compass">N ↑</div>
      <div className="scale"><i style={{ width: scaleLen / k }} />{scaleLen} m</div>
      {g && (
        <div className="zoom">
          <button onClick={() => zoomBy(1 / 1.4)} aria-label="Zoom in">+</button>
          <button onClick={() => zoomBy(1.4)} aria-label="Zoom out">−</button>
          <button onClick={fit} aria-label="Fit map">Fit</button>
        </div>
      )}
    </div>
  );
}
