import type { ReactNode } from 'react';

export default function Panel({ title, right, className = '', children }: { title: string; right?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`panel ${className}`}>
      <header className="panel-h"><h2>{title}</h2><div>{right}</div></header>
      <div className="panel-b">{children}</div>
    </section>
  );
}
