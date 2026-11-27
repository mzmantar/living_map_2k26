"""Demo simulation: WRITER telemetry @1 Hz, 10 s watchdog, EXECUTOR emergency mode, drone + hazards."""
import asyncio
import json
import os
import random
import time

from database.models import (Beacon, DroneStatus, EmergencyEvent, Hazard, MapPoint, Mission, Robot,
                             SessionLocal, Telemetry, to_dict, utcnow)
from database.seed import MAIN_LEN, TOTAL_LEN, ZONES, point_at, reset_database

DEMO = os.getenv("DEMO_MODE", "1") == "1"
WRITER_TIMEOUT = 10.0
BEACON_SPACING = 25.0
WRITER_SPEED = 1.5
EXEC_SPEED = 2.5
T_OUT, T_SCAN, T_BACK = 8, 4, 8
HAZARDS = {"STRUCTURAL_LIMESTONE_RISK": "MEDIUM", "TOXIC_GAS": "HIGH", "COLLAPSE": "HIGH", "INJURED_PERSON": "CRITICAL"}


def lerp(a, b, f):
    return tuple(a[i] + (b[i] - a[i]) * f for i in range(3))


class Engine:
    def __init__(self):
        self.clients = set()
        self._init_state()

    def _init_state(self):
        self.writer_failed = False
        self.last_update = time.time()
        self.drone = None
        self.rx, self.lost, self.q, self.traj = 0, 0, 95.0, []

    def load_traj(self):
        with SessionLocal() as db:
            w = db.query(Robot).filter_by(role="WRITER").one()
            rows = db.query(Telemetry).filter_by(robot_id=w.id).order_by(Telemetry.id.desc()).limit(600).all()
            self.traj = [[round(r.x, 2), round(r.y, 2)] for r in reversed(rows)]

    # ---------- helpers ----------
    def _ctx(self, db):
        return (db.query(Mission).one(), db.query(Robot).filter_by(role="WRITER").one(),
                db.query(Robot).filter_by(role="EXECUTOR").one())

    def _log(self, db, m, kind, sev, msg, x=0.0, y=0.0, z=0.0):
        db.add(EmergencyEvent(mission_id=m.id, ts=utcnow(), kind=kind, severity=sev, message=msg, x=x, y=y, z=z))

    # ---------- operator commands ----------
    def start(self):
        with SessionLocal() as db:
            m, w, _ = self._ctx(db)
            if m.status not in ("READY", "PAUSED"):
                raise ValueError(f"Cannot start from {m.status}. Use Reset Mission.")
            m.status = "RUNNING"
            self.last_update = time.time()
            self._log(db, m, "MISSION_START", "INFO", "Mission resumed" if m.elapsed_s else "Mission started", w.x, w.y, w.z)
            db.commit()

    def pause(self):
        with SessionLocal() as db:
            m, w, _ = self._ctx(db)
            if m.status != "RUNNING":
                raise ValueError("Mission is not running")
            m.status = "PAUSED"
            self._log(db, m, "MISSION_PAUSED", "INFO", "Mission paused by operator", w.x, w.y, w.z)
            db.commit()

    def reset(self):
        reset_database()
        self._init_state()
        self.load_traj()

    def simulate_hazard(self):
        with SessionLocal() as db:
            m, w, _ = self._ctx(db)
            kind = random.choice(list(HAZARDS))
            x, y, z, _h = point_at(min(MAIN_LEN, m.writer_s + random.uniform(8, 22)))
            h = Hazard(mission_id=m.id, kind=kind, severity=HAZARDS[kind], confidence=round(random.uniform(0.62, 0.9), 2),
                       x=x + random.uniform(-1.5, 1.5), y=y + random.uniform(-1.5, 1.5), z=z, status="NEW", detected_at=utcnow())
            db.add(h)
            db.flush()
            self._log(db, m, "HAZARD_DETECTED", HAZARDS[kind], f"H{h.id:02d} {kind.replace('_', ' ')} detected ahead of WRITER", h.x, h.y, h.z)
            db.commit()

    def simulate_drone(self):
        if self.drone:
            raise ValueError("Drone is already on an inspection")
        with SessionLocal() as db:
            m, w, _ = self._ctx(db)
            d = db.query(DroneStatus).one()
            if d.battery < 30:
                raise ValueError("Drone battery below 30%, recharge first")
            hz = db.query(Hazard).filter(Hazard.status == "NEW").order_by(Hazard.id).first()
            if hz:
                tgt, label, hid = (hz.x, hz.y, hz.z), f"H{hz.id:02d} {hz.kind.replace('_', ' ')}", hz.id
            else:
                tgt, label, hid = point_at(m.writer_s + 35)[:3], "Frontier F1 (+35 m ahead)", None
            self.drone = {"phase": "out", "t": 0, "tgt": tgt, "hid": hid}
            d.state, d.lidar_status, d.target, d.inspection_result = "FLYING", "ACTIVE", label, "In progress"
            d.target_x, d.target_y, d.target_z = tgt
            self._log(db, m, "DRONE_LAUNCH", "INFO", f"DRONE launched, target {label}", *tgt)
            db.commit()

    def simulate_writer_failure(self):
        with SessionLocal() as db:
            m, w, _ = self._ctx(db)
            if m.status not in ("RUNNING", "PAUSED"):
                raise ValueError("Start the mission first")
            if self.writer_failed:
                raise ValueError("WRITER failure already injected")
            self.writer_failed = True
            self._log(db, m, "FAULT_INJECTED", "INFO", "Demo: WRITER fault injected, telemetry stopped", w.x, w.y, w.z)
            db.commit()

    # ---------- simulation tick ----------
    def _deploy(self, db, m, w, beacons):
        for b in beacons:
            if b.state == "DEPLOYED":
                b.state = "RELAY"
        b = Beacon(code=f"B{len(beacons) + 1:02d}", x=w.x, y=w.y, z=w.z, battery=100.0, comm_quality=95.0, state="DEPLOYED",
                   map_version=1 + int(m.writer_s // 10), last_update=utcnow())
        db.add(b)
        beacons.append(b)
        self._log(db, m, "BEACON_DEPLOYED", "INFO", f"{b.code} deployed at s = {m.writer_s:.0f} m", w.x, w.y, w.z)

    def _emergency(self, db, m, w, e):
        m.status, m.executor_active = "EMERGENCY", True
        w.comm_status, w.state = "LOST", "NO UPDATE"
        e.state, e.speed = "DEPLOYED", EXEC_SPEED
        self._log(db, m, "COMMUNICATION_LOSS", "CRITICAL", "WRITER UPDATE LOST: no telemetry for 10 s", w.x, w.y, w.z)
        self._log(db, m, "ROBOT_FAILURE", "HIGH", "WRITER presumed failed at last known position", w.x, w.y, w.z)
        self._log(db, m, "EXECUTOR_ACTIVATED", "CRITICAL", "EXECUTOR DEPLOYED: heading to last WRITER position", 0, 0, 0)

    def _tick_drone(self, db, m, w, d):
        base, ph = (w.x, w.y, w.z), self.drone
        if ph:
            ph["t"] += 1
            tgt = ph["tgt"]
            if ph["phase"] == "out":
                f = min(1, ph["t"] / T_OUT)
                pos, d.altitude = lerp(base, tgt, f), round(2.0 * min(1, f * 4), 1)
                if ph["t"] >= T_OUT:
                    ph.update(phase="scan", t=0)
                    d.lidar_status = "SCANNING"
            elif ph["phase"] == "scan":
                pos, d.altitude = tgt, 2.0
                if ph["t"] >= T_SCAN:
                    ph.update(phase="back", t=0)
                    d.lidar_status = "ACTIVE"
                    hz = db.get(Hazard, ph["hid"]) if ph["hid"] else None
                    if hz:
                        hz.status, hz.confidence = "CONFIRMED", min(0.99, round(hz.confidence + 0.2, 2))
                        d.inspection_result = f"{hz.kind.replace('_', ' ')} CONFIRMED ({int(hz.confidence * 100)}%), 38 m LiDAR scan"
                    else:
                        d.inspection_result = "Corridor clear: 42 m scanned, roof stable, no gas anomaly"
                    self._log(db, m, "DRONE_INSPECTION", "INFO", f"Inspection complete: {d.inspection_result}", *tgt)
            else:
                f = min(1, ph["t"] / T_BACK)
                pos = lerp(tgt, base, f)
                d.altitude = round(2.0 * (1 - max(0.0, f - 0.75) * 4), 1)
                if ph["t"] >= T_BACK:
                    self.drone, d.state, d.altitude, d.lidar_status = None, "CHARGING", 0.0, "STANDBY"
                    pos = base
            d.battery = round(max(5.0, d.battery - 0.9), 1)
        else:
            pos = base
            if d.battery < 100:
                d.state, d.battery = "CHARGING", round(min(100.0, d.battery + 0.8), 1)
            else:
                d.state = "DOCKED"
        d.x, d.y, d.z = pos
        d.updated_at = utcnow()

    def tick(self):
        t = time.time()
        with SessionLocal() as db:
            m, w, e = self._ctx(db)
            d = db.query(DroneStatus).one()
            beacons = db.query(Beacon).order_by(Beacon.id).all()
            active = m.status in ("RUNNING", "PAUSED")
            if active and DEMO and not self.writer_failed:
                self.last_update = t
                moving = m.status == "RUNNING"
                if moving:
                    m.writer_s = min(MAIN_LEN, m.writer_s + WRITER_SPEED)
                    m.elapsed_s += 1
                x, y, z, hd = point_at(m.writer_s)
                beyond = max(0.0, m.writer_s - BEACON_SPACING * len(beacons))
                self.q = max(35.0, min(99.0, 96 - beyond * 1.4 + random.uniform(-2, 2)))
                w.x, w.y, w.z, w.heading = x, y, z, hd
                w.speed = WRITER_SPEED if moving else 0.0
                w.battery = round(max(0.0, w.battery - (0.05 if moving else 0.01)), 2)
                w.temperature = round(24 + abs(z) * 0.12 + random.uniform(-0.2, 0.2), 1)
                w.comm_status = "LINK OK" if self.q >= 60 else "DEGRADED"
                w.state, w.last_update = ("EXPLORING" if moving else "HOLD"), utcnow()
                db.add(Telemetry(mission_id=m.id, robot_id=w.id, ts=w.last_update, x=x, y=y, z=z, heading=hd, speed=w.speed,
                                 battery=w.battery, temperature=w.temperature, comm_quality=self.q))
                self.traj = (self.traj + [[round(x, 2), round(y, 2)]])[-600:]
                self.rx += 3
                self.lost += 1 if random.random() < (0.02 if self.q >= 60 else 0.25) else 0
                if moving and m.writer_s >= BEACON_SPACING * (len(beacons) + 1):
                    self._deploy(db, m, w, beacons)
                db.query(MapPoint).filter(MapPoint.segment == "main", MapPoint.s <= m.writer_s).update({"explored": True})
                if m.writer_s >= MAIN_LEN:
                    m.status, w.speed, w.state = "COMPLETE", 0.0, "HOLD"
                    self._log(db, m, "MISSION_COMPLETE", "INFO", "Main gallery fully surveyed", x, y, z)
            if active and t - self.last_update >= WRITER_TIMEOUT - 0.2:
                self._emergency(db, m, w, e)
            elif m.status == "EMERGENCY":
                m.elapsed_s += 1
                if e.state == "DEPLOYED":
                    m.exec_s = min(m.writer_s, m.exec_s + EXEC_SPEED)
                    x, y, z, hd = point_at(m.exec_s)
                    e.x, e.y, e.z, e.heading, e.last_update = x, y, z, hd, utcnow()
                    e.battery = round(max(0.0, e.battery - 0.06), 2)
                    db.add(Telemetry(mission_id=m.id, robot_id=e.id, ts=e.last_update, x=x, y=y, z=z, heading=hd, speed=e.speed,
                                     battery=e.battery, temperature=e.temperature, comm_quality=90))
                    if m.exec_s >= m.writer_s - 0.01:
                        e.state, e.speed = "ON_SITE", 0.0
                        self._log(db, m, "EXECUTOR_ON_SITE", "HIGH", "EXECUTOR reached last known WRITER position", x, y, z)
            m.distance_m = m.writer_s
            m.explored_pct = round(m.writer_s / TOTAL_LEN * 100, 1)
            nb = len(beacons)
            if m.status == "EMERGENCY":
                m.objective = ("EMERGENCY: EXECUTOR en route to last WRITER position" if e.state == "DEPLOYED"
                               else "EXECUTOR on site: assess WRITER and secure the area")
            elif m.status == "COMPLETE":
                m.objective = "Main gallery surveyed: inspect branches A/B next mission"
            else:
                m.objective = f"Advance to B{nb + 1:02d} deployment site (s = {BEACON_SPACING * (nb + 1):.0f} m)"
            for b in beacons:
                if b.state == "LOST":
                    continue
                b.battery = round(max(0.0, b.battery - 0.01), 2)
                b.comm_quality = round(min(99.0, max(55.0, b.comm_quality + random.uniform(-1.5, 1.5))), 1)
                if b.state in ("DEPLOYED", "RELAY"):
                    b.last_update = utcnow()
                    if abs(b.x - w.x) + abs(b.y - w.y) < 60 and not self.writer_failed and m.status != "EMERGENCY":
                        b.map_version = 1 + int(m.writer_s // 10)
            self._tick_drone(db, m, w, d)
            db.commit()

    # ---------- snapshot / broadcast ----------
    def snapshot(self):
        t = time.time()
        with SessionLocal() as db:
            m = db.query(Mission).one()
            robots = db.query(Robot).order_by(Robot.id).all()
            beacons = db.query(Beacon).order_by(Beacon.id).all()
            hazards = db.query(Hazard).order_by(Hazard.id).all()
            d = db.query(DroneStatus).one()
            events = db.query(EmergencyEvent).order_by(EmergencyEvent.id.desc()).limit(40).all()
            w = next(r for r in robots if r.role == "WRITER")
            active = m.status in ("RUNNING", "PAUSED")
            silence = round(t - self.last_update, 1) if active else 0.0
            countdown = max(0, int(round(WRITER_TIMEOUT - silence))) if active and silence >= 0.9 else None
            zones = []
            for name, a, b in ZONES:
                st = "EXPLORED" if m.writer_s >= b else ("IN PROGRESS" if m.writer_s >= a else "UNEXPLORED")
                zones.append({"name": name, "status": st, "pct": round(max(0, min(1, (m.writer_s - a) / (b - a))) * 100)})
            zones += [{"name": "Z5 Branch A", "status": "UNEXPLORED", "pct": 0}, {"name": "Z6 Branch B", "status": "UNEXPLORED", "pct": 0}]
            lost = m.status == "EMERGENCY" or silence >= 3
            alive = [b for b in beacons if b.state != "LOST"]
            jit = random.randint(0, 12)
            links = [
                {"id": "writer_beacons", "label": "WRITER ⇄ BEACONS", "state": "LOST" if lost else ("DEGRADED" if w.comm_status == "DEGRADED" else "OK"),
                 "quality": 0 if lost else round(self.q), "latency_ms": 0 if lost else 45 + jit},
                {"id": "beacons_gateway", "label": "BEACONS ⇄ GATEWAY", "state": "OK" if alive else "LOST",
                 "quality": round(sum(b.comm_quality for b in alive) / len(alive)) if alive else 0, "latency_ms": 120 + jit},
                {"id": "gateway_satellite", "label": "GATEWAY → SATELLITE", "state": "OK", "quality": 94, "latency_ms": 560 + jit * 3},
                {"id": "satellite_control", "label": "SATELLITE → CONTROL", "state": "OK", "quality": 99, "latency_ms": 38 + jit},
            ]
            return {
                "mission": to_dict(m), "robots": [to_dict(r) for r in robots], "beacons": [to_dict(b) for b in beacons],
                "hazards": [to_dict(h) for h in hazards], "drone": {**to_dict(d), "active": bool(self.drone)},
                "events": [to_dict(ev) for ev in events], "trajectory": self.traj, "explored_s": m.writer_s,
                "silence_s": silence, "countdown": countdown, "timeout": WRITER_TIMEOUT, "zones": zones,
                "gateway": {"links": links, "rx": self.rx, "lost": self.lost, "rate_pps": 0 if lost else 3, "age_s": silence},
                "demo": DEMO, "server_time": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(t)),
            }

    async def broadcast(self, snap):
        msg = json.dumps(snap, default=str)
        for ws in list(self.clients):
            try:
                await ws.send_text(msg)
            except Exception:
                self.clients.discard(ws)

    async def push(self):
        await self.broadcast(self.snapshot())

    async def run(self):
        while True:
            await asyncio.sleep(1)
            try:
                self.tick()
                await self.push()
            except Exception as ex:  # keep the simulation alive
                print("simulation error:", repr(ex))
