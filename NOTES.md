# MeGo-Rider — notes
## But
Un SEUL APK MeGo (Vendeur + Livreur, choix du role) + paiements FeexPay en mode LIVE.
## Fait
- APK unique restaure (revert b96aa09), dossier `apk/` et workflow vendeur supprimes.
- FeexPay LIVE configure sur Cloudflare Pages projet `mego-shop` (prod + preview) :
  FEEXPAY_API_KEY (secret_text), FEEXPAY_SHOP_ID=qxCcZnXj8NZx3Gr, FEEXPAY_MODE=live.
- Redeploiement force (deployment cca2e860) : /api/health renvoie mode=live.
## Fait (suite)
- Attente bornee : /api/verify ferme le depot (fail_deposit) apres 180 s sans confirmation, message clair ; WalletPanel arrete le polling a 3 min et affiche la consigne. Commit f3dc06c.
## Reste a faire
- Secrets manquants signales par /api/health : SUPABASE_SERVICE_ROLE_KEY, FEEXPAY_WEBHOOK_SECRET, OPENROUTER_API_KEY.
- Build APK GitHub Actions en echec sur "Install dependencies" (npm E404) — a corriger.
## Chemins utiles
- Cloudflare Pages `mego-shop` (site + fonctions /api), `mego-vendor`, `mego-rider`
- `shop/functions/_shared.js`, `shop/functions/api/health.js`
