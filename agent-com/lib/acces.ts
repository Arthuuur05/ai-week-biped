// Accès au Studio : un mot de passe d'équipe (variable STUDIO_MOT_DE_PASSE, jamais dans le code).
// Le cookie garde une empreinte du mot de passe, jamais le mot de passe lui-même.
export const COOKIE = "studio_acces";

export async function empreinte(motDePasse: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`studio-biped:${motDePasse}`));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
