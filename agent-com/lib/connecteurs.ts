// Connecteurs sortants, tous facultatifs et gratuits, activés par variables d'environnement :
// - Slack : SLACK_WEBHOOK_URL (webhook entrant d'un canal) pour envoyer un post validé à l'équipe biped ;
// - Email : BREVO_API_KEY + EMAIL_EXPEDITEUR (offre gratuite Brevo, 300 emails/jour) pour les emails perso.

export function connecteurs() {
  return {
    slack: Boolean(process.env.SLACK_WEBHOOK_URL),
    email: Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_EXPEDITEUR),
  };
}

export async function envoyerSlack(titre: string, texte: string, contexte: string) {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) throw new Error("Slack n'est pas configuré (SLACK_WEBHOOK_URL)");
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: `${titre}\n\n${texte}`,
      blocks: [
        { type: "header", text: { type: "plain_text", text: titre.slice(0, 150), emoji: true } },
        { type: "section", text: { type: "mrkdwn", text: texte.slice(0, 2900) } },
        { type: "context", elements: [{ type: "mrkdwn", text: `✅ Post validé dans le Studio biped · ${contexte}` }] },
      ],
    }),
  });
  if (!r.ok) throw new Error(`Slack a refusé l'envoi (${r.status})`);
}

export async function envoyerEmail(a: string, nom: string, sujet: string, corps: string) {
  const cle = process.env.BREVO_API_KEY;
  const de = process.env.EMAIL_EXPEDITEUR;
  if (!cle || !de) throw new Error("L'envoi d'emails n'est pas configuré (BREVO_API_KEY, EMAIL_EXPEDITEUR)");
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "content-type": "application/json", "api-key": cle },
    body: JSON.stringify({
      sender: { email: de, name: process.env.EMAIL_NOM_EXPEDITEUR ?? "biped" },
      to: [{ email: a, name: nom }],
      subject: sujet,
      textContent: corps,
      htmlContent: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0f172a;max-width:560px">${corps
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</div>`,
    }),
  });
  if (!r.ok) throw new Error(`L'envoi a échoué (${r.status}) : ${(await r.text()).slice(0, 200)}`);
}
