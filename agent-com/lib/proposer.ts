// L'agent propose tout seul les posts du jour : à chaque nouvel export (et plus tard à chaque
// lecture de la base biped), il note toutes les idées, rédige les 2 meilleures et prévient l'équipe
// sur Slack. Les posts restent « à valider » : rien n'est publié sans un humain.
import { choisirMeilleures } from "./choix";
import { bilanClient, bilanDuJour, kitInterne } from "./bilans";
import { annoncerBilan, annoncerPropositions } from "./connecteurs";
import type { FaitsDuJour } from "./faits";
import { rediger } from "./redaction";
import { ajouterPosts, listerPosts, type Post } from "./stockage";

export const NB_POSTS = 2;

export async function proposerPosts(faits: FaitsDuJour, lien?: string): Promise<{ posts: Post[]; slack: boolean; raison?: string; bilan?: Post }> {
  const tout = (await listerPosts({ challenge: faits.challenge })).sort((a, b) => a.cree_le.localeCompare(b.cree_le));
  const bilan = await preparerBilan(faits, tout, lien).catch((e) => { console.error(e); return undefined; });
  const historique = tout.filter((p) => !p.idee.startsWith("bilan_client"));
  // Pas d'avalanche : si 2 posts du jour attendent déjà, on n'en ajoute pas.
  const enAttente = historique.filter((p) => p.jour === faits.jour && p.statut === "a_valider").length;
  if (enAttente >= NB_POSTS) return { posts: [], slack: false, raison: "Des posts du jour attendent déjà leur validation", bilan };

  const veille = historique.filter((p) => p.jour < faits.jour).map((p) => p.jour).sort().pop();
  const choix = choisirMeilleures(
    faits,
    NB_POSTS - enAttente,
    historique.map((p) => p.idee),
    historique.filter((p) => p.jour === veille || p.jour === faits.jour).map((p) => p.idee),
  );
  if (!choix.length) return { posts: [], slack: false, raison: "Pas assez de chiffres dans l'export", bilan };

  const textes = historique.filter((p) => p.statut !== "refuse").map((p) => p.texte);
  const brouillons = await Promise.all(choix.map((c) => rediger(faits, c.idee, textes)));
  const posts = await ajouterPosts(
    brouillons.map((b) => ({ challenge: faits.challenge, jour: faits.jour, numero_jour: faits.numeroJour, idee: b.idee, titre: b.titre, texte: b.texte, texte_ia: b.texte, faits: b.faits })),
  );

  let slack = false;
  try {
    slack = await annoncerPropositions(
      posts.map((p, i) => ({ id: p.id, titre: p.titre, texte: p.texte, raison: choix[i].raison })),
      `${faits.challenge} · jour ${faits.numeroJour} sur ${faits.dureeJours}`,
      lien,
    );
  } catch (e) {
    console.error(e); // Slack en panne ne bloque pas les propositions
  }
  return { posts, slack, bilan };
}

// Bilan pour l'entreprise cliente : dès la moitié du challenge (jour 6 sur 12), puis le dernier jour.
// Préparé une seule fois par étape, annoncé sur Slack, et gardé « à valider » jusqu'à la relecture.
export async function preparerBilan(faits: FaitsDuJour, historique: Post[], lien?: string, force?: "mi_parcours" | "fin"): Promise<Post | undefined> {
  const type = force ?? bilanDuJour(faits);
  if (!type) return undefined;
  const idee = `bilan_client_${type}`;
  const existant = historique.find((p) => p.idee === idee);
  if (existant && !force) return undefined;
  const b = bilanClient(faits, type);
  if (!b) return undefined;
  const [post] = await ajouterPosts([{ challenge: faits.challenge, jour: faits.jour, numero_jour: faits.numeroJour, idee, titre: b.sujet, texte: b.corps, texte_ia: b.corps, faits: faits.faits.filter((f) => ["cumul_challenge", "classement", "compte_a_rebours"].includes(f.id)) }]);
  try {
    await annoncerBilan({ ...b, kit: kitInterne(faits, type).length }, `${faits.challenge} · jour ${faits.numeroJour} sur ${faits.dureeJours}`, lien ? `${lien}/?vue=bilans` : undefined);
  } catch (e) {
    console.error(e);
  }
  return post;
}
