import { json, feexMode, sbHeaders, sbUrl } from "../_shared.js";

// POST /api/checkout-init { token, amount } : prepare un depot pour le checkout FeexPay (widget de paiement).
// La base cree le depot (elle verifie le jeton du portefeuille et le montant 500 a 500 000 F). On renvoie ce qu'il faut
// pour ouvrir le checkout : le widget FeexPay a besoin de la cle dans la page (c'est leur fonctionnement).
// Pas d'en-tete CORS : seul le site lui-meme peut lire cette reponse.
function reply(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.FEEXPAY_API_KEY || !env.FEEXPAY_SHOP_ID || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return reply({ ok: false, error: "Paiement non configure" }, 500);
    }
    const body = await request.json().catch(() => ({}));
    const token = String(body.token ?? "");
    const amount = Math.round(Number(body.amount));
    if (!token || token.length > 200) return reply({ ok: false, error: "Connecte-toi a ton portefeuille" }, 401);
    if (!(amount >= 500 && amount <= 500000)) return reply({ ok: false, error: "Depot entre 500 et 500 000 F" }, 400);

    const sr = await fetch(sbUrl(env, "/rest/v1/rpc/start_deposit"), {
      method: "POST",
      headers: sbHeaders(env),
      body: JSON.stringify({ p_token: token, p_amount: amount }),
    });
    const sd = await sr.json().catch(() => ({}));
    if (!sd || sd.ok !== true) return reply({ ok: false, error: (sd && sd.error) || "Depot impossible" }, 400);

    const id = String(sd.deposit_id);
    return reply({
      ok: true,
      deposit_id: id,
      amount: Math.round(Number(sd.amount)),
      shop: env.FEEXPAY_SHOP_ID,
      token: env.FEEXPAY_API_KEY,
      mode: feexMode(env) === "sandbox" ? "SANDBOX" : "LIVE",
      // FeexPay renvoie ce texte dans le webhook : il permet de retrouver le depot meme si le client ferme l'appli apres avoir paye.
      // 35 caracteres, sans caractere special (limite FeexPay : 40).
      description: "dep" + id.replace(/-/g, ""),
    });
  } catch (e) {
    return reply({ ok: false, error: e instanceof Error ? e.message : "Erreur serveur" }, 500);
  }
}
