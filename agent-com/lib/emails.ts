// Emails personnalisés : un email par participant, avec ses chiffres à lui et le bon ton selon sa situation.
// Rien n'est envoyé automatiquement : biped relit, copie ou ouvre l'email dans sa messagerie.
import type { FaitsDuJour } from "./faits";
import type { StatsEmail } from "./emailHtml";

export type Email = {
  pour: string;
  email?: string;
  equipe: string;
  scenario: "leader" | "podium" | "palier" | "reveil" | "premier_pas" | "recap";
  etiquette: string;
  sujet: string;
  corps: string;
  stats: StatsEmail;
};

const n = (v: number) => v.toLocaleString("fr-FR");
const de = (nom: string) => (/^[aeiouyhéèêàâîôûAEIOUYHÉÈÊÀÂÎÔÛ]/.test(nom) ? `d'${nom}` : `de ${nom}`);
const pl = (v: number, mot: string) => `${n(v)} ${mot}${v > 1 ? "s" : ""}`;

export function emailsDuJour(f: FaitsDuJour): Email[] {
  const inst = f.instantane;
  if (!inst) return [];
  const general = [...inst.membres].sort((a, b) => b.points - a.points);
  const rang = new Map(general.map((m, i) => [m.qui, i + 1]));
  const rangEquipe = new Map(inst.equipes.map((e, i) => [e.equipe, i + 1]));
  const cause = f.faits.find((x) => x.id === "compte_a_rebours")?.chiffres ?? {};
  const restants = Number(cause.jours_restants ?? 0);
  const asso = String(cause.association ?? "");
  const signature = `\n\nÀ très vite sur l'appli,\nL'équipe biped`;

  return inst.membres.map((m): Email => {
    const r = rang.get(m.qui) ?? 0;
    const re = rangEquipe.get(m.equipe) ?? 0;
    const devant = general[r - 2];
    const stats = (emoji: string, etiquette: string): StatsEmail => ({
      emoji, etiquette, points: m.points, points_jour: m.points_jour, pas: m.pas, rang: r, participants: general.length,
      equipe: m.equipe, rang_equipe: re, nb_equipes: inst.equipes.length,
      prochain_palier: m.prochain_palier || undefined, points_prochain: m.prochain_palier ? m.points_prochain : undefined,
      cause: asso || undefined, jours_restants: restants || undefined, jour: f.numeroJour, duree: f.dureeJours,
    });
    const base = { pour: m.qui, email: m.email, equipe: m.equipe };

    if (m.points === 0)
      return { ...base, scenario: "premier_pas", stats: stats("👟", "Premier pas"), etiquette: "Premier pas",
        sujet: `${m.qui}, ton équipe t'attend 👟`,
        corps: `Salut ${m.qui},\n\nLe challenge ${f.challenge} bat son plein et ${m.equipe} compte sur toi !\n\nPas besoin d'être un grand sportif : 15 minutes de marche, une séance de yoga ou un tour à vélo, et tes premiers points sont dans la boîte. Tu peux aussi connecter Strava pour que tes activités remontent toutes seules.${signature}` };

    if (r === 1)
      return { ...base, scenario: "leader", stats: stats("👑", "Maillot jaune"), etiquette: "Maillot jaune",
        sujet: `${m.qui}, tu es n°1 du challenge 👑`,
        corps: `Bravo ${m.qui} !\n\nAvec ${n(m.points)} points, tu es en tête du classement individuel${general[1] ? `, devant ${general[1].qui} (${n(general[1].points)} pts)` : ""}.\n\nTout le monde va vouloir te rattraper : ${general[1] ? `seulement ${pl(m.points - general[1].points, "point")} d'avance, ` : ""}garde le rythme !${signature}` };

    if (m.prochain_palier && m.points_prochain <= 50)
      return { ...base, scenario: "palier", stats: stats("🚀", "Palier en vue"), etiquette: "Palier en vue",
        sujet: `Plus que ${pl(m.points_prochain, "point")} avant ${m.prochain_palier} 🚀`,
        corps: `Salut ${m.qui},\n\nTu as ${n(m.points)} points et le palier ${m.prochain_palier} est à portée de main : il ne te manque que ${pl(m.points_prochain, "point")} ! Une marche ou une séance aujourd'hui et c'est débloqué.\n\nTu es ${r}e au classement individuel.${signature}` };

    if (m.points_jour === 0)
      return { ...base, scenario: "reveil", stats: stats("⏰", "Relance douce"), etiquette: "Relance douce",
        sujet: `${m.qui}, on t'a gardé une place 😉`,
        corps: `Salut ${m.qui},\n\nTu as déjà ${n(m.points)} points, bravo ! Aujourd'hui on ne t'a pas encore vu bouger, et ${m.equipe} a besoin de toi.\n\nUne marche à la pause déjeuner, quelques escaliers, un quiz dans l'appli : tout compte.${devant ? ` Et ${devant.qui} n'est qu'à ${pl(devant.points - m.points, "point")} devant toi au classement…` : ""}${signature}` };

    if (r <= 3)
      return { ...base, scenario: "podium", stats: stats(r === 2 ? "🥈" : "🥉", "Sur le podium"), etiquette: "Sur le podium",
        sujet: `${m.qui}, tu es ${r}e du challenge ${r === 2 ? "🥈" : "🥉"}`,
        corps: `Bien joué ${m.qui} !\n\nTu es ${r}e au classement individuel avec ${n(m.points)} points${devant ? `, à ${pl(devant.points - m.points, "point")} ${de(devant.qui)}` : ""}. Aujourd'hui tu as déjà marqué ${pl(m.points_jour, "point")}.\n\nLa première place n'est pas loin : à toi de jouer !${signature}` };

    return { ...base, scenario: "recap", stats: stats("💪", "Récap perso"), etiquette: "Récap perso",
      sujet: `Ton point challenge : ${n(m.points)} points 💪`,
      corps: `Salut ${m.qui},\n\nPetit point sur ton challenge : ${n(m.points)} points, dont ${pl(m.points_jour, "point")} aujourd'hui, et ${n(m.pas)} pas au compteur. Tu es ${r}e au classement individuel${devant ? `, à ${pl(devant.points - m.points, "point")} ${de(devant.qui)}` : ""}.\n\nContinue comme ça !${signature}` };
  });
}
