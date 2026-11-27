export async function command(path: string): Promise<string | null> {
  try {
    const r = await fetch('/api' + path, { method: 'POST' });
    if (r.ok) return null;
    const j = await r.json().catch(() => ({}));
    return j.detail ?? `Request failed (${r.status})`;
  } catch {
    return 'Backend unreachable';
  }
}
