// Ligação com a sala da praça. Se cair ou não existir, o jogo segue sozinho e tenta de novo.
export interface Outro { id: string; n: string; h: string; c: number; x: number; z: number; r: number; v: number; w: number }
export interface Placar { total: number; hoje: number; on: number; bairros: [string, number][] }
export interface Ouve {
  placar(p: Placar, quem?: { n: string; h: string; g: boolean; eu: boolean }): void; entra(o: Outro): void; sai(id: string): void; anda(l: [string, number, number, number, number, number][]): void; aceno(id: string, k: number): void; ligado(b: boolean): void;
}
export function ligaPraca(eu: { n: string; h: string; c: number }, o: Ouve) {
  const local = window.location.hostname !== 'sobradinho.online'; const url = (window as unknown as { __PRACA_WS?: string }).__PRACA_WS ?? (local ? '' : 'wss://sobradinho.online/api/praca/ws');
  let ws: WebSocket | null = null, vivo = true, tenta = 0, tm = 0, meu = '', on = 0; let p: Placar = { total: 0, hoje: 0, on: 0, bairros: [] };
  const abre = () => {
    if (!vivo || !url) return; try { ws = new WebSocket(url); } catch { return; }
    ws.onopen = () => { tenta = 0; ws?.send(JSON.stringify({ t: 'oi', ...eu })); };
    ws.onmessage = (e) => { let m: any; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'oi') { meu = m.id; on = m.p.on; p = m.p; o.ligado(true); o.placar(p); (m.gente as Outro[]).forEach((g) => o.entra(g)); }
      else if (m.t === 'novo') { if (m.o.id !== meu) o.entra(m.o); }
      else if (m.t === 'on') { on = m.n; p = { ...p, on }; o.placar(p); }
      else if (m.t === 'sai') o.sai(m.id); else if (m.t === 'p') o.anda(m.l.filter((q: [string]) => q[0] !== meu)); else if (m.t === 'ac') { if (m.id !== meu) o.aceno(m.id, m.k); }
      else if (m.t === 'boi') { p = m.p; o.placar(p, { n: m.n, h: m.h, g: m.g, eu: m.id === meu }); } };
    ws.onclose = () => { ws = null; o.ligado(false); if (vivo && tenta < 6) { tm = window.setTimeout(abre, 1500 * 2 ** tenta); tenta++; } };
  };
  abre();
  const manda = (m: object) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); return ws?.readyState === 1; };
  let ult = 0, chave = '';
  return {
    get on() { return on; },
    /** Sozinho na praça manda quase nada; com gente, 4 vezes por segundo e só se mexeu. */
    pos(x: number, z: number, r: number, v: number, w: number) { const a = performance.now(); if (a - ult < (on > 1 ? 250 : 1500)) return; const q = [x, z, r, v].map((n) => Math.round(n * 10) / 10); const k = q.join() + w; if (k === chave) return; chave = k; ult = a; manda({ t: 'p', q: [...q, w] }); },
    boi(g: boolean, x: number, z: number, r: number) { return manda({ t: 'boi', g, q: [Math.round(x), Math.round(z), r, 0, 0] }); }, aceno(k: number) { manda({ t: 'ac', k }); },
    fecha() { vivo = false; window.clearTimeout(tm); ws?.close(); },
  };
}
