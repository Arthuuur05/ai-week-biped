// L'agent propose tout seul les posts du jour : à chaque nouvel export (et plus tard à chaque
// lecture de la base biped), il note toutes les idées, rédige les 2 meilleures et prévient l'équipe
// sur Slack. Les posts restent « à valider » : rien n'est publié sans un humain.
import { choisirMeilleures } from "./choix";
import { annoncerPropositions } from "./connecteurs";
import type { FaitsDuJour } from "./faits";
import { rediger } from "./redaction";
import { ajouterPosts, listerPosts, type Post } from "./stockage";

export const NB_POSTS = 2;

export async function proposerPosts(faits: FaitsDuJour, lien?: string): Promise<{ posts: Post[]; slack: boolean; raison?: string }> {
  const historique = (await listerPosts({ challenge: faits.challenge })).sort((a, b) => a.cree_le.localeCompare(b.cree_le));
  // Pas d'avalanche : si 2 posts du jour attendent déjà, on n'en ajoute pas.
  const enAttente = historique.filter((p) => p.jour === faits.jour && p.statut === "a_valider").length;
  if (enAttente >= NB_POSTS) return { posts: [], slack: false, raison: "Des posts du jour attendent déjà leur validation" };

  const veille = historique.filter((p) => p.jour < faits.jour).map((p) => p.jour).sort().pop();
  const choix = choisirMeilleures(
    faits,
    NB_POSTS - enAttente,
    historique.map((p) => p.idee),
    historique.filter((p) => p.jour === veille || p.jour === faits.jour).map((p) => p.idee),
  );
  if (!choix.length) return { posts: [], slack: false, raison: "Pas assez de chiffres dans l'export" };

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
  return { posts, slack };
}
