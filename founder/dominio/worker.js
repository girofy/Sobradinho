// Worker "sobradinho-dominio": serve sobradinho.online, jogo.sobradinho.online e www.
// - /app/*, /assets/*, /img/*, /favicon.png, /manifest.webmanifest -> projeto Pages "sobradinho-app" (nesta conta)
// - jogo.* -> sobradinho-jogo.pages.dev
// - o resto -> origem antiga (sobradinho.girofy.site: hub, /sobre, /criar, /api)
// Todos os textos trocam os endereços antigos pelo domínio novo.
const NOVO = "sobradinho.online";
const JOGO = "jogo.sobradinho.online";
const APP = "sobradinho-app.pages.dev";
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
  async fetch(req) {
    const u = new URL(req.url);
    if (u.hostname === "www." + NOVO) { u.hostname = NOVO; return Response.redirect(u.toString(), 301); }
    let origem, caminho = u.pathname;
    if (u.hostname === JOGO) origem = "sobradinho-jogo.pages.dev";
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
