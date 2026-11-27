import { pretty, toneOf } from '../utils';

export default function Badge({ label }: { label: string }) {
  return <span className={`badge t-${toneOf(label)}`}>{pretty(label)}</span>;
}
