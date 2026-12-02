import { calculerFaits, lireExport } from "@/lib/faits";

export const runtime = "nodejs";

// Reçoit l'export Excel du back-office et renvoie les faits du jour. Le fichier n'est pas stocké.
export async function POST(req: Request) {
  const form = await req.formData();
  const fichier = form.get("export");
  const jour = String(form.get("jour") || new Date().toISOString().slice(0, 10));
  if (!(fichier instanceof File)) return Response.json({ erreur: "Fichier manquant" }, { status: 400 });
  try {
    const data = await lireExport(await fichier.arrayBuffer());
    return Response.json(calculerFaits(data, jour, { avecPrenom: form.get("prenoms") === "on" }));
  } catch {
    return Response.json({ erreur: "Fichier illisible : est-ce bien l'export Excel du challenge ?" }, { status: 400 });
  }
}
