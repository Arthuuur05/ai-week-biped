// Catalogue d'idées de posts. Chaque idée dit de quels faits elle a besoin ; le code choisit
// les idées du jour (variées, pas déjà utilisées récemment), l'IA ne fait que rédiger.
import type { Fait, FaitsDuJour } from "./faits";

export type Idee = {
  id: string;
  nom: string;
  emoji: string;
  consigne: string; // angle donné à la rédaction
  faits: string[]; // ids de faits nécessaires (au moins un doit être présent)
  quand?: (f: FaitsDuJour) => boolean; // condition supplémentaire (ex. mi-parcours)
};

export const IDEES: Idee[] = [
  {
    id: "classement_equipes",
    emoji: "🏆",
    nom: "Classement des équipes",
    consigne: "Annonce le classement des équipes du jour, avec l'écart de points. Ton de commentateur sportif, encourage l'équipe qui suit.",
    faits: ["classement"],
  },
  {
    id: "remontada",
    emoji: "🔥",
    nom: "Appel à la remontada",
    consigne: "Écris un post qui motive l'équipe en retard à recoller au classement, sans jamais la moquer. Donne l'écart exact à combler.",
    faits: ["classement"],
  },
  {
    id: "meilleur_marcheur",
    emoji: "👟",
    nom: "Meilleur marcheur",
    consigne: "Mets en avant le meilleur marcheur depuis le début (pas et km), puis invite tout le monde à marcher aujourd'hui.",
    faits: ["meilleur_marcheur"],
  },
  {
    id: "star_du_jour",
    emoji: "⚡",
    nom: "Star du jour",
    consigne: "Mets en avant la personne qui a marqué le plus de points aujourd'hui et la personne juste derrière, avec l'écart. Crée du suspense pour l'après-midi.",
    faits: ["top_du_jour"],
  },
  {
    id: "maillot_jaune",
    emoji: "👑",
    nom: "Course au maillot jaune",
    consigne: "Présente le podium individuel au général (points cumulés) et l'écart entre le premier et le deuxième. Ton de commentateur.",
    faits: ["leader_individuel"],
  },
  {
    id: "sport_original",
    emoji: "🤸",
    nom: "Sport le plus original",
    consigne: "Célèbre le ou les sports jamais vus avant dans le challenge. Traduis les noms de sport en français. Ton curieux et fun.",
    faits: ["sport_original"],
  },
  {
    id: "point_mi_journee",
    emoji: "⏱️",
    nom: "Point de mi-journée",
    consigne: "Point d'étape en pleine journée (pas un bilan du soir) : activités déjà enregistrées aujourd'hui, comparaison avec la veille, activité la plus longue. Relance la compétition pour l'après-midi.",
    faits: ["activites_du_jour"],
  },
  {
    id: "equipe_du_jour",
    emoji: "⭐",
    nom: "Équipe du jour",
    consigne: "Félicite l'équipe la plus active de la journée avec ses chiffres.",
    faits: ["equipe_du_jour"],
  },
  {
    id: "defi_du_jour",
    emoji: "🎯",
    nom: "Défi du jour",
    consigne: "Rappelle le défi en cours, les points qu'il rapporte et jusqu'à quand. Donne envie de le relever.",
    faits: ["defi_du_jour"],
  },
  {
    id: "quiz",
    emoji: "🧠",
    nom: "Quiz du jour",
    consigne: "Parle du quiz : combien de participants ont répondu, comparé à la veille, et invite les autres à jouer.",
    faits: ["quiz"],
  },
  {
    id: "relance_douce",
    emoji: "💪",
    nom: "Relance bienveillante",
    consigne: "Encourage les équipes sans activité aujourd'hui ou avec des membres encore à 0 point. Bienveillant, jamais culpabilisant, ne nomme aucune personne.",
    faits: ["equipe_silencieuse", "membres_a_zero"],
  },
  {
    id: "palier_proche",
    emoji: "🚀",
    nom: "Palier tout proche",
    consigne: "Annonce qu'un participant est à quelques points du palier suivant, pour créer du suspense.",
    faits: ["palier_proche"],
  },
  {
    id: "cause",
    emoji: "❤️",
    nom: "Compte à rebours et cause",
    consigne: "Rappelle combien de jours il reste et pour quelle association on bouge. Ton engagé.",
    faits: ["compte_a_rebours"],
  },
  {
    id: "astuce_strava",
    emoji: "📲",
    nom: "Astuce Strava",
    consigne: "Donne la part des activités synchronisées par Strava et explique en une phrase que connecter Strava évite d'oublier des activités.",
    faits: ["strava"],
  },
  {
    id: "bilan_mi_parcours",
    emoji: "🏁",
    nom: "Bilan à mi-parcours",
    consigne:
      "Fais le bilan à mi-parcours, moment fort du challenge : classement complet et écarts, chiffres cumulés depuis le début (activités, sports différents, minutes, km marchés, participants actifs), défis, puis ce qu'il reste à jouer et pour quelle cause. Structure en 3 courts paragraphes. Termine par un appel à tout donner sur la seconde moitié.",
    faits: ["cumul_challenge", "classement", "compte_a_rebours"],
    quand: (f) => f.numeroJour === Math.ceil(f.dureeJours / 2),
  },
];

export function faitsPour(idee: Idee, faits: Fait[]): Fait[] {
  return faits.filter((f) => idee.faits.includes(f.id) || f.id === "compte_a_rebours");
}

// Choisit `nb` idées pour le jour : réalisables avec les faits, priorité au bilan de mi-parcours,
// puis aux idées les moins utilisées récemment pour ce challenge.
// `forcer` : ids d'idées à inclure quoi qu'il arrive (ex. bilan à mi-parcours demandé un autre jour).
export function choisirIdees(f: FaitsDuJour, nb: number, dejaUtilisees: string[], forcer: string[] = []): Idee[] {
  const presents = new Set(f.faits.map((x) => x.id));
  const possibles = IDEES.filter(
    (i) => i.faits.some((id) => presents.has(id)) && (forcer.includes(i.id) || (i.quand ? i.quand(f) : true)),
  );
  const usage = (id: string) => dejaUtilisees.filter((u) => u === id).length;
  const derniere = (id: string) => dejaUtilisees.lastIndexOf(id); // -1 = jamais
  const tries = [...possibles].sort((a, b) => {
    const pa = forcer.includes(a.id) || a.quand ? 1 : 0;
    const pb = forcer.includes(b.id) || b.quand ? 1 : 0;
    if (pa !== pb) return pb - pa;
    return usage(a.id) - usage(b.id) || derniere(a.id) - derniere(b.id);
  });
  // Variété dans la journée : deux posts du même jour ne reposent pas sur le même fait principal.
  const choisies: Idee[] = [];
  for (const i of tries) if (!choisies.some((c) => c.faits[0] === i.faits[0])) choisies.push(i);
  for (const i of tries) if (!choisies.includes(i)) choisies.push(i); // s'il manque des idées
  return choisies.slice(0, nb);
}
