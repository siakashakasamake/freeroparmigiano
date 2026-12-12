// Statistiche del sito, anonime e senza cookie.
// POST /api/stat                -> registra una visita o un clic (pubblico)
// GET  /api/stat?giorni=30      -> riepilogo per il pannello (serve la password)
import { getStore } from "@netlify/blobs";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

// data di oggi in ora italiana, es. 2026-12-11
const giorno = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|lighthouse|headless/i;
const vuoto = () => ({ visite: 0, mobile: 0, desktop: 0, waHero: 0, waFisso: 0, waProdotti: 0, tgHero: 0, igHero: 0, tgProdotti: 0, prodotti: {}, fonti: {}, ore: {} });

export default async (req) => {
  const store = getStore({ name: "oroverde-stat", consistency: "strong" });
  const url = new URL(req.url);

  if (req.method === "POST") {
    if (BOT.test(req.headers.get("user-agent") || "")) return json({ ok: true });
    let e;
    try { e = JSON.parse(await req.text()); } catch { return json({ ok: false }, 400); }

    const chiave = "g-" + giorno();
    const d = (await store.get(chiave, { type: "json" })) || vuoto();
    const testo = (v) => String(v || "").slice(0, 80);

    if (e.tipo === "visita") {
      d.visite++;
      d[e.mobile ? "mobile" : "desktop"]++;
      const f = testo(e.fonte) || "Diretto";
      d.fonti[f] = (d.fonti[f] || 0) + 1;
      const ora = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false }).format(new Date());
      d.ore[ora] = (d.ore[ora] || 0) + 1;
    } else if (e.tipo === "wa_hero") d.waHero++;
    else if (e.tipo === "wa_fisso") d.waFisso++;
    else if (e.tipo === "tg_hero") d.tgHero = (d.tgHero || 0) + 1;
    else if (e.tipo === "ig_hero") d.igHero = (d.igHero || 0) + 1;
    else if (e.tipo === "tg_prodotto" && e.prodotto) {
      d.tgProdotti = (d.tgProdotti || 0) + 1;
      const p = testo(e.prodotto);
      d.prodotti[p] = (d.prodotti[p] || 0) + 1;
    }
    else if (e.tipo === "wa_prodotto" && e.prodotto) {
      d.waProdotti++;
      const p = testo(e.prodotto);
      d.prodotti[p] = (d.prodotti[p] || 0) + 1;
    } else return json({ ok: false }, 400);

    await store.setJSON(chiave, d);
    return json({ ok: true });
  }

  if (req.method === "GET") {
    const password = process.env.ADMIN_PASSWORD;
    if (!password || req.headers.get("x-admin-password") !== password) return json({ errore: "Password errata" }, 401);
    const n = Math.min(365, Math.max(1, parseInt(url.searchParams.get("giorni") || "30", 10)));
    const giorni = [];
    for (let i = n - 1; i >= 0; i--) {
      const g = giorno(new Date(Date.now() - i * 86400000));
      const d = (await store.get("g-" + g, { type: "json" })) || vuoto();
      giorni.push({ giorno: g, ...d });
    }
    return json({ giorni });
  }

  return json({ errore: "Metodo non consentito" }, 405);
};

export const config = { path: "/api/stat" };
