// Rédaction gratuite, sans IA : chaque idée a plusieurs modèles de textes remplis avec les faits
// calculés par le code. On tire un modèle différent des posts récents pour garder de la variété.
import type { Fait, FaitsDuJour } from "./faits";
import type { Idee } from "./idees";

type C = Record<string, string | number>;
type Modele = (c: (id: string) => C | null, f: FaitsDuJour) => { titre: string; texte: string } | null;

const SPORTS: Record<string, string> = {
  Swim: "natation", Ride: "vélo", Run: "course à pied", Walk: "marche", Hike: "randonnée",
  WeightTraining: "musculation", Yoga: "yoga", JiuJitsu: "jiu-jitsu", MuayThai: "boxe thaï",
  BasketballClub: "basket", Basketball: "basket", Hyrox: "Hyrox", Workout: "entraînement",
  VirtualRide: "vélo d'intérieur", Rowing: "aviron", Tennis: "tennis", Football: "foot", Soccer: "foot",
  Padel: "padel", Badminton: "badminton", Climbing: "escalade", RockClimbing: "escalade",
  Crossfit: "CrossFit", Pilates: "pilates", Elliptical: "elliptique", Ski: "ski", Squash: "squash",
  Boxing: "boxe", Dance: "danse", Golf: "golf", Handball: "handball", Volleyball: "volley",
};
const sport = (s: unknown) => String(s ?? "").split(",").map((x) => SPORTS[x.trim()] ?? x.trim()).filter(Boolean);
const liste = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs[xs.length - 1]}`);
const n = (v: unknown) => Number(v ?? 0).toLocaleString("fr-FR");
const pluriel = (v: unknown, mot: string, motPluriel = mot + "s") => `${n(v)} ${Number(v) > 1 ? motPluriel : mot}`;

const MODELES: Record<string, Modele[]> = {
  classement_equipes: [
    (c) => { const k = c("classement"); if (!k) return null; return { titre: `${k.equipe_en_tete} en tête`,
      texte: `🏆 Point classement : ${k.equipe_en_tete} mène avec ${n(k.points_en_tete)} points, devant ${k.equipe_suivante} (${n(k.points_suivante)} pts).\n\nL'écart est de ${n(k.ecart_points)} points… et la journée n'est pas finie ! Chaque activité compte : qui va bouger cet après-midi ? 💪` }; },
    (c, f) => { const k = c("classement"); if (!k) return null; return { titre: "Le classement à mi-journée",
      texte: `📊 Jour ${f.numeroJour} sur ${f.dureeJours}, voici où on en est :\n1. ${k.equipe_en_tete} : ${n(k.points_en_tete)} pts\n2. ${k.equipe_suivante} : ${n(k.points_suivante)} pts\n\n${k.equipe_suivante}, ${n(k.ecart_points)} points vous séparent de la première place. Une marche, une séance, un défi : tout rapporte. À vous de jouer ! 🔥` }; },
    (c) => { const k = c("classement"); if (!k) return null; return { titre: `${k.equipe_suivante} en chasse`,
      texte: `⚡ ${k.equipe_en_tete} a pris les commandes avec ${n(k.points_en_tete)} points. ${k.equipe_suivante} suit avec ${n(k.points_suivante)} points.\n\nRien n'est joué : il reste du temps pour renverser la vapeur. Enfilez vos baskets et enregistrez vos activités ! 👟` }; },
  ],
  remontada: [
    (c) => { const k = c("classement"); if (!k) return null; return { titre: "L'heure de la remontada",
      texte: `🔥 Appel à ${k.equipe_suivante} : ${n(k.ecart_points)} points à combler pour rattraper ${k.equipe_en_tete}.\n\nC'est beaucoup ? C'est surtout jouable si tout le monde s'y met ! Une sortie à midi, un défi relevé, un quiz : chaque point vous rapproche. On y croit ! 💪` }; },
    (c) => { const k = c("classement"); if (!k) return null; return { titre: `${k.equipe_suivante}, c'est maintenant`,
      texte: `🚀 ${k.equipe_suivante}, vous avez ${n(k.points_suivante)} points. ${k.equipe_en_tete} en a ${n(k.points_en_tete)}.\n\nLes plus belles remontadas commencent toujours par un premier pas. Qui lance le mouvement cet après-midi ? 👟` }; },
  ],
  meilleur_marcheur: [
    (c) => { const k = c("meilleur_marcheur"); if (!k) return null; return { titre: "Le roi de la marche",
      texte: `👟 Chapeau à ${k.qui} : ${n(k.pas)} pas depuis le début du challenge, soit environ ${n(k.km_environ)} km !\n\nEt vous, combien de pas aujourd'hui ? Un tour du bloc à la pause, ça compte aussi. 🚶` }; },
    (c) => { const k = c("meilleur_marcheur"); if (!k) return null; return { titre: `${n(k.km_environ)} km à pied`,
      texte: `🗺️ Environ ${n(k.km_environ)} km parcourus à pied depuis le lancement : c'est le score de ${k.qui}, avec ${n(k.pas)} pas au compteur.\n\nQui va s'approcher de ce record ? Les escaliers plutôt que l'ascenseur, ça commence maintenant ! 💪` }; },
  ],
  sport_original: [
    (c) => { const k = c("sport_original"); if (!k) return null; const s = sport(k.sports_uniques); return { titre: "Du jamais vu dans le challenge",
      texte: `🤸 Nouveauté du jour : ${liste(s)} ${s.length > 1 ? "font" : "fait"} leur apparition dans le challenge !\n\nMention spéciale pour la séance de ${sport(k.exemple_sport)[0]} (${n(k.exemple_duree_min)} min) côté ${k.exemple_equipe}. Quel sport original allez-vous ajouter cet après-midi ? 👀` }; },
    (c) => { const k = c("sport_original"); if (!k) return null; const s = sport(k.sports_uniques); return { titre: "La diversité, ça paie",
      texte: `🌈 ${pluriel(s.length, "nouveau sport", "nouveaux sports")} aujourd'hui : ${liste(s)}.\n\nPreuve que tout mouvement compte dans le challenge ! Vous pratiquez une activité un peu originale ? C'est le moment de l'enregistrer. 🙌` }; },
  ],
  point_mi_journee: [
    (c) => { const k = c("activites_du_jour"); if (!k) return null; return { titre: "Point de mi-journée",
      texte: `⏱️ Déjà ${pluriel(k.nb_activites, "activité")} enregistrée${Number(k.nb_activites) > 1 ? "s" : ""} aujourd'hui (contre ${n(k.nb_activites_veille)} hier) dans ${pluriel(k.nb_sports, "sport")} différent${Number(k.nb_sports) > 1 ? "s" : ""} !\n\nLa plus longue : ${n(k.plus_longue_duree_min)} min de ${sport(k.plus_longue_activite)[0]} côté ${k.plus_longue_equipe}. L'après-midi commence, qui prend le relais ? 💪` }; },
    (c) => { const k = c("activites_du_jour"); if (!k) return null; return { titre: "Ça bouge aujourd'hui",
      texte: `🔥 ${pluriel(k.nb_activites, "activité")} depuis ce matin : ${liste(sport(k.sports))}.\n\n${Number(k.nb_activites) > Number(k.nb_activites_veille) ? `C'est déjà plus qu'hier sur toute la journée (${n(k.nb_activites_veille)}) : on garde ce rythme cet après-midi !` : `Hier, on en était à ${n(k.nb_activites_veille)} : l'après-midi est là pour faire mieux !`} 🚀` }; },
  ],
  equipe_du_jour: [
    (c) => { const k = c("equipe_du_jour"); if (!k) return null; return { titre: `${k.equipe}, équipe du jour`,
      texte: `⭐ Bravo ${k.equipe} : ${pluriel(k.activites, "activité")} aujourd'hui et environ ${n(k.points_estimes)} points gagnés !\n\nLes autres équipes, la journée n'est pas finie : à vous de leur voler la vedette. 💪` }; },
  ],
  defi_du_jour: [
    (c) => { const k = c("defi_du_jour"); if (!k) return null; return { titre: `Défi : ${k.defi}`,
      texte: `🎯 Le défi « ${k.defi} » rapporte ${pluriel(k.points, "point")} à votre équipe !\n\n${Number(k.declarations_recues) ? `${pluriel(k.declarations_recues, "déclaration")} déjà reçue${Number(k.declarations_recues) > 1 ? "s" : ""}.` : "Personne ne l'a encore relevé : soyez les premiers !"} Ouvrez l'appli et lancez-vous. 🚀` }; },
    (c) => { const k = c("defi_du_jour"); if (!k) return null; return { titre: "Des points faciles à prendre",
      texte: `💡 Petit rappel : le défi « ${k.defi} » vaut ${pluriel(k.points, "point")}. C'est souvent ce genre de bonus qui fait la différence au classement !\n\nQui le relève pour son équipe aujourd'hui ? 🙋` }; },
  ],
  quiz: [
    (c) => { const k = c("quiz"); if (!k) return null; return { titre: "Le quiz vous attend",
      texte: `🧠 ${pluriel(k.repondants_du_jour, "participant")} ${Number(k.repondants_du_jour) > 1 ? "ont" : "a"} déjà répondu au quiz du jour (${pluriel(k.questions, "question")}), sur ${n(k.participants)} inscrits.\n\nEt vous ? Quelques secondes, des points en plus pour votre équipe. Allez, on teste ses connaissances ! ✅` }; },
  ],
  relance_douce: [
    (c) => { const k = c("equipe_silencieuse") ?? c("membres_a_zero"); if (!k) return null; return { titre: `On compte sur vous, ${k.equipe}`,
      texte: `💪 ${k.equipe}, votre équipe a encore de belles cartes à jouer aujourd'hui !\n\n${c("membres_a_zero") ? `${pluriel(c("membres_a_zero")!.membres_a_zero, "membre")} n'${Number(c("membres_a_zero")!.membres_a_zero) > 1 ? "ont" : "a"} pas encore marqué de point : ` : ""}une marche de 15 minutes, une séance, un quiz… tout compte. Le premier pas est le plus important ! 🙌` }; },
  ],
  palier_proche: [
    (c) => { const k = c("palier_proche"); if (!k) return null; return { titre: "Un palier tout proche",
      texte: `🚀 Suspense : ${k.qui} n'est plus qu'à ${pluriel(k.points_manquants, "point")} du palier ${k.palier} !\n\nQui va le franchir en premier ? Réponse dans les prochaines heures… 👀` }; },
  ],
  cause: [
    (c) => { const k = c("compte_a_rebours"); if (!k) return null; return { titre: `Plus que ${pluriel(k.jours_restants, "jour")}`,
      texte: `❤️ Jour ${n(k.jour)} : il reste ${pluriel(k.jours_restants, "jour")} de challenge au profit de l'association ${k.association}.\n\nChaque participant peut débloquer jusqu'à ${n(k.don_max_par_participant_eur)} € de don. On ne lâche rien, pour la bonne cause ! 💙` }; },
  ],
  astuce_strava: [
    (c) => { const k = c("strava"); if (!k) return null; return { titre: "Astuce : connectez Strava",
      texte: `📲 ${n(k.pourcentage)} % des activités du challenge arrivent déjà via Strava (${n(k.activites_strava)} sur ${n(k.activites_total)}).\n\nConnectez votre compte dans l'appli : vos séances remontent toutes seules, plus aucun point oublié ! ✅` }; },
  ],
  bilan_mi_parcours: [
    (c, f) => { const k = c("cumul_challenge"); const r = c("compte_a_rebours"); if (!k) return null; return { titre: "Bilan à mi-parcours",
      texte: `🏁 Mi-parcours ! Après ${pluriel(f.numeroJour, "jour")} sur ${f.dureeJours}, voici le classement : ${k.classement}.\n\nEnsemble, vous avez déjà enregistré ${pluriel(k.activites_total, "activité")} dans ${pluriel(k.sports_differents, "sport")} différent${Number(k.sports_differents) > 1 ? "s" : ""}, soit ${n(k.minutes_total)} minutes d'effort, environ ${n(k.km_marche_environ)} km de marche et ${n(k.pas_total)} pas. ${n(k.participants_actifs)} participants sur ${n(k.participants)} ont déjà bougé.\n\n${r ? `Il reste ${pluriel(r.jours_restants, "jour")} pour bouger au profit de l'association ${r.association}. ` : ""}La seconde moitié commence maintenant : tout reste possible, donnez tout ! 💪` }; },
  ],
};

export function redigerSansIA(f: FaitsDuJour, idee: Idee, dejaPublies: string[], aRemplacer?: string): { titre: string; texte: string } {
  const par = (id: string) => (f.faits.find((x: Fait) => x.id === id)?.chiffres as C | undefined) ?? null;
  const textes = (MODELES[idee.id] ?? []).map((m) => m(par, f)).filter((x): x is { titre: string; texte: string } => !!x);
  if (!textes.length) return { titre: idee.nom, texte: f.faits.filter((x) => idee.faits.includes(x.id)).map((x) => x.titre).join("\n") };
  const neufs = textes.filter((t) => t.texte !== aRemplacer && !dejaPublies.includes(t.texte));
  const choix = neufs.length ? neufs : textes.filter((t) => t.texte !== aRemplacer);
  const pool = choix.length ? choix : textes;
  return pool[Math.floor(Math.random() * pool.length)];
}
