import type { ReactNode } from 'react';

export default function KV({ k, v }: { k: string; v: ReactNode }) {
  return <div className="kv"><span>{k}</span><b>{v}</b></div>;
}
