import { envoyerSlack } from "@/lib/connecteurs";

export const runtime = "nodejs";

// Envoie un post validé dans le canal Slack de l'équipe biped.
export async function POST(req: Request) {
  const { titre, texte, contexte } = await req.json().catch(() => ({}));
  if (!titre || !texte) return Response.json({ erreur: "Post incomplet" }, { status: 400 });
  try {
    await envoyerSlack(String(titre), String(texte), String(contexte ?? ""));
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ erreur: e instanceof Error ? e.message : "Envoi impossible" }, { status: 500 });
  }
}
