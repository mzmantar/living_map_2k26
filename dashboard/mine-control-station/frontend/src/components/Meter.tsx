export default function Meter({ label, value, unit = '%' }: { label: string; value: number; unit?: string }) {
  const tone = value > 50 ? 'ok' : value > 25 ? 'warn' : 'crit';
  return (
    <div className="meter">
      <div className="kv"><span>{label}</span><b>{value.toFixed(1)}{unit}</b></div>
      <div className="bar"><i className={`t-${tone}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
    </div>
  );
}
