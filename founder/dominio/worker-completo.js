// API do Laço novo (roda dentro do Worker sobradinho-dominio, com D1 "DB" = sobradinho-viral)
const MIN_BAIRRO = 5;
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const limpa = (s, n) => String(s || "").replace(/[\u0000-\u001f<>"]/g, "").trim().slice(0, n);
const chave = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ");
const diaOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
async function bairrosHoje(DB, day) {
  const jog = (await DB.prepare("SELECT p.num, p.bairro FROM lc_players p WHERE p.num IN (SELECT DISTINCT player FROM lc_scores)").all()).results;
  const hoje = (await DB.prepare("SELECT s.player, s.score, p.bairro FROM lc_scores s JOIN lc_players p ON p.num=s.player WHERE s.day=?").bind(day).all()).results;
  const m = new Map();
  for (const j of jog) { const k = chave(j.bairro); const b = m.get(k) || { bairro: j.bairro, jogadores: 0, scores: [] }; b.jogadores++; m.set(k, b); }
  for (const h of hoje) { const b = m.get(chave(h.bairro)); if (b) b.scores.push(h.score); }
  const lista = [...m.values()].map((b) => { b.scores.sort((a, c) => c - a); return { bairro: b.bairro, jogadores: b.jogadores, total: b.scores.slice(0, 5).reduce((a, c) => a + c, 0), melhor: b.scores[0] || 0 }; });
  lista.sort((a, b) => (b.jogadores >= MIN_BAIRRO) - (a.jogadores >= MIN_BAIRRO) || b.total - a.total || b.jogadores - a.jogadores);
  return lista;
}
async function lacoApi(req, env, rota) {
  const DB = env.DB;
  try {
    if (rota === "join" && req.method === "POST") {
      const b = await req.json();
      const id = limpa(b.id, 64), nome = limpa(b.nome, 24), bairro = limpa(b.bairro, 28), ref = limpa(b.ref, 16);
      if (id.length < 8 || nome.length < 2 || bairro.length < 2) return J({ ok: false }, 400);
      await DB.prepare("INSERT INTO lc_players (id,nome,bairro,ref,ts) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET nome=excluded.nome, bairro=excluded.bairro").bind(id, nome, bairro, ref, Date.now()).run();
      const p = await DB.prepare("SELECT num FROM lc_players WHERE id=?").bind(id).first();
      return J({ ok: true, num: p.num });
    }
    if (rota === "score" && req.method === "POST") {
      const b = await req.json();
      const id = limpa(b.id, 64), day = limpa(b.day, 10);
      const score = Math.floor(+b.score), catches = Math.floor(+b.catches), combo = Math.floor(+b.combo);
      if (!diaOk(day) || !(score >= 0) || !(catches >= 0) || !(combo >= 0) || catches > 300 || score > catches * 150 + 1) return J({ ok: false }, 400);
      const p = await DB.prepare("SELECT num,bairro FROM lc_players WHERE id=?").bind(id).first();
      if (!p) return J({ ok: false }, 404);
      await DB.prepare("INSERT INTO lc_scores (day,player,score,catches,combo,runs,ts) VALUES (?,?,?,?,?,1,?) ON CONFLICT(day,player) DO UPDATE SET runs=runs+1, ts=excluded.ts, score=MAX(score,excluded.score), catches=CASE WHEN excluded.score>score THEN excluded.catches ELSE catches END, combo=MAX(combo,excluded.combo)").bind(day, p.num, score, catches, combo, Date.now()).run();
      const meu = await DB.prepare("SELECT score FROM lc_scores WHERE day=? AND player=?").bind(day, p.num).first();
      const pos = await DB.prepare("SELECT count(*) n FROM lc_scores WHERE day=? AND score>?").bind(day, meu.score).first();
      const tot = await DB.prepare("SELECT count(*) n FROM lc_scores WHERE day=?").bind(day).first();
      const lista = await bairrosHoje(DB, day);
      const k = chave(p.bairro), mi = lista.findIndex((x) => chave(x.bairro) === k), mb = lista[mi];
      const ranked = lista.filter((x) => x.jogadores >= MIN_BAIRRO);
      return J({ ok: true, num: p.num, melhor: meu.score, pos_dia: pos.n + 1, total_dia: tot.n, bairro_jogadores: mb ? mb.jogadores : 1, bairro_pos: ranked.findIndex((x) => chave(x.bairro) === k) + 1 });
    }
    if (rota === "placar") {
      const day = new URL(req.url).searchParams.get("day");
      if (!diaOk(day)) return J({ ok: false }, 400);
      const bairros = await bairrosHoje(DB, day);
      const t = await DB.prepare("SELECT count(*) n FROM lc_players WHERE num IN (SELECT DISTINCT player FROM lc_scores)").first();
      return J({ ok: true, total_jogadores: t.n, bairros });
    }
    if (rota === "ev" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      await DB.prepare("INSERT INTO events (ts,device,kind,ref,src,hood,meta) VALUES (?,?,?,?,?,?,?)").bind(Date.now(), "laco2", "laco2_" + limpa(b.k, 12), limpa(b.r, 16), "laco2", null, null).run();
      return J({ ok: true });
    }
  } catch (e) { return J({ ok: false, erro: String(e).slice(0, 120) }, 500); }
  return J({ ok: false }, 404);
}

// Worker "sobradinho-dominio": serve sobradinho.online, jogo.sobradinho.online e www.
// - /app/*, /assets/*, /img/*, /favicon.png, /manifest.webmanifest -> projeto Pages "sobradinho-app" (nesta conta)
// - jogo.* -> sobradinho-jogo.pages.dev
// - o resto -> origem antiga (sobradinho.girofy.site: hub, /sobre, /criar, /api)
// Todos os textos trocam os endereços antigos pelo domínio novo.
const NOVO = "sobradinho.online";
const JOGO = "jogo.sobradinho.online";
const APP = "sobradinho-app.pages.dev";
const LACO = "sobradinho-laco.pages.dev";
const TROCAS = [
  ["sobradinho-jogo.pages.dev", JOGO],
  ["sobradinho-online.pages.dev", NOVO + "/sobre"],
  ["sobradinho.pages.dev/", NOVO + "/app/"],
  ["sobradinho.pages.dev", NOVO + "/app"],
  ["sobradinho.girofy.site", NOVO],
];
const TEXTO = /(text\/|javascript|json|xml|manifest|svg)/i;
const rew = (t) => { for (const [a, b] of TROCAS) t = t.split(a).join(b); return t; };
const ROTA_APP = /^\/(app(\/|$)|assets\/|img\/|favicon\.png$|manifest\.webmanifest$)/;
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.hostname === "www." + NOVO) { u.hostname = NOVO; return Response.redirect(u.toString(), 301); }
    let origem, caminho = u.pathname;
    if (u.hostname === NOVO && caminho.startsWith("/laco/api/")) return lacoApi(req, env, caminho.slice(10));
    if (u.hostname === JOGO) origem = "sobradinho-jogo.pages.dev";
    else if (caminho === "/laco" || caminho.startsWith("/laco/")) {
      if (caminho === "/laco") { u.pathname = "/laco/"; return Response.redirect(u.toString(), 301); }
      origem = LACO; caminho = caminho.slice(5);
    }
    else if (ROTA_APP.test(caminho)) {
      if (caminho === "/app") { u.pathname = "/app/"; return Response.redirect(u.toString(), 301); }
      origem = APP;
      if (caminho.startsWith("/app/")) caminho = caminho.slice(4);
    } else origem = "sobradinho.girofy.site";
    const alvo = new URL(caminho + u.search, "https://" + origem);
    const h = new Headers(req.headers);
    h.set("x-forwarded-host", u.hostname);
    for (const k of ["origin", "referer"]) { const v = h.get(k); if (v) h.set(k, v.split(JOGO).join("sobradinho-jogo.pages.dev").split(NOVO).join("sobradinho.girofy.site")); }
    h.delete("accept-encoding");
    const init = { method: req.method, headers: h, redirect: "manual" };
    if (req.method !== "GET" && req.method !== "HEAD") init.body = req.body;
    const r = await fetch(alvo.toString(), init);
    const out = new Headers(r.headers);
    const loc = out.get("location"); if (loc) out.set("location", rew(loc));
    const ck = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (ck.length) { out.delete("set-cookie"); for (const c of ck) out.append("set-cookie", rew(c)); }
    const ct = out.get("content-type") || "";
    if (req.method !== "HEAD" && r.status !== 204 && r.status !== 304 && TEXTO.test(ct)) {
      const t = await r.text();
      out.delete("content-length"); out.delete("content-encoding"); out.delete("etag");
      return new Response(rew(t), { status: r.status, headers: out });
    }
    return new Response(r.body, { status: r.status, headers: out });
  }
};
