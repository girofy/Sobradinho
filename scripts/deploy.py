#!/usr/bin/env python3
"""Publica o dist no Cloudflare Pages (projeto sobradinho) pela API, com a API do viral junto (_worker.js + D1).
Uso: npm run build && python3 scripts/deploy.py   (precisa de: pip install blake3; token do Cloudflare no ambiente de rede)
Com --stage, só monta a pasta de teste em /tmp/sobradinho-stage (para `wrangler pages dev`)."""
import os, sys, base64, mimetypes, json, subprocess, shutil, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
ACC = os.environ.get('CLOUDFLARE_ACCOUNT_ID', '250f2010bf0067ddd3bfece7ef302d89')
PROJECT = os.environ.get('PAGES_PROJECT', 'sobradinho')
STAGE = '/tmp/sobradinho-stage'

embed = ['/index.html', '/img/og-barragem.jpg', '/img/barragem-capa.jpg', '/site/index.html'] + (['/img/og-site.jpg'] if os.path.exists(DIST + '/img/og-site.jpg') else []) + ['/assets/' + f for f in sorted(os.listdir(DIST + '/assets')) if f.endswith(('.js', '.css', '.glb'))]
files = {}
for rel in embed:
    ct = mimetypes.guess_type(rel)[0] or 'application/octet-stream'
    if ct.startswith('text/') or 'javascript' in ct: ct += '; charset=utf-8'
    files[rel] = {'b': base64.b64encode(open(DIST + rel, 'rb').read()).decode(), 't': ct}
api = open(os.path.join(ROOT, 'worker', 'api.js'), encoding='utf-8').read().replace('export async function handleApi', 'async function handleApi')

OG_JS = r"""
let HTML_TXT = null;
function ogPage(url) {
  const x = url.searchParams.get('x'); if (!x) return null;
  let o; try { const b = x.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(b + '==='.slice((b.length + 3) % 4)); o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))); } catch (e) { return null; }
  return ogFromObj(o);
}
function ogFromObj(o) {
  if (!HTML_TXT) HTML_TXT = new TextDecoder().decode(bytes(FILES['/index.html'].b));
  const esc = (v) => String(v == null ? '' : v).replace(/[<>&"]/g, '').slice(0, 40);
  const n = esc(o.n) || 'Um vizinho';
  let title, desc, img = null;
  if (o.t === 'laco') { const l = Number(o.l) || 0; title = n + ' (' + (esc(o.h) || 'Sobradinho') + ') laçou ' + l + (l === 1 ? ' boi' : ' bois') + ' na Barragem 🐂'; desc = (o.pos ? esc(o.h) + ' é o ' + Number(o.pos) + 'º na tabela. ' : '') + 'Laça o boi na Barragem de Sobradinho e ajuda o seu bairro a subir na tabela. De graça, sem cadastro.'; img = 'https://sobradinho.pages.dev/img/og-barragem.jpg'; }
  else if (o.t === 'game') { title = n + ' fez ' + (Number(o.p) || 0) + ' pontos na Vaquejada na Barragem 🐂'; desc = 'Jogando pelo ' + (esc(o.h) || 'bairro') + '. Corre atrás do boi da usina até o pé do morro e bate o recorde. De graça, sem cadastro.'; img = 'https://sobradinho.pages.dev/img/og-barragem.jpg'; }
  else if (o.t === 'pass') { title = n + ' vai pro Forró do Vaqueiro 🤠'; desc = 'Faz o seu ingresso em 10 segundos e vê quem do seu bairro vai.'; }
  else if (o.t === 'vote') { title = n + ' votou "' + esc(o.a) + '". E você?'; desc = 'Pergunta do dia de Sobradinho. Vota e vê o que a cidade pensa.'; }
  else if (o.t === 'quiz') { title = n + ' fez o teste: que tipo de sobradinhense é você?'; desc = 'Leva 1 minuto. Duvido você sair igual.'; }
  else return null;
  let h = HTML_TXT.replace(/(<meta property="og:title" content=")[^"]*/, '$1' + title).replace(/(<meta property="og:description" content=")[^"]*/, '$1' + desc)
    .replace(/(<meta name="twitter:title" content=")[^"]*/, '$1' + title).replace(/(<meta name="twitter:description" content=")[^"]*/, '$1' + desc).replace(/<title>[^<]*<\/title>/, '<title>' + title + '</title>');
  if (img) h = h.replace(/(<meta property="og:image" content=")[^"]*/, '$1' + img).replace(/(<meta name="twitter:image" content=")[^"]*/, '$1' + img).replace(/(<meta property="og:image:alt" content=")[^"]*/, '$1Vaquejada na Barragem de Sobradinho');
  return h;
}
"""

worker = api + """
const FILES = %s;
function bytes(b64){const s=atob(b64);const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await handleApi(request, env, url); } catch (e) { return new Response(JSON.stringify({ error: 'erro' }), { status: 500, headers: { 'Content-Type': 'application/json' } }); }
    }
    let p = url.pathname;
    if (p === '/index.html') p = '/';
    if ((p === '/q' || p.startsWith('/q/')) && request.method === 'GET') {
      // QR impresso: conta a leitura e manda pro app. O destino muda aqui, sem reimprimir o QR.
      const tag = (p.slice(3).replace(/[^a-z0-9_-]/gi, '').slice(0, 20)) || 'festa';
      try { if (env.DB) await env.DB.prepare('INSERT INTO events (ts, device, kind, ref, src, hood, meta) VALUES (?,?,?,?,?,?,?)').bind(Date.now(), 'qr-' + Math.random().toString(36).slice(2, 10), 'qr_scan', null, tag, null, null).run(); } catch (e) { /* medir nunca quebra */ }
      return new Response(null, { status: 302, headers: { Location: url.origin + '/?r=' + tag, 'Cache-Control': 'no-store' } });
    }
    // apresentação do site: /site, e o QR da festa (/?r=festa) cai direto nela
    if (request.method === 'GET' && (p === '/site' || p === '/site/' || (p === '/' && url.searchParams.get('r') === 'festa'))) {
      const f = FILES['/site/index.html'];
      if (f) return new Response(bytes(f.b), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    if (p.startsWith('/d/') && request.method === 'GET' && env.DB) {
      try {
        const row = await env.DB.prepare('SELECT payload, ref FROM shortl WHERE code = ?').bind(p.slice(3, 15)).first();
        if (row) { const o = JSON.parse(row.payload || '{}'); let h = ogFromObj(o) || new TextDecoder().decode(bytes(FILES['/index.html'].b)); const inj = '<script>window.__SHORT=' + JSON.stringify({ payload: o, ref: row.ref || null }).replace(/</g, '\\u003c') + ';</script>'; h = h.replace('</head>', inj + '</head>'); return new Response(h, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }); }
      } catch (e) { /* cai na página normal */ }
      return Response.redirect(url.origin + '/', 302);
    }
    if (p === '/' && request.method === 'GET') { const og = ogPage(url); if (og) return new Response(og, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' } }); }
    const f = FILES[p === '/' ? '/index.html' : p];
    if (f && (request.method === 'GET' || request.method === 'HEAD')) {
      const h = { 'Content-Type': f.t, 'Cache-Control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate' };
      return new Response(request.method === 'HEAD' ? null : bytes(f.b), { headers: h });
    }
    return env.ASSETS.fetch(request);
  },
};
""" % json.dumps(files)
worker = worker + OG_JS

shutil.rmtree(STAGE, ignore_errors=True)
shutil.copytree(DIST, STAGE)
for rel in embed: os.remove(STAGE + rel)
open(STAGE + '/_worker.js', 'w', encoding='utf-8').write(worker)
print('worker', len(worker) // 1024, 'KB; embutidos:', embed)
if '--stage' in sys.argv: sys.exit(0)

import blake3
man, args = {}, []
for dp, _, fs in os.walk(STAGE):
    for f in fs:
        if f == '_worker.js': continue
        p = os.path.join(dp, f); rel = '/' + os.path.relpath(p, STAGE).replace(os.sep, '/')
        ext = os.path.splitext(f)[1][1:]
        man[rel] = blake3.blake3((base64.b64encode(open(p, 'rb').read()).decode() + ext).encode()).hexdigest()[:32]
cmd = ['curl', '-sS', '-X', 'POST', f'https://api.cloudflare.com/client/v4/accounts/{ACC}/pages/projects/{PROJECT}/deployments',
       '-F', 'manifest=' + json.dumps(man), '-F', 'branch=main', '-F', f'_worker.js=@{STAGE}/_worker.js;type=application/javascript+module']
d = json.loads(subprocess.run(cmd, capture_output=True, text=True).stdout)
print('ok' if d.get('success') else 'ERRO', d.get('errors'), (d.get('result') or {}).get('id'))
