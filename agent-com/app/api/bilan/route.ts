import { preparerBilan } from "@/lib/proposer";
import { lireJournee, listerPosts } from "@/lib/stockage";

export const runtime = "nodejs";

// Prépare (ou refait) le bilan pour l'entreprise cliente sur une journée importée, et prévient l'équipe sur Slack.
export async function POST(req: Request) {
  const { challenge, jour, faits: faitsNavigateur, type } = await req.json().catch(() => ({}));
  const faits = (await lireJournee(challenge, jour))?.faits ?? (faitsNavigateur?.challenge === challenge ? faitsNavigateur : null);
  if (!faits) return Response.json({ erreur: "Importe d'abord l'export de ce jour" }, { status: 404 });
  try {
    const post = await preparerBilan(faits, await listerPosts({ challenge }), new URL(req.url).origin, type === "fin" ? "fin" : "mi_parcours");
    if (!post) return Response.json({ erreur: "Pas assez de chiffres pour le bilan" }, { status: 400 });
    return Response.json(post);
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Bilan impossible" }, { status: 500 });
  }
}
