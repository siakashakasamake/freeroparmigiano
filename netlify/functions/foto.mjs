// Carica e mostra le foto del sito.
// POST /api/foto      -> carica una foto (serve la password), risponde con l'indirizzo
// GET  /api/foto/:id  -> restituisce la foto
import { getStore } from "@netlify/blobs";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const TIPI = ["image/jpeg", "image/png", "image/webp"];

export default async (req, context) => {
  const store = getStore({ name: "oroverde-foto", consistency: "strong" });

  if (req.method === "GET") {
    const id = context.params && context.params.id;
    if (!id) return json({ errore: "Foto non indicata" }, 400);
    const r = await store.getWithMetadata(id, { type: "arrayBuffer" });
    if (!r) return new Response("Foto non trovata", { status: 404 });
    return new Response(r.data, {
      headers: {
        "content-type": (r.metadata && r.metadata.tipo) || "image/jpeg",
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  }

  if (req.method === "POST") {
    const password = process.env.ADMIN_PASSWORD;
    if (!password || req.headers.get("x-admin-password") !== password) return json({ errore: "Password errata" }, 401);

    let body;
    try { body = await req.json(); } catch { return json({ errore: "Dati non validi" }, 400); }
    const tipo = TIPI.includes(body.tipo) ? body.tipo : "image/jpeg";
    const base64 = String(body.dati || "").replace(/^data:[^,]+,/, "");
    if (!base64) return json({ errore: "Foto mancante" }, 400);

    const bytes = Buffer.from(base64, "base64");
    if (bytes.length > 4 * 1024 * 1024) return json({ errore: "Foto troppo grande (max 4 MB)" }, 413);

    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
    await store.set(id, buffer, { metadata: { tipo } });
    return json({ ok: true, url: "/api/foto/" + id });
  }

  return json({ errore: "Metodo non consentito" }, 405);
};

export const config = { path: ["/api/foto", "/api/foto/:id"] };
