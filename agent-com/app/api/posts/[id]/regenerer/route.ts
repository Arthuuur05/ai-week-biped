import { IDEES } from "@/lib/idees";
import { rediger } from "@/lib/redaction";
import { lireJournee, lirePost, listerPosts, modifierPost } from "@/lib/stockage";

export const runtime = "nodejs";
export const maxDuration = 60;

// Nouvelle version d'un post, sur la même idée, différente de la précédente.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await lirePost(id);
  if (!post) return Response.json({ erreur: "Post introuvable" }, { status: 404 });
  const journee = await lireJournee(post.challenge, post.jour);
  const idee = IDEES.find((i) => i.id === post.idee);
  if (!journee || !idee) return Response.json({ erreur: "Faits du jour introuvables : réimporte l'export" }, { status: 404 });
  const autres = (await listerPosts({ challenge: post.challenge })).filter((p) => p.id !== id && p.statut !== "refuse").map((p) => p.texte);
  try {
    const b = await rediger(journee.faits, idee, autres, post.texte);
    return Response.json(await modifierPost(id, { titre: b.titre, texte: b.texte, texte_ia: b.texte, statut: "a_valider", commentaire: null }));
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Erreur de rédaction" }, { status: 500 });
  }
}
