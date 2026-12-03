// Rédaction gratuite, sans IA : chaque idée a plusieurs modèles de textes remplis avec les faits
// calculés par le code (prénoms compris). On tire un modèle différent des posts récents pour varier.
import type { Fait, FaitsDuJour } from "./faits";
import type { Idee } from "./idees";

type C = Record<string, string | number>;
type Texte = { titre: string; texte: string };
type Modele = (c: (id: string) => C | null, f: FaitsDuJour) => Texte | null;

const SPORTS: Record<string, string> = {
  Swim: "natation", Ride: "vélo", Run: "course à pied", Walk: "marche", Hike: "randonnée",
  WeightTraining: "musculation", Yoga: "yoga", JiuJitsu: "jiu-jitsu", MuayThai: "boxe thaï",
  BasketballClub: "basket", Basketball: "basket", Hyrox: "Hyrox", Workout: "renforcement",
  VirtualRide: "vélo d'intérieur", Rowing: "aviron", Tennis: "tennis", Football: "foot", Soccer: "foot",
  Padel: "padel", Badminton: "badminton", Climbing: "escalade", RockClimbing: "escalade",
  Crossfit: "CrossFit", Pilates: "pilates", Elliptical: "elliptique", Ski: "ski", Squash: "squash",
  Boxing: "boxe", Dance: "danse", Golf: "golf", Handball: "handball", Volleyball: "volley",
};
export const sportFr = (s: unknown) => String(s ?? "").split(",").map((x) => SPORTS[x.trim()] ?? x.trim()).filter(Boolean);
const liste = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs[xs.length - 1]}`);
const n = (v: unknown) => Number(v ?? 0).toLocaleString("fr-FR");
const pl = (v: unknown, mot: string, motPluriel = mot + "s") => `${n(v)} ${Number(v) > 1 ? motPluriel : mot}`;
const s = (v: unknown) => (Number(v) > 1 ? "s" : "");

// Petites touches humaines : le moment de la semaine et du challenge, dites comme le dirait
// un collègue qui anime le challenge, pas comme un robot qui récite un classement.
const tirer = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const jourSemaine = (f: FaitsDuJour) => JOURS[new Date(`${f.jour}T12:00:00`).getDay()];
function moment(f: FaitsDuJour): string {
  const restants = f.dureeJours - f.numeroJour;
  const js = jourSemaine(f);
  if (f.numeroJour <= 1) return tirer(["Premier jour, et ça démarre déjà fort.", `Ce ${js}, le challenge est lancé.`, "Jour 1 : tout le monde part de zéro, et pourtant…"]);
  if (restants <= 0) return tirer(["Dernier jour. On y est.", "C'est le grand final aujourd'hui.", `Ce ${js}, c'est la der.`]);
  if (restants === 1) return tirer(["Avant-dernier jour : la ligne d'arrivée est en vue.", "Plus que demain après aujourd'hui. Ça se resserre."]);
  if (f.numeroJour === Math.ceil(f.dureeJours / 2)) return tirer(["On passe la moitié du challenge aujourd'hui.", "Mi-parcours ! Le moment de regarder où on en est."]);
  return tirer([
    js === "lundi" ? "Reprise du lundi, et le challenge n'a pas attendu le café." : js === "vendredi" ? "Vendredi, la semaine se termine mais pas le challenge." : js === "mercredi" ? "Milieu de semaine, milieu de l'effort." : `Jour ${f.numeroJour} sur ${f.dureeJours}.`,
    `Jour ${f.numeroJour}, et on ne lâche rien.`,
    `On est ${js}, jour ${f.numeroJour} du challenge.`,
  ]);
}

const MODELES: Record<string, Modele[]> = {
  classement_equipes: [
    (c, f) => { const k = c("classement"); if (!k) return null; return { titre: `${k.equipe_en_tete} devant, pour l'instant`,
      texte: `${moment(f)} Petit coup d'œil au classement : ${k.equipe_en_tete} est devant avec ${n(k.points_en_tete)} points, ${k.equipe_suivante} suit avec ${n(k.points_suivante)}.\n\n${n(k.ecart_points)} points d'écart, ça paraît beaucoup sur le papier. Mais on a déjà vu des après-midi tout changer. 👀` }; },
    (c) => { const k = c("classement"); if (!k) return null; return { titre: "Le score à la pause déj",
      texte: `🥇 ${k.equipe_en_tete} : ${n(k.points_en_tete)} pts\n🥈 ${k.equipe_suivante} : ${n(k.points_suivante)} pts\n\nVoilà pour les chiffres. Pour le reste, ça se joue sur une marche après le déjeuner, une séance ce soir, ou juste en prenant l'escalier. À vous de voir.` }; },
    (c) => { const k = c("classement"); if (!k) return null; const serre = Number(k.ecart_points) < Number(k.points_en_tete) * 0.15; return { titre: serre ? "Ça se joue à rien" : `${k.equipe_suivante}, à vous l'après-midi`,
      texte: serre
        ? `Honnêtement, on ne s'attendait pas à un match aussi serré. ${k.equipe_en_tete} et ${k.equipe_suivante} ne sont séparées que par ${pl(k.ecart_points, "point")}.\n\nLa prochaine activité enregistrée peut tout faire basculer. La vôtre, par exemple ? 🔥`
        : `${k.equipe_en_tete} a pris de l'avance, c'est vrai. Mais ${k.equipe_suivante} a encore toutes ses cartes : ${n(k.ecart_points)} points, c'est quelques séances bien placées.\n\nOn a hâte de voir la réponse.` }; },
  ],
  remontada: [
    (c) => { const k = c("classement"); if (!k) return null; return { titre: `${k.equipe_suivante}, on croit en vous`,
      texte: `Message perso pour ${k.equipe_suivante} : ${n(k.ecart_points)} points à reprendre, on sait. Mais les plus belles histoires de challenge commencent souvent comme ça.\n\nUne marche à midi, le défi du jour, le quiz en 30 secondes : chaque point rapproche. On compte les vôtres ce soir 💪` }; },
    (c, f) => { const k = c("classement"); if (!k) return null; const r = f.dureeJours - f.numeroJour; return { titre: "Le plan pour revenir",
      texte: `${k.equipe_suivante}, voici ce qu'on ferait à votre place :\n\n1. Une marche de 15 minutes à la pause\n2. Le défi du jour, pour les points bonus\n3. Le quiz, parce que c'est gratuit\n\n${r > 0 ? `Il reste ${pl(r, "jour")}.` : "C'est le dernier jour."} ${n(k.ecart_points)} points, à plusieurs, ça se divise vite.` }; },
  ],
  meilleur_marcheur: [
    (c) => { const k = c("meilleur_marcheur"); if (!k) return null; return { titre: `${k.qui} ne s'arrête plus de marcher`,
      texte: `On ne sait pas où ${k.qui} trouve le temps, mais le compteur affiche ${n(k.pas)} pas depuis le début. Environ ${n(k.km_environ)} km, rien que ça. 👟${k.second ? `\n\n${k.second} n'est pas loin derrière (${n(k.pas_second)} pas). Quelqu'un pour leur tenir compagnie à la pause ?` : ""}` }; },
    (c) => { const k = c("meilleur_marcheur"); if (!k || !k.second) return null; return { titre: `${k.qui} et ${k.second}, le duel des pas`,
      texte: `${k.qui} : ${n(k.pas)} pas.\n${k.second} : ${n(k.pas_second)} pas.\n\n${n(k.ecart_pas)} pas d'écart, c'est à peu près un aller-retour à la boulangerie. ${k.second}, on dit ça, on ne dit rien 😉` }; },
    (c) => { const k = c("meilleur_marcheur"); if (!k) return null; return { titre: `${n(k.km_environ)} km, et ça continue`,
      texte: `Petit calcul du jour : avec ${n(k.pas)} pas, ${k.qui} a parcouru environ ${n(k.km_environ)} km depuis le lancement. Pour ${k.equipe}, c'est une sacrée locomotive.\n\nEt vous, vous en êtes où sur votre podomètre ?` }; },
  ],
  star_du_jour: [
    (c) => { const k = c("top_du_jour"); if (!k) return null; return { titre: `Bravo ${k.qui}`,
      texte: `Si on devait remettre une médaille ce midi, elle irait à ${k.qui} : ${n(k.points)} points depuis ce matin, en ${pl(k.activites, "activité")}. ${k.equipe} peut dire merci.${k.second ? `\n\nMais attention, ${k.second} est à ${pl(k.ecart_points, "point")}. La journée n'est pas finie ⚡` : ""}` }; },
    (c) => { const k = c("top_du_jour"); if (!k || !k.second) return null; return { titre: `${k.qui} ou ${k.second} ?`,
      texte: `Le match du jour se joue entre ${k.qui} (${n(k.points)} pts) et ${k.second} (${n(k.points_second)} pts).\n\n${pl(k.ecart_points, "point")} d'écart. Une séance ce soir et tout peut changer. On prend les paris dans les commentaires ? 👇` }; },
    (c) => { const k = c("top_du_jour"); if (!k) return null; return { titre: `La journée de ${k.qui}`,
      texte: `Il y a des jours avec, et des jours avec. Aujourd'hui, ${k.qui} est clairement dans un jour avec : ${n(k.points)} points, personne n'a fait mieux.\n\nQui vient lui disputer la place cet après-midi ?` }; },
  ],
  maillot_jaune: [
    (c) => { const k = c("leader_individuel"); if (!k) return null; return { titre: `${k.qui} garde le maillot jaune`,
      texte: `Au classement général, ${k.qui} (${k.equipe}) est toujours devant avec ${n(k.points)} points.${k.second ? ` Derrière, ${k.second} reste au contact avec ${n(k.points_second)} points.` : ""}\n\nUn maillot jaune, ça se défend tous les jours. Qui tente sa chance ? 🚴` }; },
    (c) => { const k = c("leader_individuel"); if (!k || !k.second) return null; return { titre: "Le podium bouge encore",
      texte: `🥇 ${k.qui}, ${n(k.points)} pts\n🥈 ${k.second}, ${n(k.points_second)} pts${k.troisieme ? `\n🥉 ${k.troisieme}, ${n(k.points_troisieme)} pts` : ""}\n\nHier ce n'était pas tout à fait le même, demain non plus sans doute. C'est ça qui est bien.` }; },
  ],
  sport_original: [
    (c) => { const k = c("sport_original"); if (!k) return null; const sp = sportFr(k.sports_uniques); return { titre: "Celle-là, on ne l'avait pas vue venir",
      texte: `Nouveau sport dans le challenge : ${liste(sp)}. Et c'est ${k.exemple_qui} qui ouvre le bal avec ${n(k.exemple_duree_min)} minutes de ${sportFr(k.exemple_sport)[0]}. 🤸\n\nComme quoi, il n'y a pas que la course à pied dans la vie. Vous avez un sport un peu à part, vous aussi ?` }; },
    (c) => { const k = c("sport_original"); if (!k) return null; return { titre: `${k.exemple_qui} innove`,
      texte: `On adore ce genre de surprise : ${k.exemple_qui} (${k.exemple_equipe}) a enregistré ${n(k.exemple_duree_min)} minutes de ${sportFr(k.exemple_sport)[0]} aujourd'hui.\n\nRappel utile : tout mouvement compte. Même celui que personne n'attendait.` }; },
  ],
  point_mi_journee: [
    (c) => { const k = c("activites_du_jour"); if (!k) return null; const plus = Number(k.nb_activites) > Number(k.nb_activites_veille); return { titre: plus ? "Déjà mieux qu'hier" : "Le point de midi",
      texte: `Il n'est même pas l'heure du goûter et vous avez déjà enregistré ${pl(k.nb_activites, "activité")} aujourd'hui${plus ? `, plus que toute la journée d'hier (${n(k.nb_activites_veille)}).` : "."}\n\nMention à ${k.plus_longue_qui} pour la plus longue séance : ${n(k.plus_longue_duree_min)} minutes de ${sportFr(k.plus_longue_activite)[0]}. ⏱️` }; },
    (c, f) => { const k = c("activites_du_jour"); if (!k) return null; return { titre: "Ça bouge par ici",
      texte: `${moment(f)} Depuis ce matin : ${liste(sportFr(k.sports))}. ${pl(k.nb_sports, "sport")} différent${s(k.nb_sports)}, ${pl(k.nb_activites, "activité")}.\n\nOn aime cette variété. La suite, c'est cet après-midi.` }; },
  ],
  equipe_du_jour: [
    (c) => { const k = c("equipe_du_jour"); if (!k) return null; return { titre: `Grosse journée pour ${k.equipe}`,
      texte: `${k.equipe} a mis le turbo aujourd'hui : ${pl(k.activites, "activité")} et environ ${n(k.points_estimes)} points.${k.star ? ` ${k.star} y est pour beaucoup (${n(k.star_points)} pts).` : ""}\n\nLes autres équipes, il vous reste l'après-midi pour répondre. ⭐` }; },
    (c) => { const k = c("equipe_du_jour"); if (!k) return null; return { titre: `${k.equipe}, rien à dire`,
      texte: `Si vous croisez quelqu'un de ${k.equipe} à la machine à café, félicitez-le : ${n(k.points_estimes)} points pour l'équipe aujourd'hui${k.star ? `, dont ${n(k.star_points)} signés ${k.star}` : ""}.\n\nEt profitez-en pour lui demander son secret.` }; },
  ],
  defi_du_jour: [
    (c) => { const k = c("defi_du_jour"); if (!k) return null; const d = Number(k.declarations_recues); return { titre: `Défi : ${k.defi}`,
      texte: `Le défi du moment s'appelle « ${k.defi} » et rapporte ${pl(k.points, "point")} à votre équipe.\n\n${d ? `${pl(d, "personne")} l'${d > 1 ? "ont" : "a"} déjà relevé. Il reste de la place.` : "Pour l'instant, personne ne l'a relevé. Ce qui veut dire que la première personne aura toute notre admiration."} 🎯` }; },
    (c) => { const k = c("defi_du_jour"); if (!k) return null; return { titre: "Des points qui dorment",
      texte: `Petit rappel entre deux réunions : le défi « ${k.defi} » vaut ${pl(k.points, "point")}. Au classement final, ce genre de bonus fait souvent la différence.\n\nÇa prend quelques minutes. On dit ça, on dit rien.` }; },
  ],
  quiz: [
    (c) => { const k = c("quiz"); if (!k) return null; const r = Number(k.repondants_du_jour); return { titre: "Le quiz vous attend",
      texte: `${r ? `${pl(r, "personne")} sur ${n(k.participants)} ${r > 1 ? "ont" : "a"} déjà répondu au quiz du jour.` : "Personne n'a encore répondu au quiz du jour."} ${pl(k.questions, "question")}, le temps d'un café, et des points pour l'équipe.\n\nC'est probablement le sport le plus facile du challenge. 🧠` }; },
    (c) => { const k = c("quiz"); if (!k) return null; return { titre: "Pas besoin de transpirer",
      texte: `Pour celles et ceux qui ont une journée trop chargée pour bouger : le quiz compte aussi. ${pl(k.questions, "question")}, trente secondes, et votre équipe vous remercie.\n\nAucune excuse, donc ☕` }; },
  ],
  relance_douce: [
    (c) => { const k = c("equipe_silencieuse") ?? c("membres_a_zero"); if (!k) return null; const z = c("membres_a_zero"); return { titre: `${k.equipe}, on vous attend`,
      texte: `Pas de panique ${k.equipe}, la journée est encore longue.${z ? ` ${pl(z.membres_a_zero, "coéquipier")} n'${Number(z.membres_a_zero) > 1 ? "ont" : "a"} pas encore marqué de point, et c'est souvent juste une question de premier pas.` : ""}\n\nUne marche de 15 minutes, et c'est lancé. Promis, la suite vient toute seule 🙌` }; },
    (c) => { const k = c("equipe_silencieuse") ?? c("membres_a_zero"); if (!k) return null; return { titre: "Tout compte, vraiment tout",
      texte: `Petit rappel bienveillant : dans ce challenge, la marche compte, le yoga compte, le vélo pour aller au bureau compte. Même monter les escaliers avec ses courses, ça compte.\n\n${k.equipe}, une activité chacun aujourd'hui et le classement n'aura plus la même tête.` }; },
  ],
  palier_proche: [
    (c) => { const k = c("palier_proche"); if (!k) return null; return { titre: `${k.qui}, si près du palier`,
      texte: `Suspense : ${k.qui} n'est plus qu'à ${pl(k.points_manquants, "point")} du palier ${k.palier}.\n\nUne séance et c'est fait. On l'encourage en commentaire ? 👇` }; },
    (c) => { const k = c("palier_proche"); if (!k) return null; return { titre: "Palier en vue",
      texte: `On garde un œil sur ${k.qui} (${k.equipe}) : ${pl(k.points_manquants, "point")} et le palier ${k.palier} tombe. Pari : avant ce soir. 🚀` }; },
  ],
  cause: [
    (c) => { const k = c("compte_a_rebours"); if (!k) return null; return { titre: `On bouge pour ${k.association}`,
      texte: `On l'oublie parfois dans la compétition, mais ce challenge sert aussi ${k.association}. Chaque participant peut débloquer jusqu'à ${n(k.don_max_par_participant_eur)} € de don.\n\nIl reste ${pl(k.jours_restants, "jour")}. Votre séance du jour a un vrai impact 💙` }; },
    (c) => { const k = c("compte_a_rebours"); if (!k) return null; return { titre: `J-${n(k.jours_restants)} pour ${k.association}`,
      texte: `${pl(k.jours_restants, "jour")} pour aller chercher jusqu'à ${n(k.don_max_par_participant_eur)} € par personne au profit de ${k.association}.\n\nCe n'est plus seulement pour le classement. ❤️` }; },
  ],
  astuce_strava: [
    (c) => { const k = c("strava"); if (!k) return null; return { titre: "L'astuce qui évite d'oublier des points",
      texte: `${n(k.pourcentage)} % des activités du challenge arrivent toutes seules via Strava. Les autres, il faut penser à les saisir… et on oublie vite.\n\nConnectez votre montre ou Strava dans l'appli : vous bougez, les points tombent. 📲` }; },
  ],
  bilan_mi_parcours: [
    (c, f) => { const k = c("cumul_challenge"); const r = c("compte_a_rebours"); const l = c("leader_individuel"); if (!k) return null; return { titre: "On fait le point à mi-parcours",
      texte: `On est à la moitié du challenge, et franchement, bravo. En ${pl(f.numeroJour, "jour")}, vous avez enregistré ${pl(k.activites_total, "activité")} dans ${pl(k.sports_differents, "sport")} différent${s(k.sports_differents)} : ${n(Math.round(Number(k.minutes_total) / 60))} heures d'effort et environ ${n(k.km_marche_environ)} km à pied.\n\n${n(k.participants_actifs)} personnes sur ${n(k.participants)} se sont déjà lancées. Au classement : ${k.classement}.${l ? ` En individuel, ${l.qui} mène avec ${n(l.points)} points.` : ""}\n\n${r?.association ? `Il reste ${pl(r.jours_restants, "jour")} pour ${r.association}. ` : ""}La seconde moitié commence maintenant, et tout reste possible. 🏁` }; },
  ],
};

export function redigerSansIA(f: FaitsDuJour, idee: Idee, dejaPublies: string[], aRemplacer?: string): Texte {
  const par = (id: string) => (f.faits.find((x: Fait) => x.id === id)?.chiffres as C | undefined) ?? null;
  // Un modèle qui citerait un chiffre ou un prénom absent (« undefined ») est écarté.
  const textes = (MODELES[idee.id] ?? []).map((m) => m(par, f)).filter((x): x is Texte => !!x && !/undefined|NaN/.test(x.titre + x.texte));
  if (!textes.length) return { titre: idee.nom, texte: f.faits.filter((x) => idee.faits.includes(x.id)).map((x) => x.titre).join("\n") };
  const neufs = textes.filter((t) => t.texte !== aRemplacer && !dejaPublies.includes(t.texte));
  const choix = neufs.length ? neufs : textes.filter((t) => t.texte !== aRemplacer);
  const pool = choix.length ? choix : textes;
  return pool[Math.floor(Math.random() * pool.length)];
}
