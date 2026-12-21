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

export async function handleApi(request, env, url) {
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
