// Registre partage (globalThis) entre la racine et le dossier vendor :
// espace actif (rider | vendor) + fonction pour basculer sans quitter l'application.
const G = typeof globalThis !== "undefined" ? globalThis : {};
if (!G.__MEGO_SPACE__) G.__MEGO_SPACE__ = { role: null, setRole: null };
const S = G.__MEGO_SPACE__;

export function registerSpace(role, setRole) {
  S.role = role;
  S.setRole = setRole;
}

export function switchSpace(next) {
  if (S.setRole) S.setRole(next);
}
