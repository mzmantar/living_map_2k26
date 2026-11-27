"""SQLAlchemy models. All coordinates are local metres, origin (0,0,0) = mine entrance."""
import datetime as dt
import os

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

_default = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mine.db")
DB_URL = os.getenv("DATABASE_URL", f"sqlite:///{_default}")
engine = create_engine(DB_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
Base = declarative_base()


def utcnow():
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


class XYZ:
    x = Column(Float, default=0.0)
    y = Column(Float, default=0.0)
    z = Column(Float, default=0.0)


class Robot(Base, XYZ):
    __tablename__ = "robots"
    id = Column(Integer, primary_key=True)
    code = Column(String, unique=True)
    role = Column(String)  # WRITER | EXECUTOR
    state = Column(String)
    battery = Column(Float)
    speed = Column(Float, default=0.0)
    heading = Column(Float, default=0.0)  # compass degrees, 0 = +Y
    temperature = Column(Float, default=22.0)
    comm_status = Column(String, default="LINK OK")
    last_update = Column(DateTime, default=utcnow)


class Mission(Base):
    __tablename__ = "missions"
    id = Column(Integer, primary_key=True)
    code = Column(String)
    status = Column(String)  # READY | RUNNING | PAUSED | EMERGENCY | COMPLETE
    started_at = Column(DateTime)
    elapsed_s = Column(Float, default=0)
    distance_m = Column(Float, default=0)
    explored_pct = Column(Float, default=0)
    objective = Column(Text, default="")
    writer_s = Column(Float, default=0)  # arc-length progress of WRITER on main tunnel
    exec_s = Column(Float, default=0)
    executor_active = Column(Boolean, default=False)


class Telemetry(Base, XYZ):
    __tablename__ = "telemetry"
    id = Column(Integer, primary_key=True)
    mission_id = Column(Integer, ForeignKey("missions.id"))
    robot_id = Column(Integer, ForeignKey("robots.id"), index=True)
    ts = Column(DateTime, default=utcnow, index=True)
    heading = Column(Float)
    speed = Column(Float)
    battery = Column(Float)
    temperature = Column(Float)
    comm_quality = Column(Float)


class Beacon(Base, XYZ):
    __tablename__ = "beacons"
    id = Column(Integer, primary_key=True)
    code = Column(String, unique=True)
    battery = Column(Float)
    comm_quality = Column(Float)
    state = Column(String)  # DEPLOYED | RELAY | MEMORY | LOST
    map_version = Column(Integer, default=1)
    last_update = Column(DateTime, default=utcnow)


class Hazard(Base, XYZ):
    __tablename__ = "hazards"
    id = Column(Integer, primary_key=True)
    mission_id = Column(Integer, ForeignKey("missions.id"))
    kind = Column(String)
    severity = Column(String)  # LOW | MEDIUM | HIGH | CRITICAL
    confidence = Column(Float)
    status = Column(String)  # NEW | CONFIRMED | MONITORING | CLEARED
    detected_at = Column(DateTime, default=utcnow)


class DroneStatus(Base, XYZ):
    __tablename__ = "drone_status"
    id = Column(Integer, primary_key=True)
    state = Column(String)  # DOCKED | CHARGING | DEPLOYED | FLYING
    battery = Column(Float)
    altitude = Column(Float, default=0.0)
    lidar_status = Column(String)
    target = Column(String, default="-")
    target_x = Column(Float, default=0.0)
    target_y = Column(Float, default=0.0)
    target_z = Column(Float, default=0.0)
    inspection_result = Column(Text, default="-")
    updated_at = Column(DateTime, default=utcnow)


class MapPoint(Base, XYZ):
    __tablename__ = "map_points"
    id = Column(Integer, primary_key=True)
    segment = Column(String, index=True)  # main | branchA | branchB
    idx = Column(Integer)
    s = Column(Float)  # arc length along the segment
    explored = Column(Boolean, default=False)


class EmergencyEvent(Base, XYZ):
    __tablename__ = "emergency_events"
    id = Column(Integer, primary_key=True)
    mission_id = Column(Integer, ForeignKey("missions.id"))
    ts = Column(DateTime, default=utcnow, index=True)
    kind = Column(String)
    severity = Column(String)  # INFO | MEDIUM | HIGH | CRITICAL
    message = Column(Text)


def to_dict(o):
    out = {}
    for c in o.__table__.columns:
        v = getattr(o, c.name)
        out[c.name] = v.isoformat() + "Z" if isinstance(v, dt.datetime) else v
    return out
