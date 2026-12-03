import { proposerPosts } from "@/lib/proposer";
import { lireJournee } from "@/lib/stockage";

export const runtime = "nodejs";
export const maxDuration = 60;

// Relance l'agent sur une journée déjà importée (journée sans posts, ou plus tard lecture
// automatique de la base biped plusieurs fois par jour).
export async function POST(req: Request) {
  const { challenge, jour, faits: faitsNavigateur } = await req.json().catch(() => ({}));
  const faits = (await lireJournee(challenge, jour))?.faits ?? (faitsNavigateur?.challenge === challenge ? faitsNavigateur : null);
  if (!faits) return Response.json({ erreur: "Importe d'abord l'export de ce jour" }, { status: 404 });
  try {
    return Response.json(await proposerPosts(faits, new URL(req.url).origin));
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Rédaction impossible" }, { status: 500 });
  }
}
