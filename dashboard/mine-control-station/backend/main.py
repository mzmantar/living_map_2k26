"""FastAPI Control Station backend: REST + WebSocket telemetry + demo simulation."""
import asyncio
import json
import time
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from database.models import (Beacon, DroneStatus, EmergencyEvent, Hazard, MapPoint, Mission, Robot,
                             SessionLocal, Telemetry, to_dict, utcnow)
from database.seed import MAIN_LEN, TOTAL_LEN, init_db
from .simulation import Engine

sim = Engine()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    sim.load_traj()
    task = asyncio.create_task(sim.run())
    yield
    task.cancel()


app = FastAPI(title="Mine Control Station API", version="1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def rows(model, desc=False, limit=None):
    with SessionLocal() as db:
        q = db.query(model).order_by(model.id.desc() if desc else model.id)
        return [to_dict(r) for r in (q.limit(limit) if limit else q).all()]


@app.get("/api/robots")
def robots():
    return rows(Robot)


@app.get("/api/missions")
def missions():
    return rows(Mission)


@app.get("/api/missions/current")
def mission_current():
    with SessionLocal() as db:
        return to_dict(db.query(Mission).order_by(Mission.id.desc()).first())


@app.get("/api/beacons")
def beacons():
    return rows(Beacon)


@app.get("/api/hazards")
def hazards():
    return rows(Hazard)


@app.get("/api/drone")
def drone():
    return rows(DroneStatus)[0]


@app.get("/api/events")
def events(limit: int = 100):
    return rows(EmergencyEvent, desc=True, limit=limit)


@app.get("/api/telemetry")
def telemetry(limit: int = 100):
    return rows(Telemetry, desc=True, limit=limit)


@app.get("/api/map")
def map_data():
    segs = {}
    with SessionLocal() as db:
        for p in db.query(MapPoint).order_by(MapPoint.segment, MapPoint.idx):
            segs.setdefault(p.segment, []).append({"x": p.x, "y": p.y, "z": p.z, "s": p.s, "explored": p.explored})
    return {"segments": segs, "main_length": MAIN_LEN, "total_length": TOTAL_LEN}


@app.get("/api/snapshot")
def snapshot():
    return sim.snapshot()


async def run_command(fn):
    try:
        fn()
    except ValueError as ex:
        raise HTTPException(status_code=409, detail=str(ex))
    await sim.push()
    return {"ok": True}


@app.post("/api/mission/{action}")
async def mission_action(action: str):
    fn = {"start": sim.start, "pause": sim.pause, "reset": sim.reset}.get(action)
    if not fn:
        raise HTTPException(404, "unknown action")
    return await run_command(fn)


@app.post("/api/simulate/{what}")
async def simulate(what: str):
    fn = {"hazard": sim.simulate_hazard, "drone": sim.simulate_drone, "writer-failure": sim.simulate_writer_failure}.get(what)
    if not fn:
        raise HTTPException(404, "unknown simulation")
    return await run_command(fn)


class WriterTelemetry(BaseModel):
    x: float
    y: float
    z: float
    battery: Optional[float] = None
    speed: Optional[float] = None
    heading: Optional[float] = None
    temperature: Optional[float] = None


@app.post("/api/writer/telemetry")
async def ingest_writer(t: WriterTelemetry):
    """Hardware ingest (use with DEMO_MODE=0): any packet resets the 10 s watchdog."""
    sim.last_update = time.time()
    with SessionLocal() as db:
        w = db.query(Robot).filter_by(role="WRITER").one()
        for k, v in t.model_dump().items():
            if v is not None:
                setattr(w, k, v)
        w.last_update, w.comm_status = utcnow(), "LINK OK"
        db.add(Telemetry(robot_id=w.id, ts=w.last_update, x=w.x, y=w.y, z=w.z, heading=w.heading, speed=w.speed,
                         battery=w.battery, temperature=w.temperature, comm_quality=95))
        db.commit()
    return {"ok": True}


@app.websocket("/ws/telemetry")
async def ws_telemetry(ws: WebSocket):
    await ws.accept()
    sim.clients.add(ws)
    try:
        await ws.send_text(json.dumps(sim.snapshot(), default=str))
        while True:
            await ws.receive_text()
    except (WebSocketDisconnect, Exception):
        sim.clients.discard(ws)
