
const MIN_BAIRRO = 5;
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const limpa = (s, n) => String(s || "").replace(/[\u0000-\u001f<>"]/g, "").trim().slice(0, n);
const chave = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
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

// ---------- API do viral (eventos, placar, link curto) no próprio Worker, mesmo banco D1 ----------
// API do viral (ingresso, placar, Copa, medição) em Cloudflare D1. Sem Supabase, sem SQL na mão.
const KINDS = new Set(['open', 'share', 'vote_daily', 'pass', 'pass_open', 'quiz_done', 'join', 'game_play', 'game_done', 'cta_conta', 'game_view', 'game_quit', 'game_load', 'porta']);
const MAX_SCORE = 20000;
const BAD = /(porra|caralh|puta|viad[oa]|buceta|merda|fdp|arrombad|piroca|vsf|vtnc)/i;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } });
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
const OFF = 3 * 3600; // Bahia = UTC-3
const day = (col) => `date(${col}/1000 - ${OFF}, 'unixepoch')`;
// Placar da semana: melhor pontuação de cada aparelho em cada dia (1 linha por aparelho e dia). Zera sozinho toda segunda.
const DIA_SQL = 'CREATE TABLE IF NOT EXISTS laco_dia (device TEXT NOT NULL, day TEXT NOT NULL, hood TEXT NOT NULL, best INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, ts INTEGER, PRIMARY KEY (device, day))';
let diaPronto = false, votoPronto = false;

async function handleApi(request, env, url) {
  const p = url.pathname;
  const db = env.DB;
  if (!db) return json({ error: 'sem banco' }, 503);
  const post = request.method === 'POST';
  const body = post ? await request.json().catch(() => ({})) : {};
  const now = Date.now();

  if (p === '/api/event' && post) {
    const device = str(body.device, 80), kind = str(body.kind, 20);
    if (device.length < 8 || !KINDS.has(kind)) return json({ error: 'dados invalidos' }, 400);
    await db.prepare('INSERT INTO events (ts, device, kind, ref, src, hood, meta) VALUES (?,?,?,?,?,?,?)')
      .bind(now, device, kind, str(body.ref, 12) || null, str(body.src, 30) || null, str(body.hood, 30) || null, body.meta ? JSON.stringify(body.meta).slice(0, 300) : null).run();
    return json({ ok: true });
  }

  if (p === '/api/pass' && post) {
    const device = str(body.device, 80), hood = str(body.hood, 30);
    if (device.length < 8 || !hood) return json({ error: 'dados invalidos' }, 400);
    await db.prepare('INSERT INTO pass (device, ts, name, hood, days, ref) VALUES (?,?,?,?,?,?) ON CONFLICT(device) DO UPDATE SET name=excluded.name, hood=excluded.hood, days=excluded.days')
      .bind(device, now, str(body.name, 30), hood, int(body.days, 0, 7), str(body.ref, 12) || null).run();
    const row = await db.prepare('SELECT seq, (SELECT COUNT(*) FROM pass) AS total FROM pass WHERE device = ?').bind(device).first();
    return json({ seq: row.seq, total: row.total });
  }

  // Pergunta do dia: 1 voto por aparelho por dia, com ou sem conta. Só devolve a soma, nunca quem votou.
  if (p === '/api/voto') {
    if (!votoPronto) { await db.prepare('CREATE TABLE IF NOT EXISTS voto (day TEXT NOT NULL, device TEXT NOT NULL, opt TEXT NOT NULL, hood TEXT, ts INTEGER, PRIMARY KEY (day, device))').run(); votoPronto = true; }
    const dia = str(post ? body.day : url.searchParams.get('day'), 12); if (!/^[0-9-]{6,12}$/.test(dia)) return json({ error: 'dados invalidos' }, 400);
    if (post) {
      const device = str(body.device, 80), opt = str(body.option, 80);
      const hoje = new Date(now - OFF * 1000).toISOString().slice(0, 10);
      if (device.length < 8 || !opt || dia !== hoje) return json({ error: 'dados invalidos' }, 400);
      await db.prepare('INSERT INTO voto (day, device, opt, hood, ts) VALUES (?,?,?,?,?) ON CONFLICT(day, device) DO NOTHING').bind(dia, device, opt, str(body.hood, 30) || null, now).run();
    }
    const r = await db.prepare("SELECT opt AS option_text, COALESCE(hood,'') AS hood, COUNT(*) AS votes FROM voto WHERE day = ? GROUP BY opt, hood").bind(dia).all();
    return json({ rows: r.results });
  }

  if (p === '/api/board') {
    const r = await db.prepare('SELECT hood, COUNT(*) AS passes FROM pass GROUP BY hood ORDER BY passes DESC, hood').all();
    return json(r.results);
  }

  if (p === '/api/score' && post) {
    const device = str(body.device, 80), hood = str(body.hood, 30);
    if (device.length < 8 || !hood) return json({ error: 'dados invalidos' }, 400);
    let name = str(body.name, 24);
    if (BAD.test(name)) name = 'Vaqueiro';
    const score = int(body.score, 0, MAX_SCORE);
    const cur = await db.prepare('SELECT best, upd FROM copa WHERE device = ?').bind(device).first();
    let best = score;
    if (cur) best = now - cur.upd > 12000 ? Math.max(cur.best, score) : cur.best; // segura robô: 1 recorde novo a cada 12 s
    await db.prepare('INSERT INTO copa (device, ts, upd, name, hood, best, plays) VALUES (?,?,?,?,?,?,1) ON CONFLICT(device) DO UPDATE SET name=excluded.name, hood=excluded.hood, best=?, plays=plays+1, upd=?')
      .bind(device, now, now, name, hood, best, best, now).run();
    const r = await db.prepare('SELECT (SELECT COUNT(*) FROM copa WHERE best > ? AND hidden = 0) + 1 AS rank, (SELECT COUNT(*) FROM copa WHERE best > 0 AND hidden = 0) AS players').bind(best).first();
    return json({ best, rank: r.rank, players: r.players });
  }

  if (p === '/api/copa/hoods') {
    const r = await db.prepare('SELECT hood, COUNT(*) AS players, SUM(best) AS points FROM copa WHERE best > 0 AND hidden = 0 GROUP BY hood ORDER BY points DESC, hood').all();
    return json(r.results);
  }

  if (p === '/api/copa/top') {
    const limit = int(url.searchParams.get('limit'), 1, 50) || 10;
    const r = await db.prepare("SELECT COALESCE(NULLIF(name,''),'Vaqueiro') AS name, hood, best FROM copa WHERE best > 0 AND hidden = 0 ORDER BY best DESC, upd LIMIT ?").bind(limit).all();
    return json(r.results);
  }


  // ---------- Laço na Barragem: tabela acumulada (Brasileirão dos bairros) ----------
  if (p === '/api/laco' && post) {
    const device = str(body.device, 80), hood = str(body.hood, 30);
    if (device.length < 8 || !hood) return json({ error: 'dados invalidos' }, 400);
    let name = str(body.name, 24); if (BAD.test(name)) name = 'Vaqueiro';
    const novo = body.score !== undefined && body.score !== null;      // cliente da corrida do dia: no máximo 12 laços por corrida (4 bois x2 + dourado x4)
    const count = int(body.count, 0, novo ? 12 : 60), perfect = int(body.perfect, 0, novo ? 5 : 60);
    const score = novo ? int(body.score, 0, 1000) : 0;
    const today = day(String(now)).replace('?', '');
    const cur = await db.prepare('SELECT total, runs, best_run, last_sub, dday, dcount FROM laco WHERE device = ?').bind(device).first();
    const dkey = new Date(now - OFF * 1000).toISOString().slice(0, 10);
    let add = count;
    if (cur) {
      if (now - cur.last_sub < 8000) add = 0;                       // segura robô: 1 envio a cada 8 s
      const used = cur.dday === dkey ? cur.dcount : 0;
      add = Math.max(0, Math.min(add, 400 - used));                   // teto diário por aparelho
    }
    const seguro = !cur || now - cur.last_sub >= 8000;                 // mesma trava de 8 s vale pro placar da semana
    const nowTotal = (cur?.total || 0) + add;
    const dcount = (cur && cur.dday === dkey ? cur.dcount : 0) + add;
    const bestRun = Math.max(cur?.best_run || 0, add > 0 ? count : 0);
    await db.prepare('INSERT INTO laco (device, ts, last_sub, name, hood, total, runs, best_run, perfects, dday, dcount) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(device) DO UPDATE SET name=excluded.name, hood=excluded.hood, total=?, runs=runs+1, best_run=?, perfects=perfects+?, last_sub=?, dday=?, dcount=?')
      .bind(device, now, now, name, hood, nowTotal, 1, bestRun, perfect, dkey, dcount, nowTotal, bestRun, perfect, now, dkey, dcount).run();
    if (novo && score > 0 && seguro) {
      if (!diaPronto) { await db.prepare(DIA_SQL).run(); diaPronto = true; }
      await db.prepare('INSERT INTO laco_dia (device, day, hood, best, tries, ts) VALUES (?,?,?,?,1,?) ON CONFLICT(device, day) DO UPDATE SET best = MAX(best, excluded.best), tries = tries + 1, hood = excluded.hood, ts = excluded.ts').bind(device, dkey, hood, score, now).run();
    }
    const hoodRow = await db.prepare('SELECT SUM(total) AS t, COUNT(*) AS n FROM laco WHERE hood = ? AND hidden = 0').bind(hood).first();
    const rank = await db.prepare('SELECT COUNT(*) + 1 AS r FROM laco WHERE total > ? AND hidden = 0').bind(nowTotal).first();
    const hoods = (await db.prepare('SELECT hood, SUM(total) AS t FROM laco WHERE hidden = 0 GROUP BY hood ORDER BY t DESC').all()).results;
    const pos = hoods.findIndex((h) => h.hood === hood) + 1;
    const above = pos > 1 ? hoods[pos - 2] : null;
    return json({ total: nowTotal, added: add, rank: rank.r, hoodTotal: hoodRow.t || 0, hoodPlayers: hoodRow.n || 0, hoodPos: pos, hoods: hoods.length, gap: above ? above.t - (hoodRow.t || 0) + 1 : 0, above: above ? above.hood : null });
  }

  if (p === '/api/semana') {
    if (!diaPronto) { await db.prepare(DIA_SQL).run(); diaPronto = true; }
    const hoje = new Date(now - OFF * 1000); const dow = (hoje.getUTCDay() + 6) % 7;   // 0 = segunda
    const mon = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() - dow)); const sun = new Date(mon.getTime() + 6 * 86400000);
    const r = await db.prepare('SELECT hood, COUNT(DISTINCT device) AS players, SUM(best) AS points FROM laco_dia WHERE day >= ? GROUP BY hood ORDER BY points DESC, hood').bind(mon.toISOString().slice(0, 10)).all();
    return json({ week: mon.toISOString().slice(0, 10), ends: sun.toISOString().slice(0, 10), hoods: r.results });
  }

  if (p === '/api/tabela') {
    const r = await db.prepare('SELECT hood, COUNT(*) AS players, SUM(total) AS points FROM laco WHERE hidden = 0 AND total > 0 GROUP BY hood ORDER BY points DESC, hood').all();
    return json(r.results);
  }

  if (p === '/api/artilheiros') {
    const limit = int(url.searchParams.get('limit'), 1, 50) || 10;
    const r = await db.prepare("SELECT COALESCE(NULLIF(name,''),'Vaqueiro') AS name, hood, total AS best FROM laco WHERE hidden = 0 AND total > 0 ORDER BY total DESC, ts LIMIT ?").bind(limit).all();
    return json(r.results);
  }

  if (p === '/api/feedback' && post) {
    const device = str(body.device, 80); if (device.length < 8) return json({ error: 'dados invalidos' }, 400);
    await db.prepare('INSERT INTO feedback (ts, device, rating, text, ctx) VALUES (?,?,?,?,?)').bind(now, device, int(body.rating, 0, 5), str(body.text, 500), str(body.ctx, 60) || null).run();
    return json({ ok: true });
  }

  // link curto: o cartão do desafio vive no servidor e a URL fica /d/abc123
  if (p === '/api/short' && post) {
    const payload = str(JSON.stringify(body.payload || {}), 400);
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    for (let tries = 0; tries < 5; tries++) {
      let code = ''; const rb = crypto.getRandomValues(new Uint8Array(6)); for (const b of rb) code += alphabet[b % alphabet.length];
      try { await db.prepare('INSERT INTO shortl (code, ts, payload, ref) VALUES (?,?,?,?)').bind(code, now, payload, str(body.ref, 12) || null).run(); return json({ code }); } catch { /* colisão: tenta outro */ }
    }
    return json({ error: 'falhou' }, 500);
  }
  if (p.startsWith('/api/short/')) {
    const row = await db.prepare('SELECT payload, ref FROM shortl WHERE code = ?').bind(str(p.slice(11), 12)).first();
    if (!row) return json({ error: 'nao encontrado' }, 404);
    return json({ payload: JSON.parse(row.payload || '{}'), ref: row.ref });
  }

  // ---------- caça ao QR ("Achou.") ----------
  // peças: 1 = achou o QR, 2 = palavra escondida no Instagram, 4 = um amigo abriu o seu link. Completa = 7.
  if (p === '/api/hunt') {
    await db.prepare('CREATE TABLE IF NOT EXISTS hunt (device TEXT PRIMARY KEY, sref TEXT, ts INTEGER, num INTEGER, pieces INTEGER DEFAULT 1, friends INTEGER DEFAULT 0, done_at INTEGER, via TEXT)').run();
    const src = post ? body : Object.fromEntries(url.searchParams);
    const device = str(src.device, 80);
    if (device.length < 8) return json({ error: 'dados invalidos' }, 400);
    const sref = device.replace(/[^a-z0-9]/gi, '').slice(0, 10).toLowerCase();
    let me = await db.prepare('SELECT * FROM hunt WHERE device = ?').bind(device).first();
    if (!me && post) {
      const via = str(src.ref, 12).toLowerCase();
      await db.prepare('INSERT INTO hunt (device, sref, ts, num, pieces, friends, via) VALUES (?, ?, ?, (SELECT COALESCE(MAX(num),0)+1 FROM hunt), 1, 0, ?)').bind(device, sref, now, via && via !== sref ? via : null).run();
      if (via && via !== sref) await db.prepare('UPDATE hunt SET friends = friends + 1, pieces = pieces | 4 WHERE sref = ?').bind(via).run();
      me = await db.prepare('SELECT * FROM hunt WHERE device = ?').bind(device).first();
    }
    if (!me) return json({ error: 'nao achou' }, 404);
    const word = String(src.code || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();
    let wrong = false;
    if (post && word) {
      if (word === String(env.HUNT_CODE || 'VAQUEIRO')) await db.prepare('UPDATE hunt SET pieces = pieces | 2 WHERE device = ?').bind(device).run();
      else wrong = true;
    }
    await db.prepare('UPDATE hunt SET done_at = ? WHERE device = ? AND pieces = 7 AND done_at IS NULL').bind(now, device).run();
    me = await db.prepare('SELECT * FROM hunt WHERE device = ?').bind(device).first();
    const tot = await db.prepare('SELECT COUNT(*) AS finders, SUM(CASE WHEN pieces = 7 THEN 1 ELSE 0 END) AS done FROM hunt').first();
    const founder = me.done_at ? (await db.prepare('SELECT COUNT(*) AS n FROM hunt WHERE done_at IS NOT NULL AND done_at <= ?').bind(me.done_at).first()).n : null;
    return json({ num: me.num, pieces: me.pieces, friends: me.friends, sref: me.sref, finders: tot.finders, done: tot.done || 0, founder, wrong });
  }

  if (p === '/api/stats') {
    const d = int(url.searchParams.get('days'), 1, 60) || 7;
    const since = now - d * 86400000;
    const one = async (sql, ...b) => (await db.prepare(sql).bind(...b).first());
    const active = (await one("SELECT COUNT(DISTINCT device) n FROM events WHERE kind='open' AND ts>=?", since)).n;
    const sh = await one("SELECT COUNT(*) n, COUNT(DISTINCT device) m FROM events WHERE kind='share' AND ts>=?", since);
    const joins = (await one("SELECT COUNT(DISTINCT device) n FROM events WHERE kind='join' AND ts>=?", since)).n;
    const passes = (await one('SELECT COUNT(*) n FROM pass WHERE ts>=?', since)).n;
    const arrivals = (await one(`SELECT COUNT(*) n FROM (SELECT device, ref, MIN(ts) t FROM events WHERE kind='open' GROUP BY device) WHERE t>=? AND ref IS NOT NULL AND ref <> substr(replace(device,'-',''),1,10)`, since)).n;
    const today = (await one(`SELECT ${day('?')} d`, now)).d;
    const c = await one(`WITH f AS (SELECT device, MIN(${day('ts')}) d0 FROM events WHERE kind='open' GROUP BY device),
      c AS (SELECT * FROM f WHERE d0 >= date(?, '-' || ? || ' day') AND d0 < ?)
      SELECT COUNT(*) cohort, SUM(EXISTS(SELECT 1 FROM events e WHERE e.device=c.device AND e.kind='open' AND ${day('e.ts')} = date(c.d0,'+1 day'))) back FROM c`, today, d, today);
    const rows = (await db.prepare(`SELECT ${day('ts')} day, kind, COUNT(DISTINCT device) dev, COUNT(*) n FROM events WHERE ts >= ? AND kind IN ('open','share','join') GROUP BY day, kind`).bind(now - 15 * 86400000).all()).results;
    const pr = (await db.prepare(`SELECT ${day('ts')} day, COUNT(*) n FROM pass WHERE ts >= ? GROUP BY day`).bind(now - 15 * 86400000).all()).results;
    const series = [];
    for (let i = Math.min(d, 14) - 1; i >= 0; i--) {
      const dd = new Date(now - OFF * 1000 - i * 86400000).toISOString().slice(0, 10);
      const g = (k, f) => rows.find((r) => r.day === dd && r.kind === k)?.[f] ?? 0;
      series.push({ day: dd, open: g('open', 'dev'), share: g('share', 'n'), pass: pr.find((r) => r.day === dd)?.n ?? 0, join: g('join', 'dev') });
    }
    return json({ days: d, active, shares: sh.n, sharers: sh.m, arrivals, joins, passes, d1: c.cohort > 0 ? { cohort: c.cohort, back: c.back || 0 } : null, series });
  }

  return json({ error: 'nao encontrado' }, 404);
}


// Cada módulo tem endereço e prévia de WhatsApp próprios. Todos abrem o mesmo app, já na tela certa e sem login.
const PORTAS = {
  jogo: ["Laço na Barragem", "5 bois na barragem de Sobradinho. O último é dourado. Quantos você laça?", "/img/og-barragem.jpg"],
  praca: ["Boi na Praça", "Os bois fugiram pra praça de Sobradinho. Entra, laça um e ajuda a montar a festa da cidade.", "/img/og-praca.jpg"],
  quiz: ["Que tipo de sobradinhense é você?", "7 perguntas, 1 minuto, sem cadastro. Descobre o seu e desafia alguém.", "/img/og-site.jpg"],
  voto: ["A pergunta de hoje em Sobradinho", "Uma pergunta por dia. Vota em 2 segundos e vê o que a cidade respondeu.", "/img/og-site.jpg"],
  telefones: ["Telefones que salvam", "SAMU, polícia, bombeiros, energia. Toca e liga. Guarda esse link.", "/img/og-site.jpg"],
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const js = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, "");
function cartaDoLink(p) {
  const n = p.n && p.n !== "Vaqueiro" ? p.n : "Um vizinho";
  if (p.t === "laco") return [p.s ? `${n} fez ${p.s} pontos. Duvido você bater!` : `${n} laçou ${p.l} ${p.l === 1 ? "boi" : "bois"}. Duvido você bater!`, `Laço na Barragem${p.h ? ", pelo bairro " + p.h : ""}. Toca e joga, sem baixar nada.`, "/img/og-barragem.jpg"];
  if (p.t === "vote") return [`${n} votou. E você?`, "A pergunta de hoje em Sobradinho. Vota em 2 segundos.", "/img/og-site.jpg"];
  if (p.t === "quiz") return [`${n} te desafiou no teste`, "Que tipo de sobradinhense é você? 1 minuto, sem cadastro.", "/img/og-site.jpg"];
  return ["Sobradinho Online", "Te mandaram um convite de Sobradinho.", "/img/og-site.jpg"];
}
async function abreApp(u, [titulo, desc, img], script) {
  const r = await fetch("https://" + APP + "/", { headers: { accept: "text/html" } });
  if (!r.ok) return Response.redirect("https://" + NOVO + "/app/", 302);
  let h = await r.text();
  h = h.replace(/<title>[\s\S]*?<\/title>/i, "").replace(/<meta[^>]+(?:property="og:[^"]*"|name="twitter:[^"]*"|name="description")[^>]*>/gi, "").replace(/<link[^>]+rel="canonical"[^>]*>/gi, "");
  const url = "https://" + u.hostname + u.pathname, pic = "https://" + NOVO + img;
  const cab = `<title>${esc(titulo)} | Sobradinho Online</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Sobradinho Online"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${pic}"><meta name="twitter:card" content="summary_large_image"><script>${script}</script>`;
  h = rew(h).replace(/<head([^>]*)>/i, (m) => m + cab);
  return new Response(h, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
}
async function rotaDoApp(req, env, u) {
  if (req.method !== "GET" && req.method !== "HEAD") return null;
  const c = u.pathname.replace(/\/+$/, "") || "/";
  const d = /^\/d\/([a-z0-9]{4,12})$/.exec(c);
  if (d) {
    const row = await env.DB.prepare("SELECT payload, ref FROM shortl WHERE code = ?").bind(d[1]).first();
    if (!row) return Response.redirect("https://" + NOVO + "/jogo", 302);
    let p = {}; try { p = JSON.parse(row.payload || "{}"); } catch { /* link antigo quebrado */ }
    return abreApp(u, cartaDoLink(p), "window.__SHORT=" + js({ payload: p, ref: row.ref }) + (p.t === "laco" ? ';window.__PORTA="jogo"' : p.t === "vote" ? ';window.__PORTA="voto"' : p.t === "quiz" ? ';window.__PORTA="quiz"' : ""));
  }
  if (u.hostname !== NOVO) return null;
  const k = c.slice(1);
  if (Object.hasOwn(PORTAS, k)) return abreApp(u, PORTAS[k], "window.__PORTA=" + js(k));
  if (c === "/" && u.searchParams.has("q") && !u.searchParams.has("x")) return Response.redirect("https://" + NOVO + "/quiz" + u.search, 302);
  // links antigos de voto, teste, post e convite foram montados com a raiz do site: leva pro app sem perder nada
  if (c === "/" && ["x", "q", "p", "c"].some((q) => u.searchParams.has(q))) return Response.redirect("https://" + NOVO + "/app/" + u.search, 302);
  return null;
}
// Hub: em vez de "conhecer o app" (genérico), cada módulo com a sua porta.
function arrumaHub(t) {
  const m = [["/praca", "Boi na Praça: entra e laça"], ["/quiz", "Que tipo de sobradinhense é você?"], ["/voto", "Pergunta de hoje"], ["/telefones", "Telefones que salvam"], ["/servicos", "Achar quem resolve"], ["/app/", "Ver tudo no app"]];
  const css = `<style>.mods{display:grid;grid-template-columns:1fr 1fr;gap:10px}.mods a{min-height:64px;display:flex;align-items:center;padding:12px 14px;border-radius:20px;background:#fff;color:#0b1442;font:800 16px/1.15 var(--disp);text-decoration:none;box-shadow:0 14px 30px -20px rgba(3,10,70,.8)}.mods a:last-child{grid-column:1/-1;min-height:52px;justify-content:center;background:rgba(255,255,255,.18);color:#fff;box-shadow:none}.mods a:active{transform:scale(.97)}</style>`;
  const fila = `<nav class="mods" aria-label="O que tem aqui">${m.map(([h, n]) => `<a href="${h}?r=hub">${n}</a>`).join("")}</nav>`;
  return t.replace("</head>", css + "</head>").replace(/https:\/\/jogo\.sobradinho\.online\/\?barragem=laco&(?:amp;)?r=hub-jogo/, "/jogo?r=hub-jogo")
    .replace(/(<a class="card site"[\s\S]*?<\/a>)/, fila)
    .replace(/g\.href='[^']*'\+r\+'-jogo';s\.href='\/sobre\?r='\+r/, "g.href='/jogo?r='+r+'-jogo';document.querySelectorAll('.mods a').forEach(a=>{a.href=a.pathname+'?r='+r})");
}
// Prateleira: categoria vazia vira convite, não "0 cadastrado(s)". Título legível sobre o azul.
function tituloLegivel(t) {
  return t.replace("</head>", "<style>h1{color:#fff}h1+p.sub{color:#fff}body{background:linear-gradient(180deg,#05239a 0,#0a2fe0 300px,#2458ec 470px,#8fb8ff 620px,#dbe7ff 740px,#f2f5ff 840px) no-repeat,#f2f5ff}</style></head>");
}
function arrumaServicos(t) {
  return tituloLegivel(t).replace(/<span>0 cadastrado\(s\)<\/span>/g, '<span style="color:#0154e0;font-weight:800">Seja o primeiro</span>')
    .replace(/<span>1 cadastrado\(s\)<\/span>/g, "<span>1 contato</span>").replace(/<span>(\d+) cadastrado\(s\)<\/span>/g, "<span>$1 contatos</span>");
}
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
      a.n = apelido(m.n); a.h = BAIRROS.has(m.h) ? m.h : ""; a.c = 0; a.sala = sala; ws.serializeAttachment(a); this.pos.set(a.id, [0, 62, 0, 0, 0]);
      a.teste = a.n === "QA-teste"; ws.serializeAttachment(a); const p = await this.placar(); if (!a.teste) { p.hoje++; await this.s.storage.put("placar", p); } const outros = this.vivos(sala).filter((w) => w !== ws);
      this.manda(ws, { t: "oi", id: a.id, p: this.publico(p, outros.length + 1), gente: outros.map((w) => this.cara(w.deserializeAttachment())) });
      this.todos(sala, { t: "novo", o: this.cara(a) }, ws); this.todos(sala, { t: "on", n: outros.length + 1 }, ws); return;
    }
    if (!a.n) return;
    if (m.t === "p" && Array.isArray(m.q)) this.anda(a, m.q);
    else if (m.t === "ac") { if (agora - (a.ac || 0) < 1200) return; a.ac = agora; ws.serializeAttachment(a); this.todos(a.sala, { t: "ac", id: a.id, k: Math.max(0, Math.min(5, m.k | 0)) }, ws); }
    else if (m.t === "boi") {
      if (Array.isArray(m.q)) this.anda(a, m.q); const q = this.pos.get(a.id) || [0, 62]; const perto = Math.hypot(q[0], q[1] - 6) < 16; const s = (agora / 1000) % 600; const ouro = m.g === true && s < 215;
      if (a.teste || !perto || agora - (a.b || 0) < 4000 || (a.q || 0) >= DIA_MAX) return; a.b = agora; a.q = (a.q || 0) + 1; ws.serializeAttachment(a);
      const p = await this.placar(); p.total++; if (a.h) p.bairros[a.h] = (p.bairros[a.h] || 0) + 1; await this.s.storage.put("placar", p);
      for (const w of this.vivos()) { const b = w.deserializeAttachment(); this.manda(w, { t: "boi", id: a.id, n: a.n, h: a.h, g: ouro, p: this.publico(p, this.vivos(b.sala).length) }); }
    }
  }
  cara(a) { const q = this.pos.get(a.id) || [0, 62, 0, 0, 0]; return { id: a.id, n: a.n, h: a.h, c: a.c || 0, x: q[0], z: q[1], r: q[2], v: q[3], w: q[4] }; }
  anda(a, q) { this.pos.set(a.id, [num(q[0], 60), num(q[1], 80), num(q[2], 100), num(q[3], 14), Math.max(0, Math.min(2, q[4] | 0))]); this.sujo.add(a.id); if (!this.tm) this.tm = setTimeout(() => { this.tm = null; this.solta(); }, 200); }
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
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.hostname === "www." + NOVO) { u.hostname = NOVO; return Response.redirect(u.toString(), 301); }
    const wa = u.hostname === NOVO && /^\/(?:55)?(\d{10,11})\/?$/.exec(u.pathname);
    if (wa) { const tx = u.searchParams.get("text"); return new Response(null, { status: 302, headers: { location: "https://wa.me/55" + wa[1] + (tx ? "?text=" + encodeURIComponent(tx.slice(0, 500)) : ""), "cache-control": "no-store" } }); }
    if (u.hostname === NOVO || u.hostname === JOGO) { try { const a = await rotaDoApp(req, env, u); if (a) return a; } catch (e) { /* segue pro caminho normal */ } }
    let origem, caminho = u.pathname;
    if ((u.hostname === NOVO || u.hostname === JOGO) && caminho.startsWith("/api/")) { try { const pr = await rotaPraca(req, env, u); if (pr) return pr; return await handleApi(req, env, u); } catch (e) { return J({ error: "erro" }, 500); } }
    if (u.hostname === NOVO && caminho.startsWith("/laco/api/")) return lacoApi(req, env, caminho.slice(10));
    if (u.hostname === JOGO) origem = APP;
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
      const servicos = u.hostname === NOVO && /^\/servicos\/?$/.test(u.pathname) && /html/.test(ct);
      const criar = u.hostname === NOVO && /^\/criar\/?$/.test(u.pathname) && /html/.test(ct);
      const hub = u.hostname === NOVO && u.pathname === "/" && /html/.test(ct);
      return new Response(servicos ? arrumaServicos(rew(t)) : criar ? tituloLegivel(rew(t)) : hub ? arrumaHub(rew(t)) : rew(t), { status: r.status, headers: out });
    }
    return new Response(r.body, { status: r.status, headers: out });
  }
};