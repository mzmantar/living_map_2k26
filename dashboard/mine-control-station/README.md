# Mine Control Station

Control Station dashboard for the GPS-denied underground mine exploration system
**WRITER / EXECUTOR / BEACONS / DRONE / GATEWAY**. It runs in DEMO MODE with no physical robot.
All coordinates are local metres, origin **(0,0,0) = mine entrance**.

## Structure

| Folder | Content |
|---|---|
| `frontend/` | React + TypeScript + CSS (Vite). One component per panel, shared `MineMap` (SVG) for the local and global maps |
| `backend/` | FastAPI: REST, WebSocket `/ws/telemetry`, 1 Hz simulation, 10 s WRITER watchdog |
| `database/` | SQLAlchemy models (SQLite) and seed data |

## Run

**Docker**: `docker compose up --build`, then open http://localhost:5173 (API docs: http://localhost:8000/docs).

**Without Docker**

```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload            # from the repo root, port 8000
cd frontend && npm install && npm run dev    # port 5173, proxies /api and /ws
```

## Demo script (about 3 minutes)

1. **Start Mission**: WRITER advances, beacons are dropped every 25 m, the explored tunnel grows, the frontier moves.
2. **Simulate Hazard**, then **Simulate Drone Inspection**: the drone flies to the hazard, scans with LiDAR and confirms it.
3. **Simulate WRITER Failure**: telemetry stops, a countdown starts. After 10 s the mission switches to `EMERGENCY`,
   the banner shows **WRITER UPDATE LOST** and **EXECUTOR DEPLOYED**, and EXECUTOR drives to the last WRITER position.
4. **Reset Mission** restores the seed state. In the Global Mine Map: scroll to zoom, drag to pan, click a beacon, hazard or tunnel point for X/Y/Z and telemetry.

## API

`GET /api/robots · /missions · /missions/current · /beacons · /hazards · /drone · /events · /telemetry · /map · /snapshot`
`POST /api/mission/{start|pause|reset}` · `POST /api/simulate/{hazard|drone|writer-failure}`
`POST /api/writer/telemetry` (real hardware ingest, use with `DEMO_MODE=0`: any packet resets the 10 s watchdog)
`WS /ws/telemetry` pushes a full snapshot every second.

## Database tables

`robots, missions, telemetry, beacons, hazards, drone_status, map_points, emergency_events`, all with timestamps and local X/Y/Z.
Every event (hazards, beacons, drone, emergency) is stored in `emergency_events`; every WRITER/EXECUTOR sample in `telemetry`.

## Notes

- Beacon states: `DEPLOYED` (newest), `RELAY` (forwarding), `MEMORY` (stores map data), `LOST`.
- The watchdog timeout, speeds and beacon spacing are constants at the top of `backend/simulation.py`.
- The tunnel geometry is defined in `database/seed.py` (`MAIN`, `BRANCHES`).
