// Legge e salva i contenuti del sito (testi, prodotti, sezioni, dati negozio).
// GET  /api/contenuti            -> contenuti pubblici
// POST /api/contenuti?verifica=1 -> controlla la password del pannello
// POST /api/contenuti            -> salva i contenuti (serve la password)
import { getStore } from "@netlify/blobs";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export default async (req) => {
  const store = getStore({ name: "oroverde", consistency: "strong" });
  const url = new URL(req.url);

  if (req.method === "GET") {
    const dati = await store.get("contenuti", { type: "json" });
    return json(dati || null);
  }

  if (req.method === "POST") {
    const password = process.env.ADMIN_PASSWORD;
    if (!password) return json({ errore: "ADMIN_PASSWORD non impostata su Netlify" }, 500);
    if (req.headers.get("x-admin-password") !== password) return json({ errore: "Password errata" }, 401);

    if (url.searchParams.has("verifica")) return json({ ok: true });

    let dati;
    try { dati = await req.json(); } catch { return json({ errore: "Dati non validi" }, 400); }
    if (!dati || typeof dati !== "object" || !dati.generale || !Array.isArray(dati.prodotti)) {
      return json({ errore: "Dati incompleti" }, 400);
    }

    // copia di sicurezza della versione precedente
    const prima = await store.get("contenuti", { type: "json" });
    if (prima) await store.setJSON("contenuti-precedente", prima);

    dati.aggiornato = new Date().toISOString();
    await store.setJSON("contenuti", dati);
    return json({ ok: true, aggiornato: dati.aggiornato });
  }

  return json({ errore: "Metodo non consentito" }, 405);
};

export const config = { path: "/api/contenuti" };
