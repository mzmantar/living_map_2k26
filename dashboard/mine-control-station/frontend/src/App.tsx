import { useEffect, useState } from 'react';
import { useMapData, useSnapshot } from './hooks/useSnapshot';
import ControlBar from './components/ControlBar';
import RobotStatus from './components/RobotStatus';
import MissionProgress from './components/MissionProgress';
import LocalMap from './components/LocalMap';
import GatewayPanel from './components/GatewayPanel';
import DroneStatus from './components/DroneStatus';
import HazardsTable from './components/HazardsTable';
import BeaconsTable from './components/BeaconsTable';
import EmergencyAlerts, { EmergencyBanner } from './components/EmergencyAlerts';
import GlobalMineMap from './components/GlobalMineMap';
import Badge from './components/Badge';

function Clock() {
  const [t, setT] = useState(new Date());
  useEffect(() => { const i = setInterval(() => setT(new Date()), 1000); return () => clearInterval(i); }, []);
  return <span className="mono">{t.toISOString().slice(0, 19).replace('T', ' ')} UTC</span>;
}

export default function App() {
  const { snap, online } = useSnapshot();
  const map = useMapData();
  if (!snap) return <div className="boot"><h1>MINE CONTROL STATION</h1><p>Connecting to backend… start it with <code>docker compose up</code> or <code>uvicorn backend.main:app</code>.</p></div>;
  return (
    <div className={`app ${snap.mission.status === 'EMERGENCY' ? 'is-emergency' : ''}`}>
      <header className="top">
        <div><h1>MINE CONTROL STATION</h1><span className="dim">GPS-denied underground exploration · WRITER / EXECUTOR / BEACONS / DRONE / GATEWAY</span></div>
        <div className="top-r">
          {snap.demo && <span className="badge t-info">DEMO MODE</span>}
          <Badge label={snap.mission.status} />
          <span className={`badge t-${online ? 'ok' : 'crit'}`}>{online ? 'TELEMETRY LIVE' : 'BACKEND OFFLINE'}</span>
          <Clock />
        </div>
      </header>
      <ControlBar snap={snap} />
      <EmergencyBanner snap={snap} />
      <main className="grid">
        <div className="c-robot"><RobotStatus snap={snap} /></div>
        <div className="c-mission"><MissionProgress snap={snap} /></div>
        <LocalMap snap={snap} map={map} />
        <div className="c-gate"><GatewayPanel snap={snap} /></div>
        <div className="c-drone"><DroneStatus snap={snap} /></div>
        <div className="c-haz"><HazardsTable snap={snap} /></div>
        <div className="c-bea"><BeaconsTable snap={snap} /></div>
        <div className="c-alert"><EmergencyAlerts snap={snap} /></div>
        <GlobalMineMap snap={snap} map={map} />
      </main>
    </div>
  );
}
