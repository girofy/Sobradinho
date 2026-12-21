// Sala da praça (Durable Object): quem está lá, onde está, e o total de bois da semana. Sem conversa escrita, sem guardar quem é quem.
const SALA_MAX = 40, LIGACOES_MAX = 200, POR_IP = 12, DIA_MAX = 400;
const PALAVRAO = /(porra|caralh|puta|viad[oa]|buceta|merda|fdp|arrombad|piroca|vsf|vtnc|cuz[aã]o|bosta|nazi|hitler)/i;
const limpo = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/https?:\S*|www\.\S*/gi, "").trim().slice(0, n);
const apelido = (v) => { const n = limpo(v, 16); return !n || PALAVRAO.test(n.replace(/[\s._-]/g, "")) || n.replace(/\D/g, "").length > 4 ? "Vaqueiro" : n; };
const BAIRROS = new Set(["Centro", "Vila São Joaquim", "Vila São Francisco", "Santana", "Portelinha", "Beira do Lago", "Zona rural", "De fora"]);
const bahia = () => new Date(Date.now() - 3 * 3600e3);
const diaDe = () => bahia().toISOString().slice(0, 10);
const semanaDe = () => { const d = bahia(); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const num = (v, m) => { const n = Number(v); return Number.isFinite(n) ? Math.max(-m, Math.min(m, Math.round(n * 10) / 10)) : 0; };
export class PracaSala {
  constructor(state) { this.s = state; this.pos = new Map(); this.sujo = new Set(); this.tm = null; this.p = null; }
  async placar() {
    const sem = semanaDe(), dia = diaDe();
    if (!this.p) this.p = (await this.s.storage.get("placar")) || { sem, dia, total: 0, hoje: 0, bairros: {} };
    if (this.p.sem !== sem) { this.p.sem = sem; this.p.total = 0; this.p.bairros = {}; }
    if (this.p.dia !== dia) { this.p.dia = dia; this.p.hoje = 0; }
    return this.p;
  }
  vivos(sala) { return this.s.getWebSockets().filter((w) => { const a = w.deserializeAttachment(); return a && a.n && !a.fim && (sala === undefined || a.sala === sala); }); }
  publico(p, on) { return { total: p.total, hoje: p.hoje, on, bairros: Object.entries(p.bairros).sort((a, b) => b[1] - a[1]).slice(0, 8) }; }
  manda(ws, o) { try { ws.send(typeof o === "string" ? o : JSON.stringify(o)); } catch { /* caiu */ } }
  todos(sala, o, menos) { const t = JSON.stringify(o); for (const w of this.vivos(sala)) if (w !== menos) this.manda(w, t); }
  async fetch(req) {
    if (req.headers.get("Upgrade") !== "websocket") return Response.json(this.publico(await this.placar(), this.vivos().length), { headers: { "cache-control": "no-store" } });
    const ip = req.headers.get("cf-connecting-ip") || "?"; const abertos = this.s.getWebSockets();
    if (abertos.length >= LIGACOES_MAX || abertos.filter((w) => w.deserializeAttachment()?.ip === ip).length >= POR_IP) return new Response("cheio", { status: 503 });
    const par = new WebSocketPair(); this.s.acceptWebSocket(par[1]); par[1].serializeAttachment({ ip, id: crypto.randomUUID().slice(0, 8), n: "", sala: 0 });
    return new Response(null, { status: 101, webSocket: par[0] });
  }
  async webSocketMessage(ws, txt) {
    if (typeof txt !== "string" || txt.length > 400) return; let m; try { m = JSON.parse(txt); } catch { return; }
    const a = ws.deserializeAttachment(); if (!a || !m || typeof m !== "object") return; const agora = Date.now();
    if (m.t === "oi" && !a.n) {
      let sala = 0; while (this.vivos(sala).length >= SALA_MAX) sala++;
      a.n = apelido(m.n); a.h = BAIRROS.has(m.h) ? m.h : ""; a.c = 0; a.sala = sala; ws.serializeAttachment(a); this.pos.set(a.id, [9.5, 75, 0, 0, 0]);
      a.teste = a.n === "QA-teste"; ws.serializeAttachment(a); const p = await this.placar(); if (!a.teste) { p.hoje++; await this.s.storage.put("placar", p); } const outros = this.vivos(sala).filter((w) => w !== ws);
      this.manda(ws, { t: "oi", id: a.id, p: this.publico(p, outros.length + 1), gente: outros.map((w) => this.cara(w.deserializeAttachment())) });
      this.todos(sala, { t: "novo", o: this.cara(a) }, ws); this.todos(sala, { t: "on", n: outros.length + 1 }, ws); return;
    }
    if (!a.n) return;
    if (m.t === "p" && Array.isArray(m.q)) this.anda(a, m.q);
    else if (m.t === "ac") { if (agora - (a.ac || 0) < 1200) return; a.ac = agora; ws.serializeAttachment(a); this.todos(a.sala, { t: "ac", id: a.id, k: Math.max(0, Math.min(5, m.k | 0)) }, ws); }
    else if (m.t === "boi") {
      if (Array.isArray(m.q)) this.anda(a, m.q); const q = this.pos.get(a.id) || [9.5, 75]; const perto = Math.hypot(q[0], q[1]) < 16; const s = (agora / 1000) % 600; const ouro = m.g === true && s < 215;
      if (a.teste || !perto || agora - (a.b || 0) < 4000 || (a.q || 0) >= DIA_MAX) return; a.b = agora; a.q = (a.q || 0) + 1; ws.serializeAttachment(a);
      const p = await this.placar(); p.total++; if (a.h) p.bairros[a.h] = (p.bairros[a.h] || 0) + 1; await this.s.storage.put("placar", p);
      for (const w of this.vivos()) { const b = w.deserializeAttachment(); this.manda(w, { t: "boi", id: a.id, n: a.n, h: a.h, g: ouro, p: this.publico(p, this.vivos(b.sala).length) }); }
    }
  }
  cara(a) { const q = this.pos.get(a.id) || [9.5, 75, 0, 0, 0]; return { id: a.id, n: a.n, h: a.h, c: a.c || 0, x: q[0], z: q[1], r: q[2], v: q[3], w: q[4] }; }
  anda(a, q) { this.pos.set(a.id, [num(q[0], 80), num(q[1], 140), num(q[2], 100), num(q[3], 14), Math.max(0, Math.min(2, q[4] | 0))]); this.sujo.add(a.id); if (!this.tm) this.tm = setTimeout(() => { this.tm = null; this.solta(); }, 200); }
  solta() { const salas = new Map(); for (const w of this.vivos()) { const a = w.deserializeAttachment(); if (!salas.has(a.sala)) salas.set(a.sala, []); salas.get(a.sala).push([w, a.id]); }
    for (const l of salas.values()) { const q = l.filter(([, id]) => this.sujo.has(id)).map(([, id]) => [id, ...this.pos.get(id)]); if (!q.length || l.length < 2) continue; const t = JSON.stringify({ t: "p", l: q }); l.forEach(([w]) => this.manda(w, t)); } this.sujo.clear(); }
  saiu(ws) { const a = ws.deserializeAttachment(); if (!a || a.fim) return; const foi = a.n; a.fim = 1; try { ws.serializeAttachment(a); } catch { /* ok */ } this.pos.delete(a.id); if (!foi) return; this.todos(a.sala, { t: "sai", id: a.id }, ws); this.todos(a.sala, { t: "on", n: this.vivos(a.sala).length }, ws); }
  async webSocketClose(ws, code) { this.saiu(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* ok */ } }
  async webSocketError(ws) { this.saiu(ws); }
}
async function rotaPraca(req, env, u) {
  const ws = u.pathname === "/api/praca/ws"; if (!ws && u.pathname !== "/api/praca") return null; if (!env.PRACA) return new Response("{}", { status: 503 });
  if (ws) { let h = ""; try { h = new URL(req.headers.get("origin") || "").hostname; } catch { /* sem origem */ } if (h !== "sobradinho.online" && h !== "jogo.sobradinho.online") return new Response("nao", { status: 403 }); if (req.headers.get("Upgrade") !== "websocket") return new Response("so websocket", { status: 426 }); } else if (req.method !== "GET") return new Response("nao", { status: 405 });
  return env.PRACA.get(env.PRACA.idFromName("praca")).fetch(req);
}
