import { humanReason } from "./_shared.js";

// Message en francais clair pour le client, a partir de ce que le service de paiement ou l'operateur renvoie
// (texte brut en anglais ou code). Sert pour les refus immediats, au moment d'envoyer la demande.
// 1) codes de la page "Codes d'erreur" du prestataire et motifs MTN que humanReason ne couvrait pas ;
// 2) sinon humanReason (_shared.js), qui gere deja les autres libelles (solde insuffisant, plafond, compte inactif...) ;
// 3) sinon le texte tel quel, SAUF s'il cite le nom du prestataire : le client ne le voit jamais.
const RULES = [
  [/NOT_ENOUGH_FUNDS|NOT_ENOUGH_BALANCE/, "Solde insuffisant sur ton compte Mobile Money. Recharge ton compte puis reessaie."],
  [/PAYER_NOT_FOUND/, "Numero Mobile Money introuvable. Verifie le numero saisi."],
  [/COULD_NOT_PERFORM/, "La demande n'a pas ete validee a temps (code PIN non saisi). Relance le depot."],
  [/DUPLICATE/, "Une demande identique est deja en cours. Attends un instant avant de relancer le depot."],
  [/INVALID_AMOUNT/, "Montant refuse : il doit etre compris entre 100 et 2 000 000 F."],
  [
    /NETWORK|MAINTENANCE|UNAVAILABLE|BAD GATEWAY|RATE.?LIMIT|\[(429|502|503)\]/,
    "Le service de paiement est momentanement indisponible. Reessaie dans quelques instants ou choisis un autre operateur.",
  ],
  [
    /API_KEY|UNAUTHORIZED|FORBIDDEN|\[(401|403)\]|IP_NOT|ACCESS_DENIED|SHOP_NOT_FOUND|SHOP IS DISABLED|PAYOUT_NOT_ENABLED/,
    "Le paiement est momentanement indisponible. Reessaie plus tard ou contacte le support MeGo.",
  ],
];

const NEUTRAL = "Le paiement a echoue. Reessaie dans un instant ou contacte le support MeGo.";

export function frenchReason(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  const c = text.toUpperCase();
  for (const [re, msg] of RULES) {
    if (re.test(c)) return msg;
  }
  const out = humanReason(text) || text;
  return /feex ?pay/i.test(out) ? NEUTRAL : out;
}
