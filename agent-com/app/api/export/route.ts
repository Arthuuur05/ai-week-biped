import { calculerFaits, jourDe, lireExport } from "@/lib/faits";
import { proposerPosts } from "@/lib/proposer";
import { enregistrerJournee } from "@/lib/stockage";

export const runtime = "nodejs";
export const maxDuration = 60;

// Reçoit l'export Excel, calcule les faits du jour, les enregistre, puis l'agent propose
// directement les 2 meilleurs posts et prévient l'équipe sur Slack. Le fichier n'est pas gardé.
export async function POST(req: Request) {
  const form = await req.formData();
  const fichier = form.get("export");
  if (!(fichier instanceof File)) return Response.json({ erreur: "Fichier manquant" }, { status: 400 });
  let journee;
  try {
    const data = await lireExport(await fichier.arrayBuffer());
    // Par défaut, le jour est celui où l'export a été généré.
    const jour = String(form.get("jour") || jourDe(data.exporteLe) || new Date().toISOString().slice(0, 10));
    const faits = calculerFaits(data, jour, { avecPrenom: form.get("prenoms") !== "off" });
    journee = await enregistrerJournee(faits);
  } catch (e) {
    console.error(e);
    return Response.json({ erreur: "Fichier illisible : est-ce bien l'export Excel du challenge ?" }, { status: 400 });
  }
  try {
    const proposition = await proposerPosts(journee.faits, new URL(req.url).origin);
    return Response.json({ ...journee, proposition });
  } catch (e) {
    console.error(e);
    return Response.json({ ...journee, proposition: { posts: [], slack: false, raison: e instanceof Error ? e.message : "Rédaction impossible" } });
  }
}
