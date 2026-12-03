// Connecteurs sortants, tous gratuits, activés par variables d'environnement (jamais dans le code) :
// - Push téléphone : ntfy (aucun compte, il suffit d'un nom de canal) ; NTFY_SERVEUR pour un serveur privé ;
// - Slack : SLACK_WEBHOOK_URL (webhook entrant d'un canal) ;
// - Email : BREVO_API_KEY + EMAIL_EXPEDITEUR (offre gratuite Brevo, 300 emails/jour) ;
// - HubSpot : HUBSPOT_TOKEN (appli privée du CRM gratuit, droits contacts + notes) ;
// - Webhook : WEBHOOK_URL (+ WEBHOOK_SECRET) pour pousser vers la base de données ou l'appli du client.

import { emailHtml, type StatsEmail } from "./emailHtml";
import { AGENT, SIGNATURE } from "./marque";

export type Canal = "push" | "slack" | "email" | "hubspot" | "webhook";

export function connecteurs() {
  return {
    push: true,
    slack: Boolean(process.env.SLACK_WEBHOOK_URL),
    email: Boolean(process.env.RESEND_API_KEY || (process.env.BREVO_API_KEY && process.env.EMAIL_EXPEDITEUR)),
    hubspot: Boolean(process.env.HUBSPOT_TOKEN),
    webhook: Boolean(process.env.WEBHOOK_URL),
    base: Boolean(process.env.SUPABASE_URL || process.env.POSTGRES_URL),
  };
}

export class NonConfigure extends Error {}

// fetch avec un message clair quand le service ne répond pas.
async function appeler(service: string, url: string, init: RequestInit) {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  } catch {
    throw new Error(`${service} ne répond pas`);
  }
}

const echapper = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// --- Push téléphone (ntfy) ---------------------------------------------------------

export function canalValide(topic: string) {
  return /^[A-Za-z0-9_-]{6,64}$/.test(topic);
}

export async function envoyerPush(topic: string, titre: string, message: string, priorite = 4) {
  const t = topic || process.env.NTFY_TOPIC || "";
  if (!canalValide(t)) throw new Error("Nom de canal push invalide");
  const r = await appeler("Le service de push", process.env.NTFY_SERVEUR ?? "https://ntfy.sh", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ topic: t, title: titre.slice(0, 120), message: message.slice(0, 1000), priority: priorite, tags: ["biped"] }),
  });
  if (!r.ok) throw new Error(`Le push a été refusé (${r.status})`);
}

// --- Slack ----------------------------------------------------------------------------

export async function envoyerSlack(titre: string, texte: string, contexte: string) {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) throw new NonConfigure("Slack n'est pas encore branché");
  const r = await appeler("Slack", url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: `${titre}\n\n${texte}`,
      blocks: [
        { type: "header", text: { type: "plain_text", text: titre.slice(0, 150), emoji: true } },
        { type: "section", text: { type: "mrkdwn", text: texte.slice(0, 2900) } },
        { type: "context", elements: [{ type: "mrkdwn", text: `✅ Validé par l'équipe · ${contexte} · ${SIGNATURE}` }] },
      ],
    }),
  });
  if (!r.ok) throw new Error(`Slack a refusé l'envoi (${r.status})`);
}

// Alerte à l'équipe biped : de nouveaux posts attendent leur validation. Chaque post a son bouton
// « Publier » : le clic arrive sur /api/slack (signé par Slack) et passe le post en « Publié ».
// Rien n'est publié sans ce clic humain.
export async function annoncerPropositions(
  posts: { id: string; titre: string; texte: string; raison: string }[],
  contexte: string,
  lien?: string,
) {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url || !posts.length) return false;
  const titre = posts.length > 1 ? `✦ ${posts.length} posts prêts à publier` : "✦ 1 post prêt à publier";
  const blocks: unknown[] = [
    { type: "header", text: { type: "plain_text", text: titre, emoji: true } },
    { type: "context", elements: [{ type: "mrkdwn", text: `${contexte} · choisis par ${AGENT} parmi toutes les idées du jour` }] },
  ];
  posts.forEach((p, i) => {
    blocks.push({ type: "divider" });
    blocks.push({ type: "section", block_id: `post-${p.id}`, text: { type: "mrkdwn", text: `*${i + 1}. ${p.titre}*\n_Pourquoi : ${p.raison}_\n\n${p.texte}`.slice(0, 2900) } });
    blocks.push({
      type: "actions",
      block_id: `actions-${p.id}`,
      elements: [
        {
          type: "button", action_id: "publier", value: p.id, style: "primary",
          text: { type: "plain_text", text: "✅ Publier", emoji: true },
          confirm: {
            title: { type: "plain_text", text: "Publier ce post ?" },
            text: { type: "mrkdwn", text: `« ${p.titre.slice(0, 120)} » sera publié et marqué publié dans le Studio.` },
            confirm: { type: "plain_text", text: "Publier" },
            deny: { type: "plain_text", text: "Annuler" },
          },
        },
        { type: "button", action_id: "refuser", value: p.id, text: { type: "plain_text", text: "Refuser", emoji: true } },
        ...(lien ? [{ type: "button", action_id: "ouvrir", text: { type: "plain_text", text: "Modifier dans le Studio", emoji: true }, url: lien }] : []),
      ],
    });
  });
  blocks.push({ type: "context", elements: [{ type: "mrkdwn", text: "🛡️ Rien n'est publié sans un clic sur « Publier »." }] });
  const r = await appeler("Slack", url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: titre, blocks }),
  });
  if (!r.ok) throw new Error(`Slack a refusé l'envoi (${r.status})`);
  return true;
}

// Alerte à l'équipe biped : le bilan pour l'entreprise cliente (mi-parcours ou fin) est prêt.
// Il reste à le relire dans le Studio avant de l'envoyer : rien ne part tout seul.
export async function annoncerBilan(
  b: { titre: string; sujet: string; indicateurs: { valeur: string; libelle: string }[]; points_forts: string[]; kit: number },
  contexte: string,
  lien?: string,
) {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) return false;
  const titre = `📊 ${b.titre} prêt pour l'entreprise cliente`;
  const blocks: unknown[] = [
    { type: "header", text: { type: "plain_text", text: titre, emoji: true } },
    { type: "context", elements: [{ type: "mrkdwn", text: `${contexte} · préparé par ${AGENT}` }] },
    { type: "section", text: { type: "mrkdwn", text: `*${b.sujet}*\n\n${b.indicateurs.slice(0, 4).map((i) => `• *${i.valeur}* ${i.libelle}`).join("\n")}` } },
    ...(b.points_forts.length ? [{ type: "section", text: { type: "mrkdwn", text: `*Ce qui marche*\n${b.points_forts.slice(0, 3).map((p) => `• ${p}`).join("\n")}` } }] : []),
    { type: "context", elements: [{ type: "mrkdwn", text: `🎁 + ${b.kit} visuel${b.kit > 1 ? "s" : ""} prêt${b.kit > 1 ? "s" : ""} à poster dans le canal interne du client` }] },
    ...(lien ? [{ type: "actions", elements: [{ type: "button", style: "primary", action_id: "ouvrir", text: { type: "plain_text", text: "Relire le bilan", emoji: true }, url: lien }] }] : []),
    { type: "context", elements: [{ type: "mrkdwn", text: "🛡️ À relire et valider par l'équipe biped avant tout envoi au client." }] },
  ];
  const r = await appeler("Slack", url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: titre, blocks }) });
  if (!r.ok) throw new Error(`Slack a refusé l'envoi (${r.status})`);
  return true;
}

// --- Email (Brevo) ----------------------------------------------------------------


// Resend (gratuit, sans vérification) : sans domaine vérifié, il n'envoie qu'à l'adresse du compte, parfait pour la démo.
async function envoyerResend(cle: string, a: string, sujet: string, corps: string, pied: string, stats?: StatsEmail | null) {
  const nom = process.env.EMAIL_NOM_EXPEDITEUR ?? "biped";
  const r = await appeler("Resend", "https://api.resend.com/emails", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${cle}` },
    body: JSON.stringify({ from: `${nom} <${process.env.RESEND_EXPEDITEUR ?? "onboarding@resend.dev"}>`, to: [a], subject: sujet, text: corps, html: emailHtml(sujet, corps, pied, stats) }),
  });
  if (!r.ok) throw new Error(`L'envoi a échoué (${r.status}) : ${(await r.text()).slice(0, 200)}`);
}

export async function envoyerEmail(a: string, nom: string, sujet: string, corps: string, pied = `Préparé par ${SIGNATURE}`, stats?: StatsEmail | null) {
  if (process.env.RESEND_API_KEY) return envoyerResend(process.env.RESEND_API_KEY.trim().replace(/^["']|["']$/g, ""), a, sujet, corps, pied, stats);
  const cle = process.env.BREVO_API_KEY?.trim();
  const de = process.env.EMAIL_EXPEDITEUR;
  if (!cle || !de) throw new NonConfigure("L'envoi d'emails n'est pas encore branché");
  const r = await appeler("Brevo", "https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "content-type": "application/json", "api-key": cle },
    body: JSON.stringify({
      sender: { email: de, name: process.env.EMAIL_NOM_EXPEDITEUR ?? "biped" },
      to: [{ email: a, name: nom }],
      subject: sujet,
      textContent: corps,
      htmlContent: emailHtml(sujet, corps, pied, stats),
    }),
  });
  if (!r.ok) throw new Error(`L'envoi a échoué (${r.status}) : ${(await r.text()).slice(0, 200)}`);
}

// --- HubSpot (CRM gratuit) ----------------------------------------------------------

type ContactHubspot = { email: string; prenom: string; note: string };

export async function synchroniserHubspot(contacts: ContactHubspot[]) {
  const token = process.env.HUBSPOT_TOKEN;
  if (!token) throw new NonConfigure("HubSpot n'est pas encore branché");
  const h = { "content-type": "application/json", authorization: `Bearer ${token}` };
  const api = "https://api.hubapi.com/crm/v3/objects";
  const r = await appeler("HubSpot", `${api}/contacts/batch/upsert`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ inputs: contacts.map((c) => ({ idProperty: "email", id: c.email, properties: { email: c.email, firstname: c.prenom } })) }),
  });
  if (!r.ok) throw new Error(`HubSpot a refusé les contacts (${r.status}) : ${(await r.text()).slice(0, 200)}`);
  const j = (await r.json()) as { results?: { id: string; properties?: { email?: string } }[] };
  const ids = new Map((j.results ?? []).map((x) => [String(x.properties?.email ?? "").toLowerCase(), x.id]));
  const notes = contacts.filter((c) => ids.has(c.email.toLowerCase())).map((c) => ({
    properties: { hs_timestamp: new Date().toISOString(), hs_note_body: c.note },
    associations: [{ to: { id: ids.get(c.email.toLowerCase()) }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 202 }] }],
  }));
  if (notes.length) {
    const n = await appeler("HubSpot", `${api}/notes/batch/create`, { method: "POST", headers: h, body: JSON.stringify({ inputs: notes }) });
    if (!n.ok) throw new Error(`Contacts créés, mais HubSpot a refusé les notes (${n.status})`);
  }
  return ids.size;
}

// --- Webhook (base de données ou appli du client) ---------------------------------

export async function envoyerWebhook(evenement: string, elements: unknown[]) {
  const url = process.env.WEBHOOK_URL;
  if (!url) throw new NonConfigure("Le webhook n'est pas encore branché");
  const h: Record<string, string> = { "content-type": "application/json" };
  if (process.env.WEBHOOK_SECRET) h["x-biped-secret"] = process.env.WEBHOOK_SECRET;
  const r = await appeler("Le webhook", url, { method: "POST", headers: h, body: JSON.stringify({ source: "echo-agence-foulee", evenement, envoye_le: new Date().toISOString(), elements }) });
  if (!r.ok) throw new Error(`Le webhook a répondu ${r.status}`);
}
