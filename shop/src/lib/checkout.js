// Checkout FeexPay (widget de paiement) : FeexPay affiche lui-meme les pays, les reseaux (Mobile Money, wallets, carte)
// actives sur la boutique. On ne filtre rien (pas de "networks") : tout ce que FeexPay active apparait.
// Le widget a besoin du DOM : disponible sur le web et dans la WebView de l'application.
const SDK_URL = "https://api-v2.feexpay.me/feexpay-javascript-sdk/index.js";
let sdkPromise = null;

export const checkoutAvailable = () => typeof window !== "undefined" && typeof document !== "undefined";

function loadSdk() {
  if (!checkoutAvailable()) return Promise.reject(new Error("no-dom"));
  if (window.FeexPayButton) return Promise.resolve(window.FeexPayButton);
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SDK_URL;
      s.async = true;
      s.onload = () => (window.FeexPayButton ? resolve(window.FeexPayButton) : reject(new Error("sdk")));
      s.onerror = () => {
        sdkPromise = null;
        reject(new Error("sdk"));
      };
      document.head.appendChild(s);
    });
  }
  return sdkPromise;
}

async function post(path, body, fallbackError) {
  try {
    const r = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await r.json();
    return d && typeof d === "object" ? d : { ok: false, error: fallbackError };
  } catch (e) {
    return { ok: false, error: fallbackError };
  }
}

// Cree le depot cote serveur et recupere les parametres du checkout.
export const checkoutInit = (token, amount) =>
  post("/api/checkout-init", { token, amount }, "Paiement indisponible, verifie internet");

// Apres le paiement : le serveur reverifie chez FeexPay (statut + montant) avant de crediter.
export const checkoutConfirm = (depositId, reference) =>
  post("/api/checkout-confirm", { deposit_id: depositId, reference }, "Confirmation impossible");

// Ouvre le checkout FeexPay. onResult(reponse) est appele par FeexPay apres le paiement.
export async function openCheckout(init, onResult) {
  const FeexPayButton = await loadSdk();

  // conteneur + bouton declencheur (cache) : le checkout s'ouvre par un clic programme
  const old = document.getElementById("feexpay-render");
  if (old) old.remove();
  const oldBtn = document.getElementById("feexpay-pay-btn");
  if (oldBtn) oldBtn.remove();
  const target = document.createElement("div");
  target.id = "feexpay-render";
  const btn = document.createElement("button");
  btn.id = "feexpay-pay-btn";
  btn.type = "button";
  btn.style.display = "none";
  document.body.appendChild(target);
  document.body.appendChild(btn);

  FeexPayButton.init("feexpay-render", {
    id: init.shop,
    amount: init.amount,
    token: init.token,
    mode: init.mode,
    custom_button: true,
    id_custom_button: "feexpay-pay-btn",
    custom_id: init.deposit_id,
    description: init.description,
    callback: onResult,
  });
  // laisse au widget le temps d'attacher son action au bouton
  await new Promise((resolve) => setTimeout(resolve, 200));
  btn.click();
}
