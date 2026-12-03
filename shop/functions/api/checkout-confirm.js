import { json, CORS_PREFLIGHT, feexStatus, sbHeaders, sbUrl } from "../_shared.js";

// POST /api/checkout-confirm { deposit_id, reference } : appele apres un paiement dans le checkout FeexPay.
// On ne croit JAMAIS le navigateur : la transaction est reverifiee chez FeexPay (statut ET montant) avant de rattacher
// la reference au depot et de crediter le portefeuille. Sans danger si on l'appelle plusieurs fois.
// (la base garantit aussi qu'une reference ne sert qu'une seule fois : deposits.ref est UNIQUE)
export const onRequestOptions = () => CORS_PREFLIGHT();

const UUID = /^[0-9a-f-]{36}$/i;
const REF = /^[0-9a-zA-Z_-]{8,80}$/;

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
    const depositId = String(body.deposit_id ?? "");
    const reference = String(body.reference ?? "").trim();
    if (!UUID.test(depositId)) return json({ ok: false, error: "deposit_id invalide" }, 400);

    const dep = await readOne(env, `/rest/v1/deposits?id=eq.${depositId}&select=status,ref,amount&limit=1`);
    if (!dep) return json({ ok: false, error: "Depot introuvable" }, 404);
    if (dep.status === "CONFIRMED") return json({ ok: true, paid: true });
    if (dep.status !== "PENDING") return json({ ok: true, paid: false, status: dep.status });
    if (!reference || !REF.test(reference)) return json({ ok: true, paid: false });
    if (dep.ref && dep.ref !== reference) return json({ ok: false, paid: false, error: "Reference differente" }, 409);

    // Reverification chez FeexPay : paiement reussi ET montant identique a celui du depot.
    const f = await feexStatus(env, reference);
    if (f.status !== "SUCCESSFUL") return json({ ok: true, paid: false, status: f.status || "" });
    const paid = f.amount == null ? NaN : Number(f.amount);
    if (!Number.isFinite(paid) || paid !== Number(dep.amount)) {
      return json({ ok: false, paid: false, error: "Montant different du depot" }, 409);
    }

    if (!dep.ref) {
      const att = await rpcCall(env, "attach_deposit", { p_deposit_id: depositId, p_ref: reference });
      if (!att || att.ok !== true) return json({ ok: false, paid: false, error: "Reference deja utilisee" }, 409);
    }
    const out = await rpcCall(env, "confirm_deposit_ref", { p_ref: reference, p_amount: paid });
    return json({ ok: true, paid: !!(out && out.ok) });
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : "Erreur serveur" }, 500);
  }
}
