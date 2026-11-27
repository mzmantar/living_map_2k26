export interface Vec { x: number; y: number; z: number }
export interface Robot extends Vec { id: number; code: string; role: 'WRITER' | 'EXECUTOR'; state: string; battery: number; speed: number; heading: number; temperature: number; comm_status: string; last_update: string }
export interface Mission { id: number; code: string; status: string; elapsed_s: number; distance_m: number; explored_pct: number; objective: string; writer_s: number; executor_active: boolean }
export interface Beacon extends Vec { id: number; code: string; battery: number; comm_quality: number; state: string; map_version: number; last_update: string }
export interface Hazard extends Vec { id: number; kind: string; severity: string; confidence: number; status: string; detected_at: string }
export interface Drone extends Vec { id: number; state: string; battery: number; altitude: number; lidar_status: string; target: string; target_x: number; target_y: number; target_z: number; inspection_result: string; updated_at: string; active: boolean }
export interface EventRow extends Vec { id: number; ts: string; kind: string; severity: string; message: string }
export interface Zone { name: string; status: string; pct: number }
export interface Link { id: string; label: string; state: string; quality: number; latency_ms: number }
export interface Gateway { links: Link[]; rx: number; lost: number; rate_pps: number; age_s: number }
export interface MapPoint extends Vec { s: number; explored: boolean }
export interface MapData { segments: Record<string, MapPoint[]>; main_length: number; total_length: number }
export interface Snapshot {
  mission: Mission; robots: Robot[]; beacons: Beacon[]; hazards: Hazard[]; drone: Drone; events: EventRow[];
  trajectory: [number, number][]; explored_s: number; silence_s: number; countdown: number | null; timeout: number;
  zones: Zone[]; gateway: Gateway; demo: boolean; server_time: string;
}
export type Sel =
  | { kind: 'beacon' | 'hazard' | 'robot' | 'drone'; id: number }
  | { kind: 'point'; x: number; y: number; z: number; s: number; segment: string; explored: boolean };
