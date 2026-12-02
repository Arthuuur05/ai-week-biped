import type { StatsEmail } from "@/lib/emailHtml";
import { NonConfigure, envoyerEmail, envoyerPush, envoyerSlack, envoyerWebhook, synchroniserHubspot, type Canal } from "@/lib/connecteurs";

export const runtime = "nodejs";

// Point d'envoi unique du Studio : un clic dans l'interface = un envoi, jamais rien d'automatique.
// En mode démo, le navigateur passe « redirection » (emails) et son canal push : rien ne part vers les participants.
type Corps = { canal?: Canal; elements?: Record<string, unknown>[]; options?: { topic?: string; redirection?: string; evenement?: string } };
const s = (v: unknown) => String(v ?? "");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const { canal, elements, options = {} } = ((await req.json().catch(() => ({}))) ?? {}) as Corps;
  if (!canal || !Array.isArray(elements) || !elements.length) return Response.json({ erreur: "Rien à envoyer" }, { status: 400 });
  const resultats: { ok: boolean; erreur?: string }[] = [];
  const un = async (f: () => Promise<unknown>) => {
    try { await f(); resultats.push({ ok: true }); }
    catch (e) { if (e instanceof NonConfigure) throw e; resultats.push({ ok: false, erreur: e instanceof Error ? e.message : "Erreur" }); }
  };
  try {
    if (canal === "push") {
      for (const e of elements.slice(0, 30)) await un(() => envoyerPush(s(options.topic), s(e.titre), s(e.message)));
    } else if (canal === "email") {
      const redir = options.redirection && EMAIL.test(options.redirection) ? options.redirection : "";
      for (const e of elements.slice(0, 100)) {
        const a = redir || s(e.email);
        if (!EMAIL.test(a)) { resultats.push({ ok: false, erreur: "Adresse absente" }); continue; }
        await un(() => envoyerEmail(a, s(e.pour), redir ? `[Démo · pour ${s(e.pour)}] ${s(e.sujet)}` : s(e.sujet), s(e.corps), s(e.pied) || undefined, (e.stats as StatsEmail) ?? null));
      }
    } else if (canal === "slack") {
      for (const e of elements.slice(0, 10)) await un(() => envoyerSlack(s(e.titre), s(e.texte), s(e.contexte)));
    } else if (canal === "hubspot") {
      const contacts = elements.slice(0, 100).filter((e) => EMAIL.test(s(e.email))).map((e) => ({ email: s(e.email), prenom: s(e.prenom), note: s(e.note) }));
      await un(() => synchroniserHubspot(contacts));
    } else if (canal === "webhook") {
      await un(() => envoyerWebhook(s(options.evenement) || "studio", elements.slice(0, 500)));
    } else {
      return Response.json({ erreur: "Canal inconnu" }, { status: 400 });
    }
  } catch (e) {
    return Response.json({ nonConfigure: true, erreur: e instanceof Error ? e.message : "Non branché" }, { status: 409 });
  }
  const ok = resultats.filter((r) => r.ok).length;
  return Response.json({ ok, resultats, erreur: ok ? undefined : resultats[0]?.erreur }, { status: ok ? 200 : 502 });
}
