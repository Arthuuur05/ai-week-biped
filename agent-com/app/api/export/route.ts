import { calculerFaits, jourDe, lireExport } from "@/lib/faits";
import { enregistrerJournee } from "@/lib/stockage";

export const runtime = "nodejs";

// Reçoit l'export Excel, calcule les faits du jour et les enregistre. Le fichier lui-même n'est pas gardé.
export async function POST(req: Request) {
  const form = await req.formData();
  const fichier = form.get("export");
  if (!(fichier instanceof File)) return Response.json({ erreur: "Fichier manquant" }, { status: 400 });
  try {
    const data = await lireExport(await fichier.arrayBuffer());
    // Par défaut, le jour est celui où l'export a été généré.
    const jour = String(form.get("jour") || jourDe(data.exporteLe) || new Date().toISOString().slice(0, 10));
    const faits = calculerFaits(data, jour, { avecPrenom: form.get("prenoms") !== "off" });
    return Response.json(await enregistrerJournee(faits));
  } catch (e) {
    console.error(e);
    return Response.json({ erreur: "Fichier illisible : est-ce bien l'export Excel du challenge ?" }, { status: 400 });
  }
}
