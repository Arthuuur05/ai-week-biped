import { ingerer, type Donnees } from "@/lib/ingestion";

export const runtime = "nodejs";
export const maxDuration = 60;

// Branchement direct du back-office biped : au lieu de l'export Excel, leur serveur envoie les mêmes
// données en JSON (onglets Membres, Équipes, Activités, Défis, Quiz, Paliers, Paramètres), aussi souvent
// qu'il veut. Protégé par la clé BIPED_CLE (en-tête « Authorization: Bearer … »), vérifiée par le middleware.
export async function POST(req: Request) {
  const corps = (await req.json().catch(() => null)) as (Partial<Donnees> & { jour?: string; prenoms?: boolean }) | null;
  if (!corps || !Array.isArray(corps.membres) || !Array.isArray(corps.activites))
    return Response.json({ erreur: "Données attendues : membres, equipes, activites, defis, quiz, paliers, params, exporteLe" }, { status: 400 });
  const data: Donnees = {
    exporteLe: corps.exporteLe ?? new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" }),
    params: corps.params ?? {},
    membres: corps.membres,
    equipes: corps.equipes ?? [],
    activites: corps.activites,
    defis: corps.defis ?? [],
    quiz: corps.quiz ?? [],
    paliers: corps.paliers ?? [],
    causes: corps.causes ?? [],
  };
  try {
    const r = await ingerer(data, { jour: corps.jour, avecPrenom: corps.prenoms !== false, lien: new URL(req.url).origin });
    return Response.json({ jour: r.jour, numero_jour: r.numero_jour, posts_proposes: r.proposition.posts.length, slack: r.proposition.slack, raison: r.proposition.raison });
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Données illisibles" }, { status: 400 });
  }
}
