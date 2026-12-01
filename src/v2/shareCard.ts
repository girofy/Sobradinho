// Cartões de compartilhar (1080x1920, formato Status/Stories), gerados no aparelho, sem servidor.
const W = 1080;
const H = 1920;
const FONT = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const BASE = (import.meta as any).env?.BASE_URL || '/';

const cache = new Map<string, Promise<HTMLImageElement | null>>();
function loadImg(src: string): Promise<HTMLImageElement | null> {
  const url = /^(data:|blob:|https?:)/.test(src) ? src : BASE + src.replace(/^\//, '');
  if (!cache.has(url)) {
    cache.set(url, new Promise((resolve) => {
      const im = new Image();
      if (/^https?:/.test(url)) im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = url;
    }));
  }
  return cache.get(url)!;
}

async function ready() {
  try { await (document as any).fonts?.load(`800 40px ${FONT}`); await (document as any).fonts?.ready; } catch { /* segue com a fonte do sistema */ }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines = 99): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    let last = cut[maxLines - 1];
    while (last && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
    cut[maxLines - 1] = last.trimEnd() + '…';
    return cut;
  }
  return lines;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cover(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / im.width, h / im.height);
  const dw = im.width * s, dh = im.height * s;
  ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function toFile(c: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((resolve) => c.toBlob((b) => resolve(new File([b!], name, { type: 'image/png' })), 'image/png'));
}

/** Fundo comum: foto da cidade escurecida + marca no topo. */
async function stage(photo = 'img/boas-vindas.jpg') {
  await ready();
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#0B1F4D';
  ctx.fillRect(0, 0, W, H);
  const im = await loadImg(photo);
  if (im) cover(ctx, im, 0, 0, W, H);

  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(8,16,40,.78)');
  shade.addColorStop(0.35, 'rgba(8,16,40,.52)');
  shade.addColorStop(0.7, 'rgba(8,16,40,.78)');
  shade.addColorStop(1, 'rgba(6,12,32,.96)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);

  // brilho quente do pôr do sol
  const glow = ctx.createRadialGradient(W * 0.85, 120, 20, W * 0.85, 120, 700);
  glow.addColorStop(0, 'rgba(251,146,60,.55)'); glow.addColorStop(1, 'rgba(251,146,60,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

  // marca
  const logo = await loadImg('img/logo.png');
  ctx.fillStyle = '#FFFFFF';
  rr(ctx, 70, 70, 116, 116, 30); ctx.fill();
  if (logo) { ctx.save(); rr(ctx, 70, 70, 116, 116, 30); ctx.clip(); ctx.drawImage(logo, 80, 80, 96, 96); ctx.restore(); }
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('Sobradinho Online', 212, 118);
  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText('A cidade num lugar só', 212, 160);
  return { c, ctx };
}

function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string, fg: string, size = 34) {
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + 56;
  ctx.fillStyle = bg; rr(ctx, x, y, w, size + 40, (size + 40) / 2); ctx.fill();
  ctx.fillStyle = fg; ctx.fillText(text, x + 28, y + size + 8);
  return w;
}

function footer(ctx: CanvasRenderingContext2D, cta: string, code: string, light = false) {
  const grad = ctx.createLinearGradient(90, 0, W - 90, 0);
  grad.addColorStop(0, light ? '#F97316' : '#F97316'); grad.addColorStop(1, light ? '#F97316' : '#FBBF24');
  ctx.fillStyle = grad; rr(ctx, 90, H - 330, W - 180, 150, 75); ctx.fill();
  ctx.fillStyle = light ? '#FFFFFF' : '#111827';
  ctx.font = `800 56px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(cta, W / 2, H - 252);
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(window.location.host, W / 2, H - 202);
  ctx.fillStyle = light ? '#52525B' : 'rgba(255,255,255,.8)';
  ctx.font = `600 32px ${FONT}`;
  ctx.fillText('Link na legenda · de graça, sem pegadinha', W / 2, H - 120);
  ctx.textAlign = 'left';
}

export interface VoteCardOpts {
  kicker: string;
  question: string;
  options: string[];
  mine: string;
  code: string;
  /** porcentagens por opção (mesma ordem), quando o resultado já está liberado */
  pcts?: number[];
}

export async function voteCard(o: VoteCardOpts): Promise<File> {
  const { c, ctx } = await stage('img/boas-vindas.jpg');
  const hot = /treta/i.test(o.kicker);
  pill(ctx, hot ? '🔥 TRETA DO DIA' : o.kicker.toUpperCase(), 90, 300, hot ? '#F97316' : 'rgba(255,255,255,.18)', hot ? '#111827' : '#FFFFFF');

  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24;
  let size = 96;
  let lines: string[] = [];
  for (; size >= 60; size -= 6) { ctx.font = `800 ${size}px ${FONT}`; lines = wrap(ctx, o.question, W - 180); if (lines.length <= 5) break; }
  let y = 470;
  for (const l of lines) { ctx.fillText(l, 90, y); y += size * 1.08; }
  ctx.shadowBlur = 0;

  y += 36;
  const n = Math.min(o.options.length, 4);
  const rowH = n > 3 ? 112 : 128;
  for (let i = 0; i < n; i++) {
    const t = o.options[i];
    const mine = t === o.mine;
    const pct = o.pcts?.[i];
    ctx.fillStyle = mine ? '#2563EB' : 'rgba(255,255,255,.14)';
    rr(ctx, 90, y, W - 180, rowH, 40); ctx.fill();
    if (!mine) { ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 3; rr(ctx, 90, y, W - 180, rowH, 40); ctx.stroke(); }
    if (pct !== undefined) {
      ctx.save(); rr(ctx, 90, y, W - 180, rowH, 40); ctx.clip();
      ctx.fillStyle = mine ? 'rgba(255,255,255,.28)' : 'rgba(251,191,36,.45)';
      ctx.fillRect(90, y, (W - 180) * (pct / 100), rowH);
      ctx.restore();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `${mine ? 800 : 700} 46px ${FONT}`;
    const label = (mine ? '✓  ' : '') + t;
    ctx.fillText(label.length > 30 ? label.slice(0, 29) + '…' : label, 130, y + rowH / 2 + 16);
    if (pct !== undefined) { ctx.textAlign = 'right'; ctx.fillText(`${Math.round(pct)}%`, W - 130, y + rowH / 2 + 16); ctx.textAlign = 'left'; }
    y += rowH + 22;
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText('Eu votei. E você?', 90, Math.min(y + 80, H - 420));
  footer(ctx, 'Vote também', o.code);
  return toFile(c, 'sobradinho-voto.png');
}

export interface PostCardOpts {
  name: string;
  handle: string;
  text: string;
  photo?: string;
  hood?: string;
  code: string;
}

export async function postCard(o: PostCardOpts): Promise<File> {
  const { c, ctx } = await stage('img/boas-vindas.jpg');
  const ph = o.photo ? await loadImg(o.photo) : null;
  let y = 290;
  if (ph) {
    ctx.save(); rr(ctx, 90, y, W - 180, 760, 48); ctx.clip(); cover(ctx, ph, 90, y, W - 180, 760); ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 4; rr(ctx, 90, y, W - 180, 760, 48); ctx.stroke();
    y += 760 + 70;
  } else {
    ctx.fillStyle = '#FBBF24'; ctx.font = `800 220px ${FONT}`; ctx.fillText('“', 80, y + 220); y += 250;
  }

  const hasPhoto = !!ph;
  let size = hasPhoto ? 54 : 78;
  let lines: string[] = [];
  const maxLines = hasPhoto ? 5 : 9;
  for (; size >= 42; size -= 4) { ctx.font = `700 ${size}px ${FONT}`; lines = wrap(ctx, o.text, W - 180, 99); if (lines.length <= maxLines) break; }
  if (lines.length > maxLines) { ctx.font = `700 ${size}px ${FONT}`; lines = wrap(ctx, o.text, W - 180, maxLines); }
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 20;
  for (const l of lines) { ctx.fillText(l, 90, y); y += size * 1.25; }
  ctx.shadowBlur = 0;

  y = Math.min(y + 40, H - 520);
  ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.arc(130, y + 30, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111827'; ctx.font = `800 44px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText((o.name.trim()[0] || '?').toUpperCase(), 130, y + 46); ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF'; ctx.font = `800 44px ${FONT}`;
  ctx.fillText(o.name.length > 24 ? o.name.slice(0, 23) + '…' : o.name, 196, y + 28);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = `600 32px ${FONT}`;
  ctx.fillText(`@${o.handle}${o.hood ? ' · ' + o.hood : ''}`, 196, y + 70);

  footer(ctx, 'Entra e comenta', o.code);
  return toFile(c, 'sobradinho-post.png');
}

export interface InviteCardOpts {
  name: string;
  founderNumber?: number | null;
  verified?: boolean;
  code: string;
}

export async function inviteCard(o: InviteCardOpts): Promise<File> {
  const { c, ctx } = await stage('img/pessoas.jpg');
  ctx.textAlign = 'center';
  if (o.founderNumber) {
    ctx.fillStyle = '#FBBF24'; ctx.font = `800 46px ${FONT}`;
    ctx.fillText('FUNDADOR', W / 2, 520);
    const g = ctx.createLinearGradient(0, 560, 0, 1000);
    g.addColorStop(0, '#FDE68A'); g.addColorStop(1, '#F97316');
    ctx.fillStyle = g; ctx.font = `800 400px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 40;
    ctx.fillText(`#${o.founderNumber}`, W / 2, 920);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFFFFF'; ctx.font = `800 62px ${FONT}`;
    const l = wrap(ctx, `${o.name} é um dos 100 primeiros de Sobradinho Online`, W - 200);
    let y = 1060; for (const t of l) { ctx.fillText(t, W / 2, y); y += 76; }
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = `600 40px ${FONT}`;
    ctx.fillText('O número fica pra sempre no perfil.', W / 2, y + 30);
  } else {
    ctx.fillStyle = '#FFFFFF'; ctx.font = `800 100px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24;
    let y = 640;
    for (const t of ['Sobradinho', 'tá aqui.', 'E você?']) { ctx.fillText(t, W / 2, y); y += 118; }
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = `600 44px ${FONT}`;
    for (const t of wrap(ctx, `${o.name} te chamou pra cidade. É de graça e leva 1 minuto.`, W - 200)) { ctx.fillText(t, W / 2, y + 40); y += 58; }
  }
  ctx.textAlign = 'left';
  footer(ctx, 'Entrar em Sobradinho', o.code);
  return toFile(c, 'sobradinho-convite.png');
}

export interface QuizCardOpts {
  name: string;
  emoji: string;
  title: string;
  tagline: string;
  traits: string[];
  code: string;
}

export async function quizCard(o: QuizCardOpts): Promise<File> {
  const { c, ctx } = await stage('img/barragem.jpg');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FBBF24'; ctx.font = `800 40px ${FONT}`;
  ctx.fillText('TESTE: QUE TIPO DE SOBRADINHENSE É VOCÊ?', W / 2, 290, W - 120);
  ctx.fillStyle = '#FFFFFF'; ctx.font = `600 48px ${FONT}`;
  ctx.fillText(o.name ? `${o.name} é` : 'Eu sou', W / 2, 380);
  ctx.font = `230px ${FONT}`;
  ctx.fillText(o.emoji, W / 2, 640);

  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 24;
  ctx.fillStyle = '#FFFFFF';
  let size = 104;
  let lines: string[] = [];
  for (; size >= 66; size -= 6) { ctx.font = `800 ${size}px ${FONT}`; lines = wrap(ctx, o.title, W - 160); if (lines.length <= 2) break; }
  let y = 780;
  for (const l of lines) { ctx.fillText(l, W / 2, y); y += size * 1.06; }
  ctx.shadowBlur = 0;

  y += 6;
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `600 40px ${FONT}`;
  for (const l of wrap(ctx, o.tagline, W - 200, 3)) { ctx.fillText(l, W / 2, y + 40); y += 54; }

  y += 56;
  for (const t of o.traits.slice(0, 3)) {
    ctx.fillStyle = 'rgba(255,255,255,.15)'; rr(ctx, 100, y, W - 200, 76, 38); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = `700 34px ${FONT}`;
    ctx.fillText(wrap(ctx, '✓ ' + t, W - 280, 1)[0], W / 2, y + 50);
    y += 90;
  }
  ctx.textAlign = 'left';
  footer(ctx, 'Descubra o seu tipo', o.code);
  return toFile(c, 'sobradinho-meu-tipo.png');
}

export function downloadFile(file: File) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}


// ---------- Ingresso do Forró ----------
export interface PassCardOpts {
  name: string;
  hood: string;
  /** noites escolhidas: cada item já vem com se está aceso */
  nights: { short: string; day: number; on: boolean }[];
  month: string;
  edition: string;
  seq: number | null;
  total: number | null;
}

function hash32(str: string) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function seeded(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
function spaced(ctx: CanvasRenderingContext2D, px: number) { try { (ctx as any).letterSpacing = `${px}px`; } catch { /* sem suporte: segue sem espaçamento */ } }

/** Ingresso 1080x1920: cada um sai diferente (código de barras e carimbo nascem do nome), com bandeirinhas de São João. */
export async function passCard(o: PassCardOpts): Promise<File> {
  await ready();
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';
  const seed = hash32(`${o.name}|${o.hood}|${o.nights.map((n) => (n.on ? 1 : 0)).join('')}`);
  const rnd = seeded(seed);

  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);

  // bandeirinhas
  const flag = ['#F97316', '#FBBF24', '#2563EB', '#F43F5E', '#16A34A', '#7C3AED'];
  const swag = (x0: number, x1: number, y: number, sag: number, n: number, off: number) => {
    const cx = (x0 + x1) / 2, cy = y + 2 * sag;
    ctx.strokeStyle = '#D4D4D8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo(cx, cy, x1, y); ctx.stroke();
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
      const yy = u * u * y + 2 * u * t * cy + t * t * y;
      ctx.fillStyle = flag[(i + off) % flag.length];
      ctx.beginPath(); ctx.moveTo(x - 30, yy - 1); ctx.lineTo(x + 30, yy - 1); ctx.lineTo(x, yy + 70); ctx.closePath(); ctx.fill();
    }
  };
  swag(-40, W / 2, 30, 60, 8, 0); swag(W / 2, W + 40, 30, 60, 8, 2);
  swag(-40, W / 2, 104, 50, 8, 3); swag(W / 2, W + 40, 104, 50, 8, 5);

  spaced(ctx, 6);
  ctx.fillStyle = '#0B1F4D'; ctx.font = `800 30px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('SOBRADINHO ONLINE', W / 2, 270);
  spaced(ctx, 0);

  // ingresso
  const x0 = 70, y0 = 290, tw = W - 140, th = 1100, pf = 930; // pf = linha pontilhada (destaque)
  const ticketPath = () => {
    ctx.beginPath(); rr(ctx, x0, y0, tw, th, 44);
    ctx.moveTo(x0 + 34, y0 + pf); ctx.arc(x0, y0 + pf, 34, 0, Math.PI * 2, true);
    ctx.moveTo(x0 + tw + 34, y0 + pf); ctx.arc(x0 + tw, y0 + pf, 34, 0, Math.PI * 2, true);
  };
  ctx.save(); ctx.shadowColor = 'rgba(120,53,15,.28)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#FFF4DC'; ticketPath(); ctx.fill('evenodd'); ctx.restore();
  ctx.strokeStyle = '#F1DDB0'; ctx.lineWidth = 3; ticketPath(); ctx.stroke();

  ctx.save();
  ticketPath(); ctx.clip('evenodd');
  const band = ctx.createLinearGradient(x0, 0, x0 + tw, 0);
  band.addColorStop(0, '#F97316'); band.addColorStop(1, '#FBBF24');
  ctx.fillStyle = band; ctx.fillRect(x0, y0, tw, 110);
  // textura de papel
  for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(120,53,15,${rnd() * 0.05})`; ctx.fillRect(x0 + rnd() * tw, y0 + 110 + rnd() * (th - 110), 2 + rnd() * 6, 1 + rnd() * 2); }

  const cx = W / 2;
  spaced(ctx, 7);
  ctx.fillStyle = '#0B1F4D'; ctx.font = `800 36px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('INGRESSO · PASSAPORTE', cx, y0 + 70);
  ctx.fillStyle = '#C2410C'; ctx.font = `800 34px ${FONT}`;
  ctx.fillText(o.edition.toUpperCase(), cx, y0 + 175);
  spaced(ctx, 0);
  ctx.fillStyle = '#0B1F4D'; ctx.font = `800 118px ${FONT}`;
  ctx.fillText('FORRÓ DO', cx, y0 + 285);
  ctx.fillText('VAQUEIRO', cx, y0 + 392);
  ctx.fillStyle = '#9A3412'; ctx.font = `800 52px ${FONT}`;
  ctx.fillText(`${o.nights.map((n) => n.day).join(' · ')} ${o.month.toUpperCase()}`, cx, y0 + 462);

  ctx.strokeStyle = 'rgba(11,31,77,.18)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 + 70, y0 + 498); ctx.lineTo(x0 + tw - 70, y0 + 498); ctx.stroke();

  // portador
  ctx.textAlign = 'left';
  spaced(ctx, 5); ctx.fillStyle = '#78716C'; ctx.font = `800 28px ${FONT}`;
  ctx.fillText('PORTADOR(A)', x0 + 70, y0 + 552); spaced(ctx, 0);
  const nm = (o.name.trim() || 'Sobradinhense').toUpperCase();
  let fs = 112; for (; fs > 54; fs -= 6) { ctx.font = `800 ${fs}px ${FONT}`; if (ctx.measureText(nm).width <= tw - 140 - 150) break; }
  ctx.fillStyle = '#0B1F4D'; ctx.fillText(nm, x0 + 70, y0 + 552 + 20 + fs * 0.82);
  ctx.fillStyle = '#9A3412'; ctx.font = `700 38px ${FONT}`;
  ctx.fillText(`SOBRADINHO · ${o.hood.toUpperCase()}`, x0 + 70, y0 + 552 + 20 + fs * 0.82 + 62);

  // noites
  const gap = 22, cw = (tw - 140 - gap * 2) / 3, ch = 112, cy0 = y0 + 770;
  o.nights.forEach((n, i) => {
    const x = x0 + 70 + i * (cw + gap);
    if (n.on) {
      ctx.fillStyle = '#F97316'; rr(ctx, x, cy0, cw, ch, 30); ctx.fill();
      ctx.fillStyle = '#0B1F4D';
    } else {
      ctx.setLineDash([12, 10]); ctx.strokeStyle = '#A8A29E'; ctx.lineWidth = 3; rr(ctx, x, cy0, cw, ch, 30); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#A8A29E';
    }
    ctx.textAlign = 'center';
    ctx.font = `800 30px ${FONT}`; ctx.fillText(n.short, x + cw / 2, cy0 + 44);
    ctx.font = `800 54px ${FONT}`; ctx.fillText(String(n.day), x + cw / 2, cy0 + 96);
  });

  // linha pontilhada e canhoto
  ctx.setLineDash([16, 14]); ctx.strokeStyle = 'rgba(11,31,77,.35)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x0 + 50, y0 + pf); ctx.lineTo(x0 + tw - 50, y0 + pf); ctx.stroke(); ctx.setLineDash([]);
  // código de barras único
  let bx = x0 + 70; const by = y0 + pf + 40, bh = 90;
  ctx.fillStyle = '#0B1F4D';
  while (bx < x0 + 70 + 520) { const w = 3 + Math.floor(rnd() * 3) * 3; ctx.fillRect(bx, by, w, bh); bx += w + 3 + Math.floor(rnd() * 3) * 2; }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0B1F4D'; ctx.font = `800 62px ${FONT}`;
  ctx.fillText(o.seq ? `Nº ${String(o.seq).padStart(4, '0')}` : 'PASSAPORTE', x0 + tw - 70, by + 52);
  ctx.fillStyle = '#78716C'; ctx.font = `700 26px ${FONT}`;
  ctx.fillText(`ID ${seed.toString(16).toUpperCase().slice(0, 6)}`, x0 + tw - 70, by + 92);
  ctx.restore();

  // carimbo do bairro
  ctx.save();
  ctx.translate(W - 230, y0 + 640); ctx.rotate(-0.22);
  ctx.strokeStyle = 'rgba(194,65,12,.88)'; ctx.fillStyle = 'rgba(194,65,12,.9)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, 112, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 98, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'center'; spaced(ctx, 3);
  ctx.font = `800 22px ${FONT}`; ctx.fillText('TORCIDA DO', 0, -44);
  spaced(ctx, 0);
  const hd = o.hood.toUpperCase();
  let hs = 40; for (; hs > 20; hs -= 2) { ctx.font = `800 ${hs}px ${FONT}`; if (ctx.measureText(hd).width <= 168) break; }
  ctx.fillText(hd, 0, 12);
  spaced(ctx, 3); ctx.font = `800 20px ${FONT}`; ctx.fillText('SOBRADINHO', 0, 56); spaced(ctx, 0);
  ctx.restore();

  // chamada final
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0B1F4D'; ctx.font = `800 50px ${FONT}`;
  ctx.fillText(o.total && o.total >= 5 ? `${o.total} sobradinhenses já vão.` : 'Sobradinho inteira vai.', cx, y0 + th + 90);
  ctx.fillStyle = '#EA580C'; ctx.font = `800 72px ${FONT}`;
  ctx.fillText('E você?', cx, y0 + th + 168);
  footer(ctx, 'Faz o seu em 10 segundos', '', true);
  return toFile(c, 'ingresso-forro-do-vaqueiro.png');
}


// ---------- Copa Vaquejada dos Bairros ----------
export interface GameCardOpts { name: string; hood: string; score: number; tierTitle: string; tierEmoji: string; rank: number | null; players: number | null; scene?: string | null; grade?: string; unit?: string; line?: string }

export async function gameCard(o: GameCardOpts): Promise<File> {
  if (o.scene) {
    const im = await loadImg(o.scene);
    if (im) return gameCardScene(o, im);
  }
  return gameCardPlain(o);
}

async function gameCardScene(o: GameCardOpts, im: HTMLImageElement): Promise<File> {
  await ready();
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  const flag = ['#F97316', '#FBBF24', '#2563EB', '#F43F5E', '#16A34A', '#7C3AED'];
  for (const [y, sag, off] of [[30, 56, 0]] as const) for (const [x0, x1] of [[-40, W / 2], [W / 2, W + 40]] as const) {
    const cx = (x0 + x1) / 2, cy = y + 2 * sag; ctx.strokeStyle = '#D4D4D8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo(cx, cy, x1, y); ctx.stroke();
    for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8, u = 1 - t; const x = u * u * x0 + 2 * u * t * cx + t * t * x1, yy = u * u * y + 2 * u * t * cy + t * t * y; ctx.fillStyle = flag[(i + off + (x0 > 0 ? 2 : 0)) % flag.length]; ctx.beginPath(); ctx.moveTo(x - 30, yy - 1); ctx.lineTo(x + 30, yy - 1); ctx.lineTo(x, yy + 70); ctx.closePath(); ctx.fill(); }
  }
  ctx.textAlign = 'center'; spaced(ctx, 5); ctx.fillStyle = '#EA580C'; ctx.font = `800 34px ${FONT}`;
  ctx.fillText(o.unit ? 'LAÇO NA BARRAGEM DE SOBRADINHO' : 'VAQUEJADA NA BARRAGEM DE SOBRADINHO', W / 2, 250); spaced(ctx, 0);
  // cena do jogo
  const x0 = 70, y0 = 290, w = W - 140, h = 880;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16; ctx.fillStyle = '#000'; rr(ctx, x0, y0, w, h, 48); ctx.fill(); ctx.restore();
  ctx.save(); rr(ctx, x0, y0, w, h, 48); ctx.clip(); cover(ctx, im, x0, y0, w, h);
  const sh = ctx.createLinearGradient(0, y0 + h - 300, 0, y0 + h); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = sh; ctx.fillRect(x0, y0 + h - 300, w, 300);
  ctx.restore();
  if (o.grade) { ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.arc(x0 + w - 120, y0 + 120, 84, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.font = `800 110px ${FONT}`; ctx.fillText(o.grade, x0 + w - 120, y0 + 156); }
  ctx.fillStyle = '#FFFFFF'; ctx.font = `800 52px ${FONT}`; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 14;
  ctx.fillText(`${o.name || 'Um vaqueiro'} · ${o.hood}`, W / 2, y0 + h - 40); ctx.shadowBlur = 0;
  // placar
  ctx.fillStyle = o.unit ? '#2563EB' : '#F97316'; ctx.font = `800 200px ${FONT}`; ctx.fillText(String(o.score), W / 2, 1380);
  ctx.fillStyle = '#0B1F4D'; ctx.font = `800 44px ${FONT}`; spaced(ctx, 8); ctx.fillText((o.unit || 'PONTOS').toUpperCase(), W / 2, 1440); spaced(ctx, 0);
  const label = o.line || `${o.tierEmoji}  ${o.tierTitle}${o.rank && o.players && o.players >= 5 ? `  ·  ${o.rank}º de ${o.players}` : ''}`;
  ctx.fillStyle = '#0B1F4D'; ctx.font = `800 44px ${FONT}`; ctx.fillText(label, W / 2, 1520);
  footer(ctx, o.unit ? 'Joga e ajuda o seu bairro' : 'Bate meu recorde, é de graça', '', true);
  return toFile(c, 'vaquejada-barragem.png');
}

async function gameCardPlain(o: GameCardOpts): Promise<File> {
  await ready();
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';
  const rnd = seeded(hash32(`${o.name}|${o.score}`));
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#FDE9C8'; ctx.fillRect(0, 1400, W, 140);
  ctx.font = `170px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('🐂', W / 2, 1520);

  const flag = ['#F97316', '#FBBF24', '#2563EB', '#F43F5E', '#16A34A', '#7C3AED'];
  for (const [y, sag, off] of [[30, 60, 0], [104, 50, 3]] as const) {
    for (const [x0, x1] of [[-40, W / 2], [W / 2, W + 40]] as const) {
      const cx = (x0 + x1) / 2, cy = y + 2 * sag;
      ctx.strokeStyle = '#D4D4D8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo(cx, cy, x1, y); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const t = (i + 0.5) / 8, u = 1 - t;
        const x = u * u * x0 + 2 * u * t * cx + t * t * x1, yy = u * u * y + 2 * u * t * cy + t * t * y;
        ctx.fillStyle = flag[(i + off + (x0 > 0 ? 2 : 0)) % flag.length];
        ctx.beginPath(); ctx.moveTo(x - 30, yy - 1); ctx.lineTo(x + 30, yy - 1); ctx.lineTo(x, yy + 70); ctx.closePath(); ctx.fill();
      }
    }
  }

  ctx.textAlign = 'center';
  spaced(ctx, 6); ctx.fillStyle = '#EA580C'; ctx.font = `800 32px ${FONT}`;
  ctx.fillText('COPA VAQUEJADA DOS BAIRROS', W / 2, 330); spaced(ctx, 0);
  ctx.fillStyle = '#0B1F4D'; ctx.font = `700 54px ${FONT}`;
  ctx.fillText(`${o.name || 'Um vaqueiro'} fez`, W / 2, 470);
  ctx.fillStyle = '#F97316'; ctx.font = `800 340px ${FONT}`;
  ctx.fillText(String(o.score), W / 2, 800);
  ctx.fillStyle = '#0B1F4D'; ctx.font = `800 62px ${FONT}`; spaced(ctx, 10); ctx.fillText('PONTOS', W / 2, 895); spaced(ctx, 0);

  const label = `${o.tierEmoji}  ${o.tierTitle}`;
  ctx.font = `800 56px ${FONT}`;
  const pw = ctx.measureText(label).width + 90;
  ctx.fillStyle = '#0B1F4D'; rr(ctx, W / 2 - pw / 2, 955, pw, 112, 56); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.fillText(label, W / 2, 1030);

  ctx.fillStyle = '#0B1F4D'; ctx.font = `800 52px ${FONT}`;
  ctx.fillText(`Jogando pelo ${o.hood}`, W / 2, 1150);
  if (o.rank && o.players && o.players >= 5) ctx.fillText(`${o.rank}º de ${o.players} vaqueiros`, W / 2, 1215);
  ctx.fillStyle = '#EA580C'; ctx.font = `800 76px ${FONT}`;
  ctx.fillText('Bate meu recorde?', W / 2, 1290);
  footer(ctx, 'Jogar agora, é de graça', '', true);
  return toFile(c, 'copa-vaquejada.png');
}
