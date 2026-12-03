// Contenu du visuel d'un post : un grand chiffre, un nom ou une équipe, et un mini-classement.
// Tout vient des faits calculés par le code (aucune IA).
import type { Fait } from "./faits";
import { sportFr } from "./modeles";

export type Visuel = {
  surtitre: string; // ex. "STAR DU JOUR"
  titre: string; // le nom ou l'équipe mise en avant
  chiffre: string; // grand chiffre
  unite: string; // ce que mesure le chiffre
  lignes: { rang: string; nom: string; valeur: string }[]; // podium ou détails
  accent: "vert" | "violet" | "jaune" | "rose" | "bleu";
  duel?: { a: { nom: string; valeur: number }; b: { nom: string; valeur: number }; unite: string }; // face-à-face
  podium?: { nom: string; valeur: number }[]; // 2 ou 3 marches
};

// Ajoute les formats duel et podium quand les faits le permettent.
export function enrichir(idee: string, v: Visuel, faits: Fait[]): Visuel {
  const c = (id: string) => (faits.find((f) => f.id === id)?.chiffres as C | undefined) ?? null;
  const num = (x: unknown) => Number(x ?? 0);
  const k = c("classement");
  if ((idee === "classement_equipes" || idee === "remontada") && k)
    return { ...v, duel: { a: { nom: String(k.equipe_en_tete), valeur: num(k.points_en_tete) }, b: { nom: String(k.equipe_suivante), valeur: num(k.points_suivante) }, unite: "pts" } };
  const t = c("top_du_jour");
  if (idee === "star_du_jour" && t?.second)
    return { ...v, duel: { a: { nom: String(t.qui), valeur: num(t.points) }, b: { nom: String(t.second), valeur: num(t.points_second) }, unite: "pts" } };
  const l = c("leader_individuel");
  if (idee === "maillot_jaune" && l?.second)
    return { ...v, podium: [{ nom: String(l.qui), valeur: num(l.points) }, { nom: String(l.second), valeur: num(l.points_second) }, ...(l.troisieme ? [{ nom: String(l.troisieme), valeur: num(l.points_troisieme) }] : [])] };
  const m = c("meilleur_marcheur");
  if (idee === "meilleur_marcheur" && m?.second)
    return { ...v, podium: [{ nom: String(m.qui), valeur: num(m.pas) }, { nom: String(m.second), valeur: num(m.pas_second) }, ...(m.troisieme ? [{ nom: String(m.troisieme), valeur: num(m.pas_troisieme) }] : [])] };
  return v;
}

type C = Record<string, string | number>;
const n = (v: unknown) => Number(v ?? 0).toLocaleString("fr-FR");

export function visuelPour(idee: string, faits: Fait[]): Visuel | null {
  const v = visuelBase(idee, faits);
  return v ? enrichir(idee, v, faits) : null;
}

function visuelBase(idee: string, faits: Fait[]): Visuel | null {
  const c = (id: string) => (faits.find((f) => f.id === id)?.chiffres as C | undefined) ?? null;
  const k =
    {
      classement_equipes: "classement", remontada: "classement", meilleur_marcheur: "meilleur_marcheur", star_du_jour: "top_du_jour",
      maillot_jaune: "leader_individuel", sport_original: "sport_original", point_mi_journee: "activites_du_jour", equipe_du_jour: "equipe_du_jour",
      defi_du_jour: "defi_du_jour", quiz: "quiz", palier_proche: "palier_proche", cause: "compte_a_rebours", astuce_strava: "strava",
      bilan_mi_parcours: "cumul_challenge", relance_douce: "membres_a_zero",
    }[idee] ?? "";
  const x = c(k) ?? (idee === "relance_douce" ? c("equipe_silencieuse") : null);
  if (!x) return null;

  switch (idee) {
    case "classement_equipes":
      return { surtitre: "Classement des équipes", titre: String(x.equipe_en_tete), chiffre: n(x.points_en_tete), unite: "points", accent: "vert",
        lignes: [{ rang: "1", nom: String(x.equipe_en_tete), valeur: `${n(x.points_en_tete)} pts` }, { rang: "2", nom: String(x.equipe_suivante), valeur: `${n(x.points_suivante)} pts` }] };
    case "remontada":
      return { surtitre: "Opération remontada", titre: String(x.equipe_suivante), chiffre: n(x.ecart_points), unite: "points à reprendre", accent: "rose",
        lignes: [{ rang: "1", nom: String(x.equipe_en_tete), valeur: `${n(x.points_en_tete)} pts` }, { rang: "2", nom: String(x.equipe_suivante), valeur: `${n(x.points_suivante)} pts` }] };
    case "meilleur_marcheur":
      return { surtitre: "Meilleur marcheur", titre: String(x.qui), chiffre: n(x.pas), unite: `pas · environ ${n(x.km_environ)} km`, accent: "vert",
        lignes: [
          { rang: "1", nom: String(x.qui), valeur: `${n(x.pas)} pas` },
          ...(x.second ? [{ rang: "2", nom: String(x.second), valeur: `${n(x.pas_second)} pas` }] : []),
          ...(x.troisieme ? [{ rang: "3", nom: String(x.troisieme), valeur: `${n(x.pas_troisieme)} pas` }] : []),
        ] };
    case "star_du_jour":
      return { surtitre: "Star du jour", titre: String(x.qui), chiffre: n(x.points), unite: "points aujourd'hui", accent: "jaune",
        lignes: [
          { rang: "1", nom: String(x.qui), valeur: `${n(x.points)} pts` },
          ...(x.second ? [{ rang: "2", nom: String(x.second), valeur: `${n(x.points_second)} pts` }] : []),
        ] };
    case "maillot_jaune":
      return { surtitre: "Maillot jaune", titre: String(x.qui), chiffre: n(x.points), unite: "points au général", accent: "jaune",
        lignes: [
          { rang: "1", nom: String(x.qui), valeur: `${n(x.points)} pts` },
          ...(x.second ? [{ rang: "2", nom: String(x.second), valeur: `${n(x.points_second)} pts` }] : []),
          ...(x.troisieme ? [{ rang: "3", nom: String(x.troisieme), valeur: `${n(x.points_troisieme)} pts` }] : []),
        ] };
    case "sport_original": {
      const sp = sportFr(x.sports_uniques);
      return { surtitre: "Sport original", titre: (sportFr(x.exemple_sport)[0] ?? "").replace(/^./, (l) => l.toUpperCase()), chiffre: n(x.exemple_duree_min), unite: `minutes · ${x.exemple_qui}`, accent: "rose",
        lignes: sp.slice(0, 3).map((s) => ({ rang: "★", nom: s.charAt(0).toUpperCase() + s.slice(1), valeur: "nouveau" })) };
    }
    case "point_mi_journee":
      return { surtitre: "Point de mi-journée", titre: "Ça bouge !", chiffre: n(x.nb_activites), unite: `activités aujourd'hui · ${n(x.nb_sports)} sports`, accent: "violet",
        lignes: [
          { rang: "↑", nom: "Hier à la même heure", valeur: `${n(x.nb_activites_veille)}` },
          { rang: "⏱", nom: `${x.plus_longue_qui} · ${sportFr(x.plus_longue_activite)[0]}`, valeur: `${n(x.plus_longue_duree_min)} min` },
        ] };
    case "equipe_du_jour":
      return { surtitre: "Équipe du jour", titre: String(x.equipe), chiffre: n(x.points_estimes), unite: `points en ${n(x.activites)} activités`, accent: "vert",
        lignes: x.star ? [{ rang: "★", nom: String(x.star), valeur: `${n(x.star_points)} pts` }] : [] };
    case "defi_du_jour":
      return { surtitre: "Défi du jour", titre: String(x.defi), chiffre: `+${n(x.points)}`, unite: "points à prendre", accent: "violet",
        lignes: [{ rang: "✓", nom: "Déjà relevé par", valeur: `${n(x.declarations_recues)}` }] };
    case "quiz":
      return { surtitre: "Quiz du jour", titre: `${n(x.questions)} questions`, chiffre: `${n(x.repondants_du_jour)}/${n(x.participants)}`, unite: "ont déjà répondu", accent: "violet", lignes: [] };
    case "palier_proche":
      return { surtitre: "Palier en vue", titre: String(x.qui), chiffre: n(x.points_manquants), unite: `points avant ${x.palier}`, accent: "jaune", lignes: [] };
    case "cause":
      return { surtitre: "Compte à rebours", titre: String(x.association), chiffre: n(x.jours_restants), unite: `jour${Number(x.jours_restants) > 1 ? "s" : ""} pour la cause`, accent: "rose",
        lignes: [{ rang: "€", nom: "Don max par participant", valeur: `${n(x.don_max_par_participant_eur)} €` }] };
    case "astuce_strava":
      return { surtitre: "Astuce", titre: "Connectez Strava", chiffre: `${n(x.pourcentage)} %`, unite: "des activités arrivent via Strava", accent: "violet", lignes: [] };
    case "bilan_mi_parcours":
      return { surtitre: "Bilan à mi-parcours", titre: "La moitié du chemin", chiffre: n(x.activites_total), unite: `activités · ${n(x.sports_differents)} sports`, accent: "vert",
        lignes: [
          ...String(x.classement).split(" ; ").slice(0, 3).map((l) => { const m = l.match(/^(\d+)\. (.*) \((\d+) pts\)$/); return m ? { rang: m[1], nom: m[2], valeur: `${n(m[3])} pts` } : { rang: "", nom: l, valeur: "" }; }),
          { rang: "👟", nom: "Pas cumulés", valeur: n(x.pas_total) },
        ] };
    case "relance_douce":
      return { surtitre: "On compte sur vous", titre: String(x.equipe), chiffre: "15", unite: "minutes suffisent pour marquer", accent: "violet", lignes: [] };
    default:
      return null;
  }
}
