// Pays et operateurs Mobile Money (FeexPay) proposes pour deposer de l'argent.
// Doit rester identique a la liste du serveur : shop/functions/_channels.js
//   ops : [libelle affiche, nom de l'operateur envoye au serveur]
//   len : longueur du numero local (sans indicatif) ; ph : exemple de numero
export const COUNTRIES = [
  { id: "bj", flag: "🇧🇯", name: "Benin", dial: "229", len: 10, ph: "01XXXXXXXX", ops: [["MTN", "mtn_open"], ["MOOV", "moov"], ["CELTIIS", "sbin"]] },
  { id: "ci", flag: "🇨🇮", name: "Cote d'Ivoire", dial: "225", len: 10, ph: "0512345678", ops: [["MTN", "mtn_ci"]] },
  { id: "tg", flag: "🇹🇬", name: "Togo", dial: "228", len: 8, ph: "90123456", ops: [["MOOV", "moov_tg"], ["Togocom", "togocel"]] },
  { id: "sn", flag: "🇸🇳", name: "Senegal", dial: "221", len: 9, ph: "761234567", ops: [["Free", "free_sn"]] },
  { id: "bf", flag: "🇧🇫", name: "Burkina Faso", dial: "226", len: 8, ph: "60123456", ops: [["Moov", "moov_bf"]] },
  { id: "cg", flag: "🇨🇬", name: "Congo Brazzaville", dial: "242", len: 9, ph: "061234567", ops: [["MTN", "mtn_cg"]] },
];
