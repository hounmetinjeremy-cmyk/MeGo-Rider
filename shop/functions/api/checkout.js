import { json, CORS_PREFLIGHT, ALLOWED, mobilePush, sbHeaders, sbUrl } from "../_shared.js";

// POST /api/checkout : paiement Mobile Money d'une commande (FeexPay).
// Le MONTANT est lu dans la base (jamais envoye par le navigateur).
export const onRequestOptions = () => CORS_PREFLIGHT();

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const orderId = String(body.order_id ?? "");
    const country = String(body.country ?? "").toLowerCase();
    const operator = String(body.operator ?? "");
    const phone = String(body.phone ?? "").replace(/\D/g, "");

    if (!/^[0-9a-f-]{36}$/i.test(orderId)) return json({ error: "order_id invalide" }, 400);
    if (!ALLOWED[country] || !ALLOWED[country].includes(operator)) return json({ error: "Pays ou operateur invalide" }, 400);
    if (phone.length < 8 || phone.length > 13) return json({ error: "Numero de telephone invalide" }, 400);

    const or = await fetch(sbUrl(env, `/rest/v1/orders?id=eq.${orderId}&select=id,amount,order_code,payment_status&limit=1`), { headers: sbHeaders(env) });
    const rows = await or.json();
    const order = Array.isArray(rows) ? rows[0] : null;
    if (!order) return json({ error: "Commande introuvable" }, 404);
    if (order.payment_status !== "PENDING") return json({ error: "Commande deja payee ou fermee" }, 409);
    const amount = Math.round(Number(order.amount));
    if (!(amount > 0)) return json({ error: "Montant invalide" }, 400);

    // 1) demande envoyee sur le telephone du client (FeexPay)
    let txRef;
    try {
      txRef = await mobilePush(env, {
        amount,
        description: `MeGo ${order.order_code ?? ""}`.trim(),
        phone,
        country,
        operator,
        callbackInfo: { kind: "order", order_id: order.id },
      });
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : "Paiement indisponible" }, 502);
    }

    // 2) on memorise la reference sur la commande (la confirmation arrive par le webhook)
    const ar = await fetch(sbUrl(env, "/rest/v1/rpc/attach_payment"), {
      method: "POST",
      headers: sbHeaders(env),
      body: JSON.stringify({ p_order_id: order.id, p_ref: String(txRef) }),
    });
    const att = await ar.json().catch(() => ({}));
    if (!att?.ok) return json({ error: att?.error ?? "Paiement non enregistre" }, 500);

    return json({ ok: true, transactionId: txRef, message: "Demande envoyee sur ton telephone. Valide avec ton code." });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Erreur serveur" }, 500);
  }
}
