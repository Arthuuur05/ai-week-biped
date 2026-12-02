import { iaDisponible } from "@/lib/redaction";
import { connecteurs } from "@/lib/connecteurs";
import { listerJournees, listerPosts, modeStockage } from "@/lib/stockage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [journees, posts] = await Promise.all([listerJournees(), listerPosts()]);
    return Response.json({ journees, posts, stockage: modeStockage(), ia: iaDisponible(), connecteurs: connecteurs() });
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Erreur", stockage: modeStockage(), ia: iaDisponible() }, { status: 500 });
  }
}
