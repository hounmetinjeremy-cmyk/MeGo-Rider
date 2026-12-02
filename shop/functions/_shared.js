// Utilitaires communs des fonctions Cloudflare Pages (paiement FeexPay + assistant IA).
// Secrets : Cloudflare Pages > Settings > Variables et secrets
//   FEEXPAY_API_KEY, FEEXPAY_SHOP_ID, FEEXPAY_MODE (sandbox | live), FEEXPAY_WEBHOOK_SECRET,
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

export const CORS_PREFLIGHT = () =>
  new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST,GET,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });

// Pays -> operateurs acceptes (noms utilises par l'application).
// "momo_test" = numero de test, uniquement en mode sandbox.
export const ALLOWED = {
  bj: ["mtn_open", "moov", "sbin", "momo_test"],
  tg: ["moov_tg", "togocel", "momo_test"],
  ci: ["mtn_ci", "momo_test"],
  sn: ["free_sn", "momo_test"],
};

// Nom de l'operateur dans l'application -> canal FeexPay (requesttopay/<canal>)
const CHANNEL = {
  mtn_open: "mtn",
  moov: "moov",
  sbin: "celtiis_bj",
  moov_tg: "moov_tg",
  togocel: "togocom_tg",
  mtn_ci: "mtn_ci",
  free_sn: "free_sn",
};
const DIAL = { bj: "229", tg: "228", ci: "225", sn: "221" };

export const feexMode = (env) => ((env.FEEXPAY_MODE || "sandbox") === "live" ? "live" : "sandbox");
export const feexBase = (env) => (feexMode(env) === "live" ? "https://api-v2.feexpay.me" : "https://sandbox-api.feexpay.me");

export function feexChannel(env, operator) {
  if (operator === "momo_test") return feexMode(env) === "sandbox" ? "mtn" : null;
  return CHANNEL[operator] || null;
}

// Numero au format attendu par FeexPay : indicatif + numero (Benin : 229 + 01 + 8 chiffres).
export function feexPhone(country, raw) {
  const cc = DIAL[country];
  if (!cc) return null;
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith(cc) && d.length > 10) d = d.slice(cc.length);
  if (country === "bj") {
    if (d.length === 8) d = "01" + d;
    if (!/^01\d{8}$/.test(d)) return null;
  } else if (d.length < 8) {
    return null;
  }
  return cc + d;
}

// Demande de paiement Mobile Money envoyee sur le telephone du client. Retourne la reference FeexPay.
export async function mobilePush(env, { amount, description, phone, country, operator, callbackInfo }) {
  if (!env.FEEXPAY_API_KEY || !env.FEEXPAY_SHOP_ID) throw new Error("FeexPay non configure (FEEXPAY_API_KEY / FEEXPAY_SHOP_ID)");
  const channel = feexChannel(env, operator);
  if (!channel) throw new Error("Operateur non disponible");
  const number = feexPhone(country, phone);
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
  } catch {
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

// Statut d'un paiement chez FeexPay (jamais cru sur parole : on interroge toujours FeexPay).
export async function feexStatus(env, reference) {
  const r = await fetch(`${feexBase(env)}/api/transactions/public/single/status/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${env.FEEXPAY_API_KEY}` },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return { status: "UNKNOWN", amount: null, error: r.status };
  const amount = d && d.amount != null && Number.isFinite(Number(d.amount)) ? Number(d.amount) : null;
  const reason = String((d && (d.reason || d.message || d.failure_reason || d.error_message)) || "").trim();
  return { status: String((d && d.status) || "UNKNOWN").toUpperCase(), amount, error: null, reason };
}


// Traduit les codes d'echec FeexPay en message lisible par l'utilisateur.
export function humanReason(code) {
  const c = String(code || "").toUpperCase();
  if (!c) return "";
  if (c.includes("LOW_BALANCE_OR_PAYEE_LIMIT")) {
    return "Ton compte Mobile Money n'a pas assez de solde, ou a atteint sa limite de reception. Recharge-le ou augmente ta limite aupres de ton operateur, puis reessaie.";
  }
  if (c.includes("NOT_ACTIVE") || c.includes("SUSPEND") || c.includes("INACTIVE")) {
    return "Ton compte Mobile Money n'est pas actif pour les paiements en ligne. Active-le aupres de ton operateur (ou leve le blocage), puis reessaie.";
  }
  if (c.includes("LOW_BALANCE") || c.includes("INSUFFICIENT")) {
    return "Solde insuffisant sur ton compte Mobile Money. Recharge ton compte puis reessaie.";
  }
  if (c.includes("LIMIT")) return "Plafond de transaction atteint sur ton compte Mobile Money.";
  if (c.includes("NOT_ALLOWED") || c.includes("FORBIDDEN") || c.includes("BLOCKED")) {
    return "Ton operateur refuse ce paiement. Contacte ton operateur Mobile Money.";
  }
  if (c.includes("CANCEL")) return "Tu as annule la demande sur ton telephone.";
  if (c.includes("EXPIR") || c.includes("TIMEOUT")) return "La demande a expire sans validation. Relance le depot.";
  if (c.includes("PHONE") || c.includes("NUMBER") || c.includes("MSISDN")) {
    return "Numero Mobile Money invalide. Verifie le numero saisi.";
  }
  if (c.includes("OPERATOR") || c.includes("CHANNEL")) return "Operateur Mobile Money non pris en charge.";
  if (c === "FAILED" || c.includes("FAILED") || c.includes("ERROR") || c.includes("UNKNOWN")) {
    return "Le paiement a echoue chez ton operateur. Verifie ton solde et ton numero Mobile Money, puis relance le depot.";
  }
  return "";
}
export const sbHeaders = (env) => ({
  apikey: env.SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
  "Content-Type": "application/json",
});
export const sbUrl = (env, p) => `${String(env.SUPABASE_URL || "").replace(/\/$/, "")}${p}`;

const enc = new TextEncoder();
export async function hmacHex(key, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return [...new Uint8Array(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
