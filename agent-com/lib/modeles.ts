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

const MODELES: Record<string, Modele[]> = {
  classement_equipes: [
    (c) => { const k = c("classement"); if (!k) return null; return { titre: `${k.equipe_en_tete} fait la course en tête`,
      texte: `🏆 Pause de midi, point classement !\n\n🥇 ${k.equipe_en_tete} : ${n(k.points_en_tete)} pts\n🥈 ${k.equipe_suivante} : ${n(k.points_suivante)} pts\n\n${n(k.ecart_points)} points d'écart… Confortable ? Pas tant que ça : un bon après-midi de sport et tout peut basculer. Qui bouge ? 👟` }; },
    (c, f) => { const k = c("classement"); if (!k) return null; return { titre: `Jour ${f.numeroJour} : ça chauffe au classement`,
      texte: `📊 Jour ${f.numeroJour} sur ${f.dureeJours}. ${k.equipe_en_tete} tient la tête avec ${n(k.points_en_tete)} points, ${k.equipe_suivante} est en embuscade avec ${n(k.points_suivante)}.\n\nChaque marche, chaque séance, chaque défi compte. La suite s'écrit cet après-midi : à vous de jouer ! 🔥` }; },
    (c) => { const k = c("classement"); if (!k) return null; return { titre: `${k.equipe_suivante}, la chasse est ouverte`,
      texte: `⚡ ${k.equipe_en_tete} mène, ${k.equipe_suivante} poursuit… et ${n(k.ecart_points)} points les séparent.\n\nLes leaders vont-ils creuser l'écart ou se faire rattraper ? Réponse ce soir. En attendant : baskets aux pieds ! 💪` }; },
  ],
  remontada: [
    (c) => { const k = c("classement"); if (!k) return null; return { titre: "Opération remontada",
      texte: `🔥 ${k.equipe_suivante}, c'est le moment !\n\n${n(k.ecart_points)} points à aller chercher pour détrôner ${k.equipe_en_tete}. Ça paraît beaucoup ? Les plus belles remontadas commencent toujours comme ça.\n\nUne sortie à midi, un défi relevé, un quiz : chaque point vous rapproche. On y croit ! 💪` }; },
    (c) => { const k = c("classement"); if (!k) return null; return { titre: `${k.equipe_suivante} n'a pas dit son dernier mot`,
      texte: `🚀 ${n(k.points_suivante)} points pour ${k.equipe_suivante}, ${n(k.points_en_tete)} pour ${k.equipe_en_tete}.\n\nRien n'est joué tant que le challenge n'est pas fini ! Qui lance la riposte cet après-midi ? 👊` }; },
  ],
  meilleur_marcheur: [
    (c) => { const k = c("meilleur_marcheur"); if (!k) return null; return { titre: `${k.qui} survole la marche`,
      texte: `👟 ${k.qui} (${k.equipe}) est intouchable : ${n(k.pas)} pas depuis le début du challenge, soit environ ${n(k.km_environ)} km !${k.second ? `\n\nDerrière, ${k.second} s'accroche avec ${n(k.pas_second)} pas${k.troisieme ? ` et ${k.troisieme} complète le podium (${n(k.pas_troisieme)} pas)` : ""}.` : ""}\n\nQui va faire trembler le leader ? Un tour à la pause, ça compte aussi ! 🚶` }; },
    (c) => { const k = c("meilleur_marcheur"); if (!k || !k.second) return null; return { titre: `Duel de pas : ${k.qui} vs ${k.second}`,
      texte: `🥇 ${k.qui} : ${n(k.pas)} pas\n🥈 ${k.second} : ${n(k.pas_second)} pas${k.troisieme ? `\n🥉 ${k.troisieme} : ${n(k.pas_troisieme)} pas` : ""}\n\n${n(k.ecart_pas)} pas d'écart en tête, soit à peine une belle balade. ${k.second}, c'est jouable ! Les escaliers plutôt que l'ascenseur, ça commence maintenant 😉` }; },
    (c) => { const k = c("meilleur_marcheur"); if (!k) return null; return { titre: `${n(k.km_environ)} km à pied pour ${k.qui}`,
      texte: `🗺️ Environ ${n(k.km_environ)} km parcourus à pied depuis le lancement : chapeau ${k.qui} ! ${n(k.pas)} pas au compteur, une sacrée contribution pour ${k.equipe}.\n\nEt vous, combien aujourd'hui ? 👀` }; },
  ],
  star_du_jour: [
    (c) => { const k = c("top_du_jour"); if (!k) return null; return { titre: `${k.qui}, star du jour`,
      texte: `⚡ Personne n'a marqué plus de points que ${k.qui} aujourd'hui : ${n(k.points)} pts en ${pl(k.activites, "activité")} pour ${k.equipe} !${k.second ? `\n\nMais ${k.second} est juste derrière avec ${n(k.points_second)} pts… seulement ${pl(k.ecart_points, "point")} d'écart. La couronne du jour peut encore changer de tête cet après-midi 👑` : ""}` }; },
    (c) => { const k = c("top_du_jour"); if (!k || !k.second) return null; return { titre: `Duel au sommet : ${k.qui} vs ${k.second}`,
      texte: `🔥 Duel au sommet aujourd'hui !\n\n${k.qui} : ${n(k.points)} pts\n${k.second} : ${n(k.points_second)} pts\n\n${pl(k.ecart_points, "point")} d'écart, autant dire rien. Une séance de plus et le classement du jour bascule. Paris ouverts 👀` }; },
  ],
  maillot_jaune: [
    (c) => { const k = c("leader_individuel"); if (!k) return null; return { titre: `${k.qui} porte le maillot jaune`,
      texte: `👑 Au général, ${k.qui} (${k.equipe}) mène la danse avec ${n(k.points)} points !${k.second ? `\n\n🥈 ${k.second} : ${n(k.points_second)} pts${k.troisieme ? `\n🥉 ${k.troisieme} : ${n(k.points_troisieme)} pts` : ""}\n\n${n(k.ecart_points)} points d'avance… qui va oser attaquer le maillot jaune ?` : ""} 🚴` }; },
    (c) => { const k = c("leader_individuel"); if (!k || !k.second) return null; return { titre: `${k.second} à l'attaque`,
      texte: `🏁 ${k.second} est 2e au classement individuel avec ${n(k.points_second)} points. Devant : ${k.qui} et ses ${n(k.points)} points.\n\nL'écart ? ${n(k.ecart_points)} points. De quoi rendre l'après-midi très intéressant… 😏` }; },
  ],
  sport_original: [
    (c) => { const k = c("sport_original"); if (!k) return null; const sp = sportFr(k.sports_uniques); return { titre: "Du jamais vu dans le challenge !",
      texte: `🤸 Nouveauté du jour : ${liste(sp)} ${sp.length > 1 ? "débarquent" : "débarque"} dans le challenge !\n\nMention spéciale à ${k.exemple_qui} (${k.exemple_equipe}) et ses ${n(k.exemple_duree_min)} minutes de ${sportFr(k.exemple_sport)[0]}. Qui va surprendre tout le monde cet après-midi ? 👀` }; },
    (c) => { const k = c("sport_original"); if (!k) return null; return { titre: `${k.exemple_qui} innove`,
      texte: `🏀 ${n(k.exemple_duree_min)} minutes de ${sportFr(k.exemple_sport)[0]} : c'est l'idée originale de ${k.exemple_qui} aujourd'hui !\n\nPreuve que tout mouvement compte. Vous pratiquez un sport un peu à part ? C'est le moment de l'enregistrer 🙌` }; },
  ],
  point_mi_journee: [
    (c) => { const k = c("activites_du_jour"); if (!k) return null; const plus = Number(k.nb_activites) > Number(k.nb_activites_veille); return { titre: "Point de mi-journée",
      texte: `⏱️ Déjà ${pl(k.nb_activites, "activité")} aujourd'hui, dans ${pl(k.nb_sports, "sport")} différent${s(k.nb_sports)} ! ${plus ? `C'est déjà plus que toute la journée d'hier (${n(k.nb_activites_veille)}) 🔥` : `Hier on en était à ${n(k.nb_activites_veille)} : on peut faire mieux !`}\n\nPlus grosse séance : ${k.plus_longue_qui}, ${n(k.plus_longue_duree_min)} min de ${sportFr(k.plus_longue_activite)[0]}. Qui prend le relais cet après-midi ? 💪` }; },
    (c) => { const k = c("activites_du_jour"); if (!k) return null; return { titre: "Ça bouge fort aujourd'hui",
      texte: `🔥 ${pl(k.nb_activites, "activité")} depuis ce matin : ${liste(sportFr(k.sports))}.\n\nEt ${k.plus_longue_qui} a mis la barre haut avec ${n(k.plus_longue_duree_min)} minutes de ${sportFr(k.plus_longue_activite)[0]}. Qui fait mieux ? 🚀` }; },
  ],
  equipe_du_jour: [
    (c) => { const k = c("equipe_du_jour"); if (!k) return null; return { titre: `${k.equipe}, équipe du jour`,
      texte: `⭐ ${k.equipe} est en feu : ${pl(k.activites, "activité")} et environ ${n(k.points_estimes)} points gagnés aujourd'hui !${k.star ? ` Avec ${k.star} en locomotive (${n(k.star_points)} pts).` : ""}\n\nLes autres équipes, la journée n'est pas finie : à vous de leur voler la vedette 💪` }; },
    (c) => { const k = c("equipe_du_jour"); if (!k) return null; return { titre: `Qui arrêtera ${k.equipe} ?`,
      texte: `🚂 ${n(k.points_estimes)} points en une journée pour ${k.equipe}${k.star ? `, dont ${n(k.star_points)} signés ${k.star}` : ""}.\n\nLa question est simple : qui va répondre cet après-midi ? 👊` }; },
  ],
  defi_du_jour: [
    (c) => { const k = c("defi_du_jour"); if (!k) return null; return { titre: `Défi du jour : ${k.defi}`,
      texte: `🎯 « ${k.defi} » : ${pl(k.points, "point")} à prendre pour votre équipe !\n\n${Number(k.declarations_recues) ? `${pl(k.declarations_recues, "personne")} l'${Number(k.declarations_recues) > 1 ? "ont" : "a"} déjà relevé.` : "Personne ne l'a encore relevé : la place de premier est libre !"} Ouvrez l'appli et lancez-vous 🚀` }; },
    (c) => { const k = c("defi_du_jour"); if (!k) return null; return { titre: "Des points faciles à prendre",
      texte: `💡 Petit rappel : le défi « ${k.defi} » rapporte ${pl(k.points, "point")}. Ce genre de bonus fait souvent la différence au classement final !\n\nQui le relève pour son équipe aujourd'hui ? 🙋` }; },
  ],
  quiz: [
    (c) => { const k = c("quiz"); if (!k) return null; return { titre: "Le quiz du jour vous attend",
      texte: `🧠 ${pl(k.repondants_du_jour, "participant")} ${Number(k.repondants_du_jour) > 1 ? "ont" : "a"} déjà répondu au quiz du jour, sur ${n(k.participants)} inscrits.\n\n${pl(k.questions, "question")}, quelques secondes, des points pour votre équipe. Il serait dommage de les laisser filer 😉` }; },
    (c) => { const k = c("quiz"); if (!k) return null; return { titre: "Quiz : à vous de briller",
      texte: `✅ ${pl(k.questions, "question")} au programme du quiz aujourd'hui.\n\nPas besoin de transpirer pour marquer des points : un café, trois réponses, et votre équipe vous remercie ☕` }; },
  ],
  relance_douce: [
    (c) => { const k = c("equipe_silencieuse") ?? c("membres_a_zero"); if (!k) return null; const z = c("membres_a_zero"); return { titre: `${k.equipe}, on compte sur vous !`,
      texte: `💪 ${k.equipe}, votre équipe a encore de belles cartes à jouer aujourd'hui !\n\n${z ? `${pl(z.membres_a_zero, "coéquipier")} n'${Number(z.membres_a_zero) > 1 ? "ont" : "a"} pas encore marqué son premier point : ` : ""}une marche de 15 minutes, une séance, un quiz… tout compte. Le premier pas est le plus important 🙌` }; },
  ],
  palier_proche: [
    (c) => { const k = c("palier_proche"); if (!k) return null; return { titre: `${k.qui} aux portes du palier ${k.palier}`,
      texte: `🚀 Suspense : ${k.qui} (${k.equipe}) n'est plus qu'à ${pl(k.points_manquants, "point")} du palier ${k.palier} !\n\nLe palier tombera-t-il avant ce soir ? Réponse dans quelques heures… 👀` }; },
  ],
  cause: [
    (c) => { const k = c("compte_a_rebours"); if (!k) return null; return { titre: `Plus que ${pl(k.jours_restants, "jour")} pour ${k.association}`,
      texte: `❤️ Jour ${n(k.jour)} : il reste ${pl(k.jours_restants, "jour")} de challenge au profit de l'association ${k.association}.\n\nChaque participant peut débloquer jusqu'à ${n(k.don_max_par_participant_eur)} € de don. On ne lâche rien, pour la bonne cause 💙` }; },
  ],
  astuce_strava: [
    (c) => { const k = c("strava"); if (!k) return null; return { titre: "Astuce : connectez Strava",
      texte: `📲 ${n(k.pourcentage)} % des activités du challenge arrivent déjà toutes seules via Strava.\n\nConnectez votre compte dans l'appli : vos séances remontent automatiquement, plus aucun point oublié ✅` }; },
  ],
  bilan_mi_parcours: [
    (c, f) => { const k = c("cumul_challenge"); const r = c("compte_a_rebours"); const m = c("meilleur_marcheur"); const l = c("leader_individuel"); if (!k) return null; return { titre: "Bilan à mi-parcours 🏁",
      texte: `🏁 On est à la moitié du challenge ! Après ${pl(f.numeroJour, "jour")} sur ${f.dureeJours}, le classement : ${k.classement}.\n\n📈 Ensemble, vous avez enregistré ${pl(k.activites_total, "activité")} dans ${pl(k.sports_differents, "sport")} différent${s(k.sports_differents)} : ${n(k.minutes_total)} minutes d'effort, ${n(k.pas_total)} pas, environ ${n(k.km_marche_environ)} km de marche. ${n(k.participants_actifs)} participants sur ${n(k.participants)} ont déjà bougé.${l ? `\n\n👑 Au général, ${l.qui} mène avec ${n(l.points)} points.` : ""}${m ? ` 👟 Côté marche, ${m.qui} est devant avec ${n(m.pas)} pas.` : ""}\n\n${r ? `Il reste ${pl(r.jours_restants, "jour")} pour ${r.association}. ` : ""}La seconde moitié commence maintenant : tout reste possible, donnez tout ! 💪` }; },
  ],
};

export function redigerSansIA(f: FaitsDuJour, idee: Idee, dejaPublies: string[], aRemplacer?: string): Texte {
  const par = (id: string) => (f.faits.find((x: Fait) => x.id === id)?.chiffres as C | undefined) ?? null;
  const textes = (MODELES[idee.id] ?? []).map((m) => m(par, f)).filter((x): x is Texte => !!x);
  if (!textes.length) return { titre: idee.nom, texte: f.faits.filter((x) => idee.faits.includes(x.id)).map((x) => x.titre).join("\n") };
  const neufs = textes.filter((t) => t.texte !== aRemplacer && !dejaPublies.includes(t.texte));
  const choix = neufs.length ? neufs : textes.filter((t) => t.texte !== aRemplacer);
  const pool = choix.length ? choix : textes;
  return pool[Math.floor(Math.random() * pool.length)];
}
