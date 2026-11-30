# MeGo-Rider — notes
## But
Un SEUL APK MeGo : connexion Google, puis choix Vendeur / Livreur (RoleSelect).
## Fait
- Separation en 2 APK annulee : `git revert b96aa09` (commit 723899e) + suppression de `.github/workflows/build-apk-vendor.yml` et du dossier `apk/`.
- Arborescence d'origine restauree : `AppShell.js` (racine, monte par `index.js`), `App.js` (livreur), `vendor/App.js` (vendeur), `src/screens/RoleSelect.js`.
- `metro.config.js` racine conserve tel quel (nativewind + global.css), c'est celui du build unique.
- Workflow unique `.github/workflows/build-apk.yml` : build + release `apk-latest`.
## Reste a faire
- Build APK unique OK (run 46497898458, 19h49) : release apk-latest, mego-rider.apk 64,6 Mo.
## Chemins utiles
- `AppShell.js`, `index.js`, `App.js`, `vendor/App.js`, `src/screens/RoleSelect.js`
- `.github/workflows/build-apk.yml`
