import { calculerFaits, lireExport } from "@/lib/faits";
import { choisirIdees } from "@/lib/idees";
import { iaDisponible, rediger } from "@/lib/redaction";
import { ajouterPosts, listerPosts } from "@/lib/stockage";

export const runtime = "nodejs";
export const maxDuration = 60;

// Reçoit l'export Excel, calcule les faits du jour, choisit des idées pas encore utilisées
// et fait rédiger les posts. Le fichier n'est pas stocké ; seuls les posts le sont.
export async function POST(req: Request) {
  const form = await req.formData();
  const fichier = form.get("export");
  const jour = String(form.get("jour") || new Date().toISOString().slice(0, 10));
  const nb = Math.min(4, Math.max(1, Number(form.get("nb") || 2)));
  if (!(fichier instanceof File)) return Response.json({ erreur: "Fichier manquant" }, { status: 400 });

  let faits;
  try {
    const data = await lireExport(await fichier.arrayBuffer());
    faits = calculerFaits(data, jour, { avecPrenom: form.get("prenoms") === "on" });
  } catch {
    return Response.json({ erreur: "Fichier illisible : est-ce bien l'export Excel du challenge ?" }, { status: 400 });
  }

  const historique = await listerPosts({ challenge: faits.challenge });
  const ordre = [...historique].sort((a, b) => a.cree_le.localeCompare(b.cree_le));
  const forcer = form.get("mi_parcours") === "on" ? ["bilan_mi_parcours"] : [];
  const idees = choisirIdees(faits, nb, ordre.map((p) => p.idee), forcer);
  const textes = ordre.filter((p) => p.statut !== "refuse").map((p) => p.texte);

  try {
    const brouillons = await Promise.all(idees.map((i) => rediger(faits, i, textes)));
    const posts = await ajouterPosts(
      brouillons.map((b) => ({
        challenge: faits.challenge,
        jour: faits.jour,
        numero_jour: faits.numeroJour,
        idee: b.idee,
        titre: b.titre,
        texte: b.texte,
        texte_ia: b.texte,
        faits: b.faits,
      })),
    );
    return Response.json({ faits, posts, ia: iaDisponible() });
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Erreur de rédaction" }, { status: 500 });
  }
}
