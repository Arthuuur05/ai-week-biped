// Gabarit HTML des emails perso, aux couleurs biped. Compatible messageries (tableaux + styles en ligne).
// Utilisé à l'envoi (serveur) et pour l'aperçu dans le Studio : ce que tu vois est ce qui part.

export type StatsEmail = {
  emoji: string;
  etiquette: string;
  points: number;
  points_jour: number;
  pas: number;
  rang: number;
  participants: number;
  equipe: string;
  rang_equipe: number;
  nb_equipes: number;
  prochain_palier?: string;
  points_prochain?: number;
  cause?: string;
  jours_restants?: number;
  jour?: number;
  duree?: number;
};

const e = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v: number) => Math.round(v).toLocaleString("fr-FR").replace(/ | /g, " ");
const ordinal = (r: number) => (r === 1 ? "1er" : `${r}e`);
const POLICE = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function tuile(valeur: string, libelle: string, accent = "#2a1a7a") {
  return `<td width="33%" style="padding:0 5px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f3ff;border-radius:16px">
<tr><td align="center" style="padding:16px 6px 4px;font:800 26px/1.1 ${POLICE};color:${accent};letter-spacing:-.02em">${valeur}</td></tr>
<tr><td align="center" style="padding:0 6px 14px;font:700 10px/1.3 ${POLICE};color:#64748b;text-transform:uppercase;letter-spacing:.1em">${libelle}</td></tr></table></td>`;
}

export function emailHtml(sujet: string, corps: string, pied: string, s?: StatsEmail | null) {
  const paragraphes = e(corps).split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px">${p.replace(/\n/g, "<br>")}</p>`).join("");
  const jour = s?.jour && s?.duree ? `JOUR ${s.jour}/${s.duree}` : "CHALLENGE";

  const tuiles = !s ? "" : s.points > 0
    ? `<tr><td style="padding:24px 27px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
${tuile(n(s.points), "points")}${tuile(`${ordinal(s.rang)}<span style="font-size:14px;color:#94a3b8;font-weight:700">/${s.participants}</span>`, "au classement")}${tuile(n(s.pas), "pas", "#16823a")}
</tr></table></td></tr>`
    : `<tr><td style="padding:24px 32px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f3ff;border-radius:16px"><tr>
<td style="padding:18px 20px;font:700 15px/1.45 ${POLICE};color:#2a1a7a">🎯 Ton premier objectif : <span style="color:#16823a">15 minutes</span> de marche, de vélo ou de yoga. C'est tout.</td></tr></table></td></tr>`;

  const pct = s?.prochain_palier && s.points_prochain !== undefined ? Math.max(6, Math.min(97, Math.round((s.points / Math.max(1, s.points + s.points_prochain)) * 100))) : 0;
  const palier = !pct || !s ? "" : `<tr><td style="padding:18px 32px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font:700 13px/1.4 ${POLICE};color:#0f172a">🚀 Prochain palier : ${e(s.prochain_palier)}</td>
<td align="right" style="font:800 13px/1.4 ${POLICE};color:#6650d8">plus que ${n(s.points_prochain ?? 0)} pts</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;background:#ece9fe;border-radius:999px"><tr>
<td width="${pct}%" style="height:12px;border-radius:999px;background:#6650d8;background-image:linear-gradient(90deg,#6650d8,#22a447);font-size:0;line-height:0">&nbsp;</td><td style="font-size:0;line-height:0">&nbsp;</td></tr></table></td></tr>`;

  const equipe = !s ? "" : `<tr><td style="padding:4px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;border-radius:14px;border-left:4px solid #22a447"><tr>
<td style="padding:14px 16px;font:600 14px/1.45 ${POLICE};color:#14532d">${s.rang_equipe === 1 ? "🏆" : "🔥"} Ton équipe <b>${e(s.equipe)}</b> est <b>${s.rang_equipe === 1 ? "en tête" : `${ordinal(s.rang_equipe)} sur ${s.nb_equipes}`}</b>${s.points_jour > 0 ? ` · tu as marqué <b>${n(s.points_jour)} pts</b> aujourd'hui` : ""}</td></tr></table></td></tr>`;

  const cause = !s?.cause ? "" : `<tr><td style="padding:20px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#050816;border-radius:14px"><tr>
<td style="padding:14px 18px;font:600 13px/1.45 ${POLICE};color:#e2e8f0">💜 Chaque point compte pour <b style="color:#ffffff">${e(s.cause)}</b></td>
${s.jours_restants ? `<td align="right" style="padding:14px 18px;font:800 13px/1 ${POLICE};color:#a89cf7;white-space:nowrap">J-${s.jours_restants}</td>` : ""}</tr></table></td></tr>`;

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(sujet)}</title></head>
<body style="margin:0;padding:0;background:#eef0f7">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0f7"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 12px 40px -18px rgba(15,23,42,.35)">
<tr><td bgcolor="#1a1257" style="background:#1a1257;background-image:linear-gradient(135deg,#050816 0%,#2a1a7a 58%,#6650d8 100%);padding:26px 32px 30px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font:800 italic 24px/1 ${POLICE};color:#ffffff;letter-spacing:-.03em">biped</td>
<td align="right"><span style="display:inline-block;padding:5px 11px;border:1px solid rgba(255,255,255,.28);border-radius:999px;font:700 10px/1 ${POLICE};color:#ffffff;letter-spacing:.1em">${jour}</span></td></tr></table>
${s ? `<div style="margin-top:26px"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:rgba(168,156,247,.18);font:800 11px/1 ${POLICE};color:#c4b5fd;letter-spacing:.12em;text-transform:uppercase">${s.emoji} ${e(s.etiquette)}</span></div>` : ""}
<div style="margin-top:14px;font:800 27px/1.2 ${POLICE};color:#ffffff;letter-spacing:-.02em">${e(sujet)}</div>
</td></tr>
${tuiles}${palier}
<tr><td style="padding:24px 32px 4px;font:400 16px/1.62 ${POLICE};color:#0f172a">${paragraphes}</td></tr>
${equipe}${cause}
<tr><td style="padding:26px 32px 0"><div style="height:4px;border-radius:4px;background:#6650d8;background-image:linear-gradient(90deg,#6650d8,#22a447)"></div></td></tr>
<tr><td style="padding:16px 32px 28px;font:400 12px/1.5 ${POLICE};color:#94a3b8">${e(pied)}<br>Tu reçois cet email parce que tu participes au challenge biped.</td></tr>
</table></td></tr></table></body></html>`;
}
