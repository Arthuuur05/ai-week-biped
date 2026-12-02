import { modifierPost, type Statut } from "@/lib/stockage";

export const runtime = "nodejs";

const STATUTS: Statut[] = ["a_valider", "valide", "refuse", "publie"];

// biped modifie le texte, valide ou refuse un post.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const corps = await req.json();
  const champs: Parameters<typeof modifierPost>[1] = {};
  if (typeof corps.titre === "string") champs.titre = corps.titre;
  if (typeof corps.texte === "string") champs.texte = corps.texte;
  if (typeof corps.commentaire === "string") champs.commentaire = corps.commentaire;
  if (corps.statut !== undefined) {
    if (!STATUTS.includes(corps.statut)) return Response.json({ erreur: "Statut inconnu" }, { status: 400 });
    champs.statut = corps.statut;
  }
  try {
    return Response.json(await modifierPost(id, champs, corps.post));
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Erreur" }, { status: 404 });
  }
}
