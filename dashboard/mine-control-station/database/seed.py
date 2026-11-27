"""Tunnel geometry + realistic demo seed data. Coordinates in metres, entrance = (0,0,0)."""
import datetime as dt
import math

from .models import (Base, Beacon, DroneStatus, EmergencyEvent, Hazard, MapPoint, Mission, Robot,
                     SessionLocal, Telemetry, engine, utcnow)

MAIN = [(0, 0, 0), (30, 0, -1), (60, 12, -3), (90, 15, -6), (115, 35, -9), (130, 65, -12),
        (150, 95, -15), (180, 110, -18), (215, 112, -21), (245, 125, -23), (270, 150, -25)]
BRANCHES = {
    "branchA": [(60, 12, -3), (70, -15, -5), (95, -35, -8), (125, -40, -10)],
    "branchB": [(130, 65, -12), (160, 60, -14), (190, 50, -16)],
}
S0 = 60.0  # demo WRITER progress at seed time


def densify(pts, step=5.0):
    out, s = [], 0.0
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        n = max(1, round(L / step))
        for i in range(n):
            t = i / n
            out.append(tuple(a[k] + (b[k] - a[k]) * t for k in range(3)) + (s + L * t,))
        s += L
    out.append(tuple(pts[-1]) + (s,))
    return out


DENSE = {"main": densify(MAIN), **{k: densify(v) for k, v in BRANCHES.items()}}
MAIN_LEN = DENSE["main"][-1][3]
TOTAL_LEN = sum(v[-1][3] for v in DENSE.values())
ZONES = [("Z1 Entrance gallery", 0, 70), ("Z2 Ventilation shaft", 70, 140),
         ("Z3 Pillar field", 140, 220), ("Z4 Deep gallery", 220, MAIN_LEN)]


def point_at(s):
    d = DENSE["main"]
    s = max(0.0, min(s, MAIN_LEN))
    for a, b in zip(d, d[1:]):
        if a[3] <= s <= b[3]:
            f = (s - a[3]) / ((b[3] - a[3]) or 1)
            x, y, z = (a[i] + (b[i] - a[i]) * f for i in range(3))
            return x, y, z, math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])) % 360
    a = d[-1]
    return a[0], a[1], a[2], 0.0


def seed(db):
    now = utcnow()
    x, y, z, hd = point_at(S0)
    db.add_all([
        Robot(code="WRITER-01", role="WRITER", state="READY", battery=87.4, speed=0, x=x, y=y, z=z,
              heading=hd, temperature=26.3, comm_status="LINK OK", last_update=now),
        Robot(code="EXECUTOR-01", role="EXECUTOR", state="STANDBY", battery=100, speed=0, x=0, y=0, z=0,
              heading=0, temperature=22.0, comm_status="LINK OK", last_update=now)])
    m = Mission(code=now.strftime("M-%Y%m%d-01"), status="READY", started_at=now - dt.timedelta(seconds=185),
                elapsed_s=185, distance_m=S0, explored_pct=round(S0 / TOTAL_LEN * 100, 1),
                objective="Advance to B03 deployment site (s = 75 m)", writer_s=S0, exec_s=0, executor_active=False)
    db.add(m)
    db.flush()
    for seg, pts in DENSE.items():
        for i, p in enumerate(pts):
            db.add(MapPoint(segment=seg, idx=i, s=p[3], x=p[0], y=p[1], z=p[2], explored=(seg == "main" and p[3] <= S0)))
    for s in range(0, int(S0) + 1, 3):
        px, py, pz, ph = point_at(s)
        db.add(Telemetry(mission_id=m.id, robot_id=1, ts=now - dt.timedelta(seconds=(S0 - s) / 1.5), x=px, y=py, z=pz,
                         heading=ph, speed=1.5, battery=100 - s * 0.2, temperature=24 + abs(pz) * 0.12, comm_quality=95))
    for code, s, st, bat, q, ver, age in [("B01", 25, "MEMORY", 90.2, 88.0, 3, 150), ("B02", 50, "DEPLOYED", 96.5, 93.0, 5, 3)]:
        bx, by, bz, _ = point_at(s)
        db.add(Beacon(code=code, x=bx, y=by, z=bz, battery=bat, comm_quality=q, state=st, map_version=ver,
                      last_update=now - dt.timedelta(seconds=age)))
    for kind, sev, conf, s, off, st, ago in [("STRUCTURAL_LIMESTONE_RISK", "MEDIUM", 0.78, 38, 1.5, "MONITORING", 95),
                                              ("TOXIC_GAS", "HIGH", 0.64, 92, -1.2, "NEW", 20)]:
        hx, hy, hz, _ = point_at(s)
        db.add(Hazard(mission_id=m.id, kind=kind, severity=sev, confidence=conf, x=hx + off, y=hy, z=hz, status=st,
                      detected_at=now - dt.timedelta(seconds=ago)))
    db.add(DroneStatus(state="DOCKED", battery=98.0, altitude=0, x=x, y=y, z=z, lidar_status="STANDBY", target="-",
                       inspection_result="Pre-mission check OK", updated_at=now))
    for ago, kind, sev, msg, s in [(185, "MISSION_START", "INFO", "Mission started at mine entrance", 0),
                                   (110, "BEACON_DEPLOYED", "INFO", "B01 deployed", 25),
                                   (95, "HAZARD_DETECTED", "MEDIUM", "H01 STRUCTURAL LIMESTONE RISK detected", 38),
                                   (45, "BEACON_DEPLOYED", "INFO", "B02 deployed", 50),
                                   (20, "HAZARD_DETECTED", "HIGH", "H02 TOXIC GAS reading above threshold", 92),
                                   (12, "MISSION_PAUSED", "INFO", "Mission paused by operator", S0)]:
        ex, ey, ez, _ = point_at(s)
        db.add(EmergencyEvent(mission_id=m.id, ts=now - dt.timedelta(seconds=ago), kind=kind, severity=sev,
                              message=msg, x=ex, y=ey, z=ez))


def reset_database():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
        db.commit()


def init_db():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if db.query(Mission).count() == 0:
            seed(db)
            db.commit()
