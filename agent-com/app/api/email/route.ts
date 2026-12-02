import { envoyerEmail } from "@/lib/connecteurs";

export const runtime = "nodejs";

// Envoie un ou plusieurs emails perso (déclenché par un clic dans le Studio, jamais automatiquement).
export async function POST(req: Request) {
  const { emails } = await req.json().catch(() => ({}));
  if (!Array.isArray(emails) || !emails.length) return Response.json({ erreur: "Aucun email" }, { status: 400 });
  const resultats: { a: string; ok: boolean; erreur?: string }[] = [];
  for (const e of emails.slice(0, 100)) {
    try {
      await envoyerEmail(String(e.email), String(e.pour), String(e.sujet), String(e.corps));
      resultats.push({ a: String(e.email), ok: true });
    } catch (x) {
      resultats.push({ a: String(e.email), ok: false, erreur: x instanceof Error ? x.message : "Erreur" });
    }
  }
  return Response.json({ resultats }, { status: resultats.some((r) => r.ok) ? 200 : 500 });
}
