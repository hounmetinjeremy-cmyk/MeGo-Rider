import { json, feexMode, feexStatus, humanReason, sbHeaders, sbUrl, safeEqual } from "../_shared.js";

// POST /api/webhook : webhook FeexPay.
// A declarer dans le tableau de bord FeexPay > Webhooks : https://<ton-site>/api/webhook
//   - evenements : transaction.successful (et payout.* si tu veux, ils sont ignores ici)
//   - authentification : Bearer, avec comme secret la valeur de FEEXPAY_WEBHOOK_SECRET
// FeexPay envoie le statut final une seule fois. Avant de valider une commande, un depot de portefeuille ou un
// abonnement IA, on RE-VERIFIE la transaction chez FeexPay (statut + montant).
export async function onRequestPost({ request, env }) {
  const secret = String(env.FEEXPAY_WEBHOOK_SECRET ?? "").trim();
  if (!secret || !env.FEEXPAY_API_KEY) return json({ error: "Secrets FeexPay non configures" }, 500);

  // Authentification : en-tete "Authorization: Bearer <FEEXPAY_WEBHOOK_SECRET>".
  // On nettoie les espaces/retours a la ligne eventuels avant de comparer (comparaison a temps constant).
  const auth = String(request.headers.get("authorization") ?? "").trim();
  if (!auth || !safeEqual(auth, `Bearer ${secret}`)) return json({ error: "Non autorise" }, 401);

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "JSON invalide" }, 400);
  }

  // Jamais traiter un evenement sandbox comme un paiement reel (et inversement).
  const sandboxEvent = String(payload.env ?? "").toLowerCase() === "sandbox";
  if (sandboxEvent !== (feexMode(env) === "sandbox")) return json({ received: true, ignored: "env" });

  // Les retraits (payouts) sont suivis par le service mego-payouts, pas ici.
  if (String(payload.type ?? "").toLowerCase() === "payout") return json({ received: true, ignored: "payout" });

  const status = String(payload.status ?? "").toUpperCase();
  if (status !== "SUCCESSFUL") {
    // Echec / annulation : on ferme le depot pour que l'ecran cesse d'attendre.
    const reasonTxt = humanReason(payload.reason ?? payload.message ?? "");
    if (status === "FAILED" || status === "CANCELLED" || status === "CANCELED" || reasonTxt) {
      const ref = String(payload.reference ?? "");
      if (ref) {
        await fetch(sbUrl(env, "/rest/v1/rpc/fail_deposit_ref"), {
          method: "POST",
          headers: sbHeaders(env),
          body: JSON.stringify({
            p_ref: ref,
            p_error: reasonTxt || String(payload.reason ?? payload.message ?? "Paiement refuse par l'operateur"),
          }),
        }).catch(() => {});
      }
    }
    return json({ received: true, ignored: status || "statut" });
  }

  const reference = String(payload.reference ?? "");
  if (!reference) return json({ error: "Reference manquante" }, 400);

  const real = await feexStatus(env, reference);
  // FeexPay indisponible : 503 => FeexPay retente une fois (une reponse 4xx serait definitive).
  if (real.error && real.error >= 500) return json({ error: "FeexPay indisponible" }, 503);
  if (real.status !== "SUCCESSFUL") return json({ error: "Transaction non reussie chez FeexPay" }, 409);
  const amount = real.amount ?? Number(payload.amount);

  const call = async (fn) => {
    const r = await fetch(sbUrl(env, `/rest/v1/rpc/${fn}`), {
      method: "POST",
      headers: sbHeaders(env),
      body: JSON.stringify({ p_ref: reference, p_amount: amount }),
    });
    return { ok: r.ok, out: await r.json().catch(() => ({})) };
  };
  const notFound = (r, prefix) => r.ok && r.out && r.out.ok === false && String(r.out.error || "").startsWith(prefix);

  // 1) paiement d'une commande ?
  let res = await call("confirm_payment_ref");
  // 2) sinon : depot dans un portefeuille ?
  if (notFound(res, "Aucune commande")) res = await call("confirm_deposit_ref");

  // 2 bis) depot fait par le checkout FeexPay : la reference n'est pas encore rattachee au depot (le client a pu fermer
  // l'appli avant le retour du widget). Le depot est retrouve grace a la description "dep<identifiant>" envoyee au widget.
  // Le montant paye doit etre identique a celui du depot (verifie par confirm_deposit_ref), et une reference ne sert qu'une fois.
  if (notFound(res, "Aucun depot")) {
    const m = /^dep([0-9a-f]{32})$/i.exec(String(payload.description ?? "").trim());
    if (m) {
      const id = m[1].replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
      const ar = await fetch(sbUrl(env, "/rest/v1/rpc/attach_deposit"), {
        method: "POST",
        headers: sbHeaders(env),
        body: JSON.stringify({ p_deposit_id: id, p_ref: reference }),
      });
      const att = await ar.json().catch(() => ({}));
      if (att && att.ok === true) res = await call("confirm_deposit_ref");
    }
  }

  // 3) sinon : abonnement de l'assistant IA ?
  if (notFound(res, "Aucun depot")) res = await call("confirm_ai_subscription");
  return json({ received: true, result: res.out }, res.ok ? 200 : 500);
}
