// Choix des posts du jour : l'agent note chaque idée réalisable (0 à 100) selon ce que les chiffres
// ont de plus parlant aujourd'hui (duel serré, nouveauté, palier tout proche…), retire des points aux
// idées déjà utilisées récemment, puis garde les 2 meilleures sur des sujets différents.
import type { Fait, FaitsDuJour } from "./faits";
import { IDEES, type Idee } from "./idees";
import { sportFr } from "./modeles";

export type Note = { idee: Idee; score: number; raison: string };

const nb = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
const pts = (v: number) => `${v} point${v > 1 ? "s" : ""}`;

// Intérêt d'une idée pour la journée, avec la raison affichée à côté du post.
export function interet(idee: Idee, f: FaitsDuJour): { score: number; raison: string } {
  const c = (id: string) => f.faits.find((x: Fait) => x.id === id)?.chiffres ?? null;
  const k = c(idee.faits[0]) ?? idee.faits.map(c).find(Boolean) ?? null;
  if (!k) return { score: 0, raison: "" };
  const restants = nb(c("compte_a_rebours")?.jours_restants);
  switch (idee.id) {
    case "bilan_mi_parcours":
      return { score: 100, raison: "Moitié du challenge : le moment du bilan" };
    case "star_du_jour": {
      const e = nb(k.ecart_points);
      return k.second ? { score: Math.max(45, 90 - e * 2), raison: `Duel serré aujourd'hui : ${pts(e)} d'écart en tête` } : { score: 50, raison: "Une personne domine la journée" };
    }
    case "maillot_jaune": {
      const e = nb(k.ecart_points), lead = nb(k.points) || 1;
      return { score: Math.round(80 - Math.min(40, (e / lead) * 100)), raison: `Course au général : ${pts(e)} entre les deux premiers` };
    }
    case "classement_equipes": {
      const e = nb(k.ecart_points), lead = nb(k.points_en_tete) || 1;
      return e / lead < 0.15 ? { score: 85, raison: `Équipes au coude-à-coude : ${pts(e)} d'écart` } : { score: 55, raison: "Point sur le classement des équipes" };
    }
    case "remontada": {
      const e = nb(k.ecart_points), lead = nb(k.points_en_tete) || 1;
      return e / lead >= 0.3 && restants > 0 ? { score: 68, raison: `Grosse avance à rattraper (${pts(e)}), encore ${restants} jour(s)` } : { score: 35, raison: "Relancer l'équipe qui suit" };
    }
    case "sport_original":
      return { score: 78, raison: `Sport jamais vu dans le challenge : ${sportFr(k.sports_uniques ?? k.exemple_sport).join(", ")}` };
    case "palier_proche": {
      const m = nb(k.points_manquants);
      return { score: Math.max(40, 85 - m), raison: `Palier à ${pts(m)} seulement` };
    }
    case "point_mi_journee": {
      const a = nb(k.nb_activites), v = nb(k.nb_activites_veille);
      return a > v ? { score: 72, raison: `Déjà ${a} activités, plus qu'hier (${v})` } : { score: 45, raison: `${a} activités pour l'instant` };
    }
    case "equipe_du_jour":
      return { score: 50, raison: "Équipe la plus active du jour" };
    case "defi_du_jour":
      return nb(k.declarations_recues) === 0 ? { score: 62, raison: `Défi à ${pts(nb(k.points))} que personne n'a encore relevé` } : { score: 45, raison: "Défi en cours" };
    case "relance_douce": {
      const z = nb(c("membres_a_zero")?.membres_a_zero);
      return c("equipe_silencieuse") ? { score: 66, raison: "Une équipe n'a encore rien fait aujourd'hui" } : { score: z ? 52 : 30, raison: z ? `${z} participant(s) encore à 0 point` : "Encourager tout le monde" };
    }
    case "quiz": {
      const r = nb(k.repondants_du_jour), p = nb(k.participants) || 1;
      return { score: r / p < 0.5 ? 48 : 35, raison: `${r} participant(s) sur ${p} ont joué au quiz` };
    }
    case "cause":
      return restants <= 1 ? { score: 75, raison: "Derniers jours pour la cause" } : { score: 35, raison: "Rappel de la cause" };
    case "astuce_strava":
      return { score: nb(k.pourcentage) < 50 ? 40 : 20, raison: `${nb(k.pourcentage)} % des activités viennent de Strava` };
    case "meilleur_marcheur": {
      const e = nb(k.ecart_pas);
      return k.second && e < 3000 ? { score: 74, raison: `Duel de pas : ${e} pas d'écart` } : { score: 50, raison: "Meilleur marcheur depuis le début" };
    }
    default:
      return { score: 40, raison: idee.nom };
  }
}

// Note toutes les idées réalisables et garde les `n` meilleures, sur des sujets différents.
// `historique` : idées déjà proposées pour ce challenge, de la plus ancienne à la plus récente ;
// `veille` : idées proposées le jour précédent (pénalité plus forte pour ne pas se répéter).
export function choisirMeilleures(f: FaitsDuJour, n: number, historique: string[], veille: string[] = []): Note[] {
  const presents = new Set(f.faits.map((x) => x.id));
  const notes = IDEES.filter((i) => i.faits.some((id) => presents.has(id)) && (i.quand ? i.quand(f) : true))
    .map((idee) => {
      const { score, raison } = interet(idee, f);
      const deja = historique.filter((h) => h === idee.id).length;
      return { idee, raison, score: score - deja * 12 - (veille.includes(idee.id) ? 25 : 0) };
    })
    .filter((x) => x.raison)
    .sort((a, b) => b.score - a.score);
  // Qui est mis en avant par une idée (pour ne pas faire 2 posts sur la même personne le même jour).
  const vedette = (i: Idee) => { const k = f.faits.find((x) => x.id === i.faits[0])?.chiffres; return String(k?.qui ?? k?.exemple_qui ?? k?.star ?? ""); };
  const choisies: Note[] = [];
  for (const x of notes)
    if (choisies.length < n && !choisies.some((c) => c.idee.faits[0] === x.idee.faits[0] || (vedette(x.idee) && vedette(x.idee) === vedette(c.idee)))) choisies.push(x);
  return choisies;
}
