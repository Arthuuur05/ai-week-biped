// Connecteurs sortants, tous gratuits, activés par variables d'environnement (jamais dans le code) :
// - Push téléphone : ntfy (aucun compte, il suffit d'un nom de canal) ; NTFY_SERVEUR pour un serveur privé ;
// - Slack : SLACK_WEBHOOK_URL (webhook entrant d'un canal) ;
// - Email : BREVO_API_KEY + EMAIL_EXPEDITEUR (offre gratuite Brevo, 300 emails/jour) ;
// - HubSpot : HUBSPOT_TOKEN (appli privée du CRM gratuit, droits contacts + notes) ;
// - Webhook : WEBHOOK_URL (+ WEBHOOK_SECRET) pour pousser vers la base de données ou l'appli du client.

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
        { type: "context", elements: [{ type: "mrkdwn", text: `✅ Validé dans le Studio biped · ${contexte}` }] },
      ],
    }),
  });
  if (!r.ok) throw new Error(`Slack a refusé l'envoi (${r.status})`);
}

// --- Email (Brevo) ----------------------------------------------------------------

export function emailHtml(sujet: string, corps: string, pied: string) {
  const paragraphes = echapper(corps).split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px">${p.replace(/\n/g, "<br>")}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#eef0f7;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:#050816;background-image:linear-gradient(135deg,#050816,#2a1a7a);padding:28px 32px">
<div style="color:#a89cf7;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase">biped · challenge</div>
<div style="color:#ffffff;font-size:22px;font-weight:800;line-height:1.25;margin-top:8px">${echapper(sujet)}</div>
</td></tr>
<tr><td style="padding:28px 32px 12px;color:#0f172a;font-size:16px;line-height:1.6">${paragraphes}</td></tr>
<tr><td style="padding:0 32px 28px"><div style="height:4px;border-radius:4px;background:linear-gradient(90deg,#6650d8,#22a447)"></div></td></tr>
<tr><td style="padding:0 32px 28px;color:#64748b;font-size:12px">${echapper(pied)}</td></tr>
</table></td></tr></table></body></html>`;
}

// Resend (gratuit, sans vérification) : sans domaine vérifié, il n'envoie qu'à l'adresse du compte, parfait pour la démo.
async function envoyerResend(cle: string, a: string, sujet: string, corps: string, pied: string) {
  const nom = process.env.EMAIL_NOM_EXPEDITEUR ?? "biped";
  const r = await appeler("Resend", "https://api.resend.com/emails", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${cle}` },
    body: JSON.stringify({ from: `${nom} <${process.env.RESEND_EXPEDITEUR ?? "onboarding@resend.dev"}>`, to: [a], subject: sujet, text: corps, html: emailHtml(sujet, corps, pied) }),
  });
  if (!r.ok) throw new Error(`L'envoi a échoué (${r.status}) : ${(await r.text()).slice(0, 200)}`);
}

export async function envoyerEmail(a: string, nom: string, sujet: string, corps: string, pied = "Envoyé depuis le Studio biped") {
  if (process.env.RESEND_API_KEY) return envoyerResend(process.env.RESEND_API_KEY.trim().replace(/^["']|["']$/g, ""), a, sujet, corps, pied);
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
      htmlContent: emailHtml(sujet, corps, pied),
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
  const r = await appeler("Le webhook", url, { method: "POST", headers: h, body: JSON.stringify({ source: "studio-biped", evenement, envoye_le: new Date().toISOString(), elements }) });
  if (!r.ok) throw new Error(`Le webhook a répondu ${r.status}`);
}
