// Boutons « Publier » / « Refuser » des messages Slack. Slack envoie le clic ici ; on vérifie sa
// signature (SLACK_SIGNING_SECRET), on met le post à jour dans le Studio, puis on modifie le
// message Slack pour montrer qui a publié. Sans le secret, tout clic est refusé.
import crypto from "crypto";
import { after } from "next/server";
import { envoyerWebhook, NonConfigure } from "@/lib/connecteurs";
import { lirePost, modifierPost } from "@/lib/stockage";

export const runtime = "nodejs";
export const maxDuration = 30;

type Bloc = { type: string; block_id?: string; [k: string]: unknown };
type Clic = {
  type: string;
  user?: { id: string };
  actions?: { action_id: string; value?: string }[];
  message?: { text?: string; blocks?: Bloc[] };
  response_url?: string;
};

function signatureValide(req: Request, corps: string) {
  const secret = process.env.SLACK_SIGNING_SECRET?.trim();
  const ts = req.headers.get("x-slack-request-timestamp") ?? "";
  const sig = req.headers.get("x-slack-signature") ?? "";
  if (!secret || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 60 * 5) return false; // anti-rejeu
  const attendu = "v0=" + crypto.createHmac("sha256", secret).update(`v0:${ts}:${corps}`).digest("hex");
  return attendu.length === sig.length && crypto.timingSafeEqual(Buffer.from(attendu), Buffer.from(sig));
}

const heure = () => new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

async function repondre(url: string | undefined, corps: unknown) {
  if (!url) return;
  await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) }).catch(() => {});
}

export async function POST(req: Request) {
  const corps = await req.text();
  if (!signatureValide(req, corps)) return new Response("Signature invalide", { status: 401 });
  const payload = new URLSearchParams(corps).get("payload");
  if (!payload) return new Response("", { status: 200 });
  const clic = JSON.parse(payload) as Clic;
  const action = clic.actions?.[0];
  if (clic.type !== "block_actions" || !action?.value || (action.action_id !== "publier" && action.action_id !== "refuser")) return new Response("", { status: 200 });

  const id = action.value;
  const qui = clic.user?.id ? `<@${clic.user.id}>` : "quelqu'un";
  // Slack attend une réponse en moins de 3 secondes : le travail continue juste après.
  after(async () => {
    const post = await lirePost(id).catch(() => null);
    if (!post) return repondre(clic.response_url, { response_type: "ephemeral", replace_original: false, text: "Ce post n'existe plus dans le Studio." });
    if (post.statut === "publie" || post.statut === "refuse")
      return repondre(clic.response_url, { response_type: "ephemeral", replace_original: false, text: `Ce post est déjà ${post.statut === "publie" ? "publié" : "refusé"}.` });

    let note: string;
    if (action.action_id === "publier") {
      // Vers l'appli biped si leur adresse de réception est branchée (WEBHOOK_URL).
      let versAppli = false;
      try {
        await envoyerWebhook("post", [{ type: "post", id: post.id, titre: post.titre, texte: post.texte, idee: post.idee, challenge: post.challenge, jour: post.jour }]);
        versAppli = true;
      } catch (e) {
        if (!(e instanceof NonConfigure)) console.error(e);
      }
      await modifierPost(id, { statut: "publie" });
      note = `✅ *Publié* par ${qui} à ${heure()}${versAppli ? " · envoyé à l'appli biped" : " · marqué publié dans le Studio"}`;
    } else {
      await modifierPost(id, { statut: "refuse", commentaire: "Refusé depuis Slack" });
      note = `❌ Refusé par ${qui} à ${heure()}`;
    }
    // Le message Slack d'origine : on remplace les boutons de ce post par le résultat.
    const blocs = (clic.message?.blocks ?? []).map((b) =>
      b.block_id === `actions-${id}` ? { type: "context", block_id: `fait-${id}`, elements: [{ type: "mrkdwn", text: note }] } : b,
    );
    await repondre(clic.response_url, { replace_original: true, text: clic.message?.text ?? "Posts du jour", blocks: blocs });
  });
  return new Response("", { status: 200 });
}
