import { feexBase, feexMode } from "./_shared.js";

// Pays et operateurs acceptes pour les DEPOTS Mobile Money (FeexPay) dont la demande arrive sur le telephone :
// le client recoit la demande et valide avec son code. Liste unique cote serveur.
//   ops : nom utilise par l'application -> canal FeexPay (requesttopay/<canal>)
//   len : longueur du numero local (sans indicatif)
// Les operateurs qui passent par une page de redirection ou un code OTP (Orange, Wave, Moov CI, Djamo...)
// ne sont pas ici : ils demandent un autre parcours.
export const COUNTRIES = {
  bj: { dial: "229", len: 10, ops: { mtn_open: "mtn", moov: "moov", sbin: "celtiis_bj" } },
  tg: { dial: "228", len: 8, ops: { moov_tg: "moov_tg", togocel: "togocom_tg" } },
  ci: { dial: "225", len: 10, ops: { mtn_ci: "mtn_ci" } },
  sn: { dial: "221", len: 9, ops: { free_sn: "free_sn" } },
  bf: { dial: "226", len: 8, ops: { moov_bf: "moov_bf" } },
  cg: { dial: "242", len: 9, ops: { mtn_cg: "mtn_cg" } },
};

// Canal FeexPay pour un pays + operateur, ou null s'il n'est pas accepte.
// "momo_test" (numero de test) n'existe qu'en mode sandbox : refuse en production.
export function depositChannel(env, country, operator) {
  const c = COUNTRIES[country];
  if (!c) return null;
  if (operator === "momo_test") return feexMode(env) === "sandbox" ? "mtn" : null;
  return c.ops[operator] || null;
}

// Numero au format FeexPay : indicatif + numero local. null si le numero est invalide.
export function depositPhone(country, raw) {
  const c = COUNTRIES[country];
  if (!c) return null;
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith(c.dial) && d.length > c.len) d = d.slice(c.dial.length);
  if (country === "bj" && d.length === 8) d = "01" + d;
  if (d.length !== c.len) return null;
  if (country === "bj" && !/^01\d{8}$/.test(d)) return null;
  return c.dial + d;
}

// Envoie la demande Mobile Money sur le telephone du client. Retourne la reference FeexPay.
export async function pushDeposit(env, { amount, description, phone, country, operator, callbackInfo }) {
  if (!env.FEEXPAY_API_KEY || !env.FEEXPAY_SHOP_ID) {
    throw new Error("FeexPay non configure (FEEXPAY_API_KEY / FEEXPAY_SHOP_ID)");
  }
  const channel = depositChannel(env, country, operator);
  if (!channel) throw new Error("Operateur non disponible");
  const number = depositPhone(country, phone);
  if (!number) throw new Error("Numero de telephone invalide");

  const body = {
    amount: Math.round(Number(amount)),
    phoneNumber: number,
    shop: env.FEEXPAY_SHOP_ID,
    description: String(description || "MeGo").slice(0, 40),
    first_name: env.FEEXPAY_CUSTOMER_FIRSTNAME || "Client",
    last_name: env.FEEXPAY_CUSTOMER_LASTNAME || "MeGo",
    callback_info: callbackInfo ?? String(description || "MeGo").slice(0, 40),
  };
  if (env.FEEXPAY_CUSTOMER_EMAIL) body.email = env.FEEXPAY_CUSTOMER_EMAIL;

  const res = await fetch(`${feexBase(env)}/api/transactions/public/requesttopay/${channel}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.FEEXPAY_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data = {};
  try {
    if (text.trim()) data = JSON.parse(text);
  } catch (e) {
    /* reponse non JSON */
  }
  if (!res.ok) {
    throw new Error(`FeexPay [${res.status}] ${data?.message ?? data?.error ?? data?.code ?? text.trim().slice(0, 200)}`);
  }
  if (String(data.status || "").toUpperCase() === "FAILED") {
    throw new Error(data.reason || data.message || "Paiement refuse");
  }
  if (!data.reference) throw new Error("Reference FeexPay introuvable");
  return String(data.reference);
}
