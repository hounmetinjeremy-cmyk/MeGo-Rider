import { json, CORS_PREFLIGHT, feexStatus, humanReason, sbHeaders, sbUrl } from "../_shared.js";

// POST /api/verify { order_id } ou { deposit_id } : filet de securite du webhook.
// Demande a FeexPay si la transaction (commande ou depot) est reussie, et dans ce cas valide la commande / credite le portefeuille.
// Sans danger si on l'appelle plusieurs fois.
export const onRequestOptions = () => CORS_PREFLIGHT();

const UUID = /^[0-9a-f-]{36}$/i;

// Au dela de ce delai sans reponse de l'operateur, on ferme le depot avec un message clair.
// MTN ne renvoie parfois ni SMS ni motif d'echec quand le solde est insuffisant : FeexPay reste PENDING.
const WAIT_MAX_SEC = 90;
const FAILED_STATUS = new Set(["FAILED", "CANCELLED", "CANCELED", "REJECTED", "DECLINED", "EXPIRED", "ERROR"]);
const FAILED_TEXT = {
  FAILED: "Paiement refuse par l'operateur (solde insuffisant ou demande rejetee).",
  CANCELLED: "Demande annulee sur ton telephone.",
  CANCELED: "Demande annulee sur ton telephone.",
  REJECTED: "Demande refusee par l'operateur.",
  DECLINED: "Demande refusee par l'operateur.",
  EXPIRED: "La demande a expire sans validation. Relance le depot.",
  ERROR: "Erreur chez l'operateur pendant le paiement.",
};
async function rpcCall(env, fn, body) {
  const r = await fetch(sbUrl(env, `/rest/v1/rpc/${fn}`), { method: "POST", headers: sbHeaders(env), body: JSON.stringify(body) });
  return await r.json().catch(() => ({}));
}

async function readOne(env, path) {
  const r = await fetch(sbUrl(env, path), { headers: sbHeaders(env) });
  const rows = await r.json().catch(() => []);
  return Array.isArray(rows) ? rows[0] : null;
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.FEEXPAY_API_KEY || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return json({ ok: false, error: "Paiement non configure" }, 500);
    }
    const body = await request.json().catch(() => ({}));

    // --- depot dans un portefeuille ---
    if (body.deposit_id !== undefined) {
      const depositId = String(body.deposit_id ?? "");
      if (!UUID.test(depositId)) return json({ ok: false, error: "deposit_id invalide" }, 400);
      const dep = await readOne(env, `/rest/v1/deposits?id=eq.${depositId}&select=status,ref,amount,created_at&limit=1`);
      if (!dep) return json({ ok: false, error: "Depot introuvable" }, 404);
      if (dep.status === "CONFIRMED") return json({ ok: true, paid: true });
      if (dep.status !== "PENDING" || !dep.ref) return json({ ok: true, paid: false });
      const f = await feexStatus(env, dep.ref);
      if (f.status !== "SUCCESSFUL") {
        // Motif d'echec explicite renvoye par l'operateur (ex. MTN : solde insuffisant) meme si le statut reste PENDING.
        const reasonMsg = humanReason(f.reason);
        if (reasonMsg) {
          await rpcCall(env, "fail_deposit", { p_deposit_id: depositId, p_error: reasonMsg });
          return json({ ok: false, paid: false, status: f.status, error: reasonMsg }, 200);
        }
        // Echec definitif chez FeexPay : on ferme le depot et on remonte le motif a l'ecran.
        if (FAILED_STATUS.has(f.status)) {
          const msg = humanReason(f.reason) || FAILED_TEXT[f.status] || "Paiement refuse par l'operateur";
          await rpcCall(env, "fail_deposit", { p_deposit_id: depositId, p_error: msg });
          return json({ ok: false, paid: false, status: f.status, error: msg }, 200);
        }
        // En attente (PENDING) ou FeexPay injoignable (UNKNOWN) : on attend, mais pas indefiniment.
        const age = (Date.now() - Date.parse(dep.created_at || 0)) / 1000;
        if (Number.isFinite(age) && age > WAIT_MAX_SEC) {
          const msg = f.status === "PENDING"
            ? "Aucune confirmation recue de l'operateur. Verifie que ton solde Mobile Money est suffisant et que ton compte est actif, puis relance le depot."
            : "FeexPay n'a pas confirme la demande dans le delai. Si tu as ete debite, contacte le support avec la reference " + String(dep.ref) + ".";
          await rpcCall(env, "fail_deposit", { p_deposit_id: depositId, p_error: msg });
          return json({ ok: false, paid: false, status: f.status, error: msg }, 200);
        }
        return json({ ok: true, paid: false, status: f.status, error: f.reason || null });
      }
      const out = await rpcCall(env, "confirm_deposit_ref", { p_ref: String(dep.ref), p_amount: f.amount ?? Number(dep.amount) });
      return json({ ok: true, paid: !!(out && out.ok), status: "approved" });
    }

    // --- paiement d'une commande ---
    const orderId = String(body.order_id ?? "");
    if (!UUID.test(orderId)) return json({ ok: false, error: "order_id invalide" }, 400);
    const order = await readOne(env, `/rest/v1/orders?id=eq.${orderId}&select=payment_status,payment_ref,amount&limit=1`);
    if (!order) return json({ ok: false, error: "Commande introuvable" }, 404);
    if (order.payment_status === "PAID") return json({ ok: true, paid: true });
    if (order.payment_status !== "PENDING" || !order.payment_ref || order.payment_ref === "TEST") {
      return json({ ok: true, paid: false });
    }
    const f = await feexStatus(env, order.payment_ref);
    if (f.status !== "SUCCESSFUL") return json({ ok: true, paid: false, status: f.status });
    const out = await rpcCall(env, "confirm_payment_ref", { p_ref: String(order.payment_ref), p_amount: f.amount ?? Number(order.amount) });
    return json({ ok: true, paid: !!(out && out.ok), status: "approved" });
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : "Erreur serveur" }, 500);
  }
}
