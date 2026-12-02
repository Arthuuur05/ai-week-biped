import { choisirIdees, IDEES } from "@/lib/idees";
import { rediger } from "@/lib/redaction";
import { ajouterPosts, lireJournee, listerPosts } from "@/lib/stockage";

export const runtime = "nodejs";
export const maxDuration = 60;

// Génère des posts pour une journée déjà importée : soit `nb` idées choisies par l'agent,
// soit une idée précise demandée par biped.
export async function POST(req: Request) {
  const { challenge, jour, nb = 2, idee } = await req.json();
  const journee = await lireJournee(challenge, jour);
  if (!journee) return Response.json({ erreur: "Importe d'abord l'export de ce jour" }, { status: 404 });
  const faits = journee.faits;

  const historique = (await listerPosts({ challenge })).sort((a, b) => a.cree_le.localeCompare(b.cree_le));
  const idees = idee
    ? IDEES.filter((i) => i.id === idee)
    : choisirIdees(faits, Math.min(4, Math.max(1, Number(nb))), historique.map((p) => p.idee));
  if (!idees.length) return Response.json({ erreur: "Idée inconnue" }, { status: 400 });
  const textes = historique.filter((p) => p.statut !== "refuse").map((p) => p.texte);

  try {
    const brouillons = await Promise.all(idees.map((i) => rediger(faits, i, textes)));
    const posts = await ajouterPosts(
      brouillons.map((b) => ({ challenge, jour, numero_jour: faits.numeroJour, idee: b.idee, titre: b.titre, texte: b.texte, texte_ia: b.texte, faits: b.faits })),
    );
    return Response.json({ posts });
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Erreur de rédaction" }, { status: 500 });
  }
}
