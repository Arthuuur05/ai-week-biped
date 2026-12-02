import { IDEES } from "@/lib/idees";
import { rediger } from "@/lib/redaction";
import type { FaitsDuJour } from "@/lib/faits";
import { lireJournee, lirePost, listerPosts, modifierPost, type Post } from "@/lib/stockage";

export const runtime = "nodejs";
export const maxDuration = 60;

// Nouvelle version d'un post, sur la même idée, différente de la précédente.
// Sans base de données, le navigateur renvoie le post et les faits que le serveur a pu oublier.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const corps = await req.json().catch(() => ({}));
  const post = (await lirePost(id)) ?? (corps.post?.id === id ? (corps.post as Post) : null);
  if (!post) return Response.json({ erreur: "Post introuvable" }, { status: 404 });
  const faits = (await lireJournee(post.challenge, post.jour))?.faits ?? (corps.faits?.challenge === post.challenge ? (corps.faits as FaitsDuJour) : null);
  const idee = IDEES.find((i) => i.id === post.idee);
  if (!faits || !idee) return Response.json({ erreur: "Faits du jour introuvables : réimporte l'export" }, { status: 404 });
  const autres = (await listerPosts({ challenge: post.challenge })).filter((p) => p.id !== id && p.statut !== "refuse").map((p) => p.texte);
  try {
    const b = await rediger(faits, idee, autres, post.texte);
    return Response.json(await modifierPost(id, { titre: b.titre, texte: b.texte, texte_ia: b.texte, statut: "a_valider", commentaire: null }, post));
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Erreur de rédaction" }, { status: 500 });
  }
}
