// Notifications in-app calculées par le code, à partir de la photo du classement (et de la précédente).
// Perso : un message pour une personne. Collectif : un message pour tout le challenge.
// Ton : émulation positive, jamais de reproche. Au plus 2 messages perso par personne.
import type { Instantane } from "./faits";

export type Alerte = {
  id: string;
  cible: "perso" | "tous";
  pour?: string; // prénom du destinataire (perso)
  equipe?: string;
  type: string;
  emoji: string;
  titre: string;
  message: string;
  priorite: number; // plus petit = plus important
};

const n = (v: number) => v.toLocaleString("fr-FR");
const pl = (v: number, mot: string) => `${n(v)} ${mot}${v > 1 ? "s" : ""}`;

export function calculerAlertes(apres: Instantane, avant?: Instantane): Alerte[] {
  const a: Alerte[] = [];
  const ajoute = (x: Omit<Alerte, "id">) => a.push({ ...x, id: `${x.type}-${x.pour ?? "tous"}-${a.length}` });
  const parJour = [...apres.membres].sort((x, y) => y.points_jour - x.points_jour);
  const parGeneral = [...apres.membres].sort((x, y) => y.points - x.points);
  const avantPar = new Map((avant?.membres ?? []).map((m) => [m.qui, m]));

  // 1. Classement du jour : nouveau n°1, et l'ancien n°1 détrôné
  const top = parJour[0];
  if (top && top.points_jour > 0) {
    const avantTop = avant ? [...avant.membres].sort((x, y) => y.points_jour - x.points_jour)[0] : undefined;
    if (avantTop && avantTop.qui !== top.qui && avantTop.points_jour > 0) {
      const ancien = apres.membres.find((m) => m.qui === avantTop.qui);
      ajoute({ cible: "perso", pour: avantTop.qui, equipe: avantTop.equipe, type: "detrone_jour", emoji: "⚡", priorite: 1,
        titre: "Tu n'es plus n°1 du jour",
        message: `${top.qui} vient de te doubler au classement du jour (${n(top.points_jour)} pts contre ${n(ancien?.points_jour ?? avantTop.points_jour)}). Une petite séance pour reprendre ta place ?` });
      ajoute({ cible: "perso", pour: top.qui, equipe: top.equipe, type: "nouveau_top_jour", emoji: "👑", priorite: 2,
        titre: "Tu es n°1 du jour !",
        message: `Tu passes devant ${avantTop.qui} avec ${n(top.points_jour)} points aujourd'hui. Tiens bon jusqu'à ce soir !` });
    } else {
      const second = parJour[1];
      ajoute({ cible: "perso", pour: top.qui, equipe: top.equipe, type: "top_jour", emoji: "👑", priorite: 3,
        titre: "Tu mènes la journée",
        message: `Personne n'a marqué plus de points que toi aujourd'hui : ${n(top.points_jour)} pts.${second && second.points_jour > 0 ? ` ${second.qui} est à ${pl(top.points_jour - second.points_jour, "point")}, reste vigilant·e !` : ""}` });
      if (second && second.points_jour > 0 && top.points_jour - second.points_jour <= 30)
        ajoute({ cible: "perso", pour: second.qui, equipe: second.equipe, type: "presque_top_jour", emoji: "🔥", priorite: 2,
          titre: `Plus que ${pl(top.points_jour - second.points_jour, "point")}`,
          message: `Tu es 2e du jour, juste derrière ${top.qui}. Une activité de plus et la première place est à toi !` });
    }
  }

  // 2. Classement général : dépassements depuis l'import précédent
  if (avant) {
    const rangAvant = new Map([...avant.membres].sort((x, y) => y.points - x.points).map((m, i) => [m.qui, i]));
    parGeneral.forEach((m, i) => {
      const r = rangAvant.get(m.qui);
      if (r === undefined || i <= r) return;
      // m a perdu des places : qui est passé devant ?
      const doubleur = parGeneral.slice(0, i).find((x) => (rangAvant.get(x.qui) ?? 99) > r);
      if (!doubleur) return;
      ajoute({ cible: "perso", pour: m.qui, equipe: m.equipe, type: "depasse_general", emoji: "🏃", priorite: i === 1 && r === 0 ? 1 : 2,
        titre: r === 0 ? "Tu as perdu le maillot jaune" : `${doubleur.qui} vient de te dépasser`,
        message: `${doubleur.qui} est passé·e devant toi au classement général (${n(doubleur.points)} pts contre ${n(m.points)}). Il te manque ${pl(doubleur.points - m.points + 1, "point")} pour reprendre ta place.` });
    });
    const leaderAvant = [...avant.membres].sort((x, y) => y.points - x.points)[0];
    if (leaderAvant && parGeneral[0] && leaderAvant.qui !== parGeneral[0].qui)
      ajoute({ cible: "tous", type: "nouveau_maillot", emoji: "👑", priorite: 1, titre: "Nouveau maillot jaune !",
        message: `${parGeneral[0].qui} prend la tête du classement individuel avec ${n(parGeneral[0].points)} points, devant ${leaderAvant.qui}. La course est relancée !` });
    const eqAvant = avant.equipes[0];
    if (eqAvant && apres.equipes[0] && eqAvant.equipe !== apres.equipes[0].equipe)
      ajoute({ cible: "tous", type: "nouvelle_equipe_tete", emoji: "🏆", priorite: 1, titre: `${apres.equipes[0].equipe} passe en tête !`,
        message: `Renversement au classement des équipes : ${apres.equipes[0].equipe} double ${eqAvant.equipe} avec ${n(apres.equipes[0].points)} points. À vous de répondre !` });
  }

  // 3. Paliers : franchis depuis l'import précédent, ou tout proches
  apres.membres.forEach((m) => {
    const p = avantPar.get(m.qui);
    if (p && m.palier && p.palier !== m.palier) {
      ajoute({ cible: "perso", pour: m.qui, equipe: m.equipe, type: "palier_franchi", emoji: "🎉", priorite: 2, titre: `Palier ${m.palier} atteint !`,
        message: `Bravo, tu viens de débloquer le palier ${m.palier} avec ${n(m.points)} points.${m.prochain_palier ? ` Prochain objectif : ${m.prochain_palier}, à ${pl(m.points_prochain, "point")}.` : ""}` });
      ajoute({ cible: "tous", type: "palier_franchi_tous", emoji: "🎉", priorite: 3, titre: `${m.qui} débloque ${m.palier}`,
        message: `${m.qui} (${m.equipe}) vient d'atteindre le palier ${m.palier}. Qui sera le ou la prochaine ?` });
    } else if (m.prochain_palier && m.points > 0 && m.points_prochain <= 50)
      ajoute({ cible: "perso", pour: m.qui, equipe: m.equipe, type: "palier_proche", emoji: "🚀", priorite: 2, titre: `Plus que ${pl(m.points_prochain, "point")}`,
        message: `Tu es tout près du palier ${m.prochain_palier} ! Une marche ou une séance et c'est dans la poche.` });
  });

  // 4. Réveil en douceur : personne n'a encore bougé aujourd'hui
  apres.membres
    .filter((m) => m.points_jour === 0)
    .forEach((m) =>
      ajoute({ cible: "perso", pour: m.qui, equipe: m.equipe, type: "reveil", emoji: "👋", priorite: 4, titre: "Ton équipe t'attend",
        message: m.points === 0
          ? `Le challenge a commencé et ${m.equipe} compte sur toi ! 15 minutes de marche suffisent pour marquer tes premiers points.`
          : `Pas encore d'activité aujourd'hui ? ${m.equipe} a besoin de tes points : une marche à la pause et c'est reparti !` }),
    );

  // Anti-spam : 2 messages perso max par personne, les plus importants d'abord
  const tries = a.sort((x, y) => x.priorite - y.priorite);
  const compte = new Map<string, number>();
  return tries.filter((x) => {
    if (x.cible === "tous") return true;
    const c = (compte.get(x.pour!) ?? 0) + 1;
    compte.set(x.pour!, c);
    return c <= 2;
  });
}
