import { useEffect, useState } from 'react';
import type { MapData, Snapshot } from '../types';

export function useSnapshot() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [online, setOnline] = useState(false);
  useEffect(() => {
    let ws: WebSocket | null = null;
    let timer = 0;
    let dead = false;
    const open = () => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${proto}://${location.host}/ws/telemetry`);
      ws.onopen = () => setOnline(true);
      ws.onmessage = (e) => setSnap(JSON.parse(e.data));
      ws.onclose = () => { setOnline(false); if (!dead) timer = window.setTimeout(open, 1500); };
      ws.onerror = () => ws?.close();
    };
    open();
    return () => { dead = true; clearTimeout(timer); ws?.close(); };
  }, []);
  return { snap, online };
}

export function useMapData() {
  const [map, setMap] = useState<MapData | null>(null);
  useEffect(() => {
    let dead = false;
    const load = () => fetch('/api/map').then((r) => r.json()).then((d) => !dead && setMap(d)).catch(() => !dead && setTimeout(load, 1500));
    load();
    return () => { dead = true; };
  }, []);
  return map;
}
