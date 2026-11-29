// Conversa com a API do viral (/api/*, Cloudflare D1). Se a API não existir (ex.: rodando local), devolve null e o app segue.
let dead = false;
async function call(path: string, init?: RequestInit): Promise<any | null> {
  if (dead) return null;
  try {
    const r = await fetch(path, init);
    if (!(r.headers.get('content-type') || '').includes('json')) { if (r.status === 404 || r.status === 200) dead = true; return null; }
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}
export const apiGet = (path: string) => call(path);
export const apiPost = (path: string, body: unknown, keepalive = false) =>
  call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive });
