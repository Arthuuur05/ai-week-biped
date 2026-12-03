import { lireExport } from "@/lib/faits";
import { ingerer } from "@/lib/ingestion";

export const runtime = "nodejs";
export const maxDuration = 60;

// Reçoit l'export Excel, calcule les faits du jour, les enregistre, puis l'agent propose
// directement les 2 meilleurs posts et prévient l'équipe sur Slack. Le fichier n'est pas gardé.
export async function POST(req: Request) {
  const form = await req.formData();
  const fichier = form.get("export");
  if (!(fichier instanceof File)) return Response.json({ erreur: "Fichier manquant" }, { status: 400 });
  let data;
  try {
    data = await lireExport(await fichier.arrayBuffer());
  } catch (e) {
    console.error(e);
    return Response.json({ erreur: "Fichier illisible : est-ce bien l'export Excel du challenge ?" }, { status: 400 });
  }
  return Response.json(await ingerer(data, { jour: String(form.get("jour") || ""), avecPrenom: form.get("prenoms") !== "off", fictifs: form.get("prenoms") === "fictifs", lien: new URL(req.url).origin }));
}
