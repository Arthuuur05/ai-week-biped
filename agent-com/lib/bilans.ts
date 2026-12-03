// Bilan pour l'entreprise cliente (la personne qui a acheté le challenge) : à mi-parcours
// (jour 6 d'un challenge de 12 jours) puis à la fin. C'est l'outil de fidélisation : montrer
// au client, pendant le challenge, que ses équipes bougent vraiment.
// Uniquement des chiffres agrégés, jamais un nom de participant. Tout vient des faits calculés
// par le code ; rien n'est envoyé sans validation de l'équipe biped.
import type { Fait, FaitsDuJour } from "./faits";
import { sportFr } from "./modeles";
import type { Visuel } from "./visuels";

export type TypeBilan = "mi_parcours" | "fin";
export type Indicateur = { valeur: string; libelle: string };
export type BilanClient = {
  type: TypeBilan;
  titre: string; // ex. « Bilan à mi-parcours »
  sujet: string;
  corps: string; // texte brut de l'email, prêt à relire
  indicateurs: Indicateur[];
  points_forts: string[];
  a_suivre: string[];
  jour: number;
  duree: number;
};

export const jourMiParcours = (f: Pick<FaitsDuJour, "dureeJours">) => Math.max(1, Math.ceil(f.dureeJours / 2));
// Le bilan à proposer pour ce jour : mi-parcours dès la moitié, bilan de fin le dernier jour.
export const bilanDuJour = (f: FaitsDuJour): TypeBilan | null =>
  f.numeroJour >= f.dureeJours ? "fin" : f.numeroJour >= jourMiParcours(f) ? "mi_parcours" : null;

type C = Record<string, string | number>;
const n = (v: unknown) => Math.round(Number(v ?? 0)).toLocaleString("fr-FR");
const pl = (v: unknown, mot: string, pluriel = mot + "s") => `${n(v)} ${Number(v) > 1 ? pluriel : mot}`;

export function bilanClient(f: FaitsDuJour, type: TypeBilan = bilanDuJour(f) ?? "mi_parcours"): BilanClient | null {
  const c = (id: string) => (f.faits.find((x: Fait) => x.id === id)?.chiffres as C | undefined) ?? null;
  const cumul = c("cumul_challenge");
  if (!cumul) return null;
  const k = c("classement");
  const cause = c("compte_a_rebours");
  const quiz = c("quiz");
  const sport = c("sport_original");
  const zero = f.faits.filter((x) => x.id === "membres_a_zero").reduce((s, x) => s + Number((x.chiffres as C).membres_a_zero ?? 0), 0);

  const inscrits = Number(cumul.participants) || 0;
  const actifs = Number(cumul.participants_actifs) || 0;
  const taux = inscrits ? Math.round((actifs / inscrits) * 100) : 0;
  const minutes = Number(cumul.minutes_total) || 0;
  const heures = Math.round(minutes / 60);
  const parActif = actifs ? Math.round(minutes / actifs) : 0;
  const restants = Number(cause?.jours_restants ?? Math.max(0, f.dureeJours - f.numeroJour));
  const fin = type === "fin";

  const indicateurs: Indicateur[] = [
    { valeur: `${taux} %`, libelle: `des inscrits actifs (${actifs}/${inscrits})` },
    { valeur: n(cumul.activites_total), libelle: "activités enregistrées" },
    { valeur: `${n(heures)} h`, libelle: "de sport cumulées" },
    { valeur: `${n(cumul.km_marche_environ)} km`, libelle: "parcourus à pied (environ)" },
    { valeur: n(cumul.sports_differents), libelle: "sports différents" },
    { valeur: `${n(parActif)} min`, libelle: "par participant actif" },
  ];

  const points_forts: string[] = [];
  if (taux >= 70) points_forts.push(`Une adhésion forte : ${taux} % des inscrits ont déjà bougé au moins une fois.`);
  else if (taux > 0) points_forts.push(`${actifs} participants sur ${inscrits} se sont déjà lancés.`);
  if (Number(cumul.sports_differents) >= 4) points_forts.push(`De la diversité : ${pl(cumul.sports_differents, "sport")} pratiqués, chacun à son rythme.`);
  if (sport?.sports_uniques) points_forts.push(`Des pratiques inattendues ont fait leur apparition : ${sportFr(sport.sports_uniques).join(", ")}.`);
  if (k && Number(k.nb_equipes) > 1) {
    const serre = Number(k.ecart_points) / Math.max(1, Number(k.points_en_tete)) < 0.15;
    points_forts.push(serre ? `Une vraie compétition : ${pl(k.ecart_points, "point")} seulement séparent les deux premières équipes.` : `Une équipe moteur, ${k.equipe_en_tete}, qui entraîne les autres.`);
  }
  if (Number(cumul.declarations_defis) > 0) points_forts.push(`${pl(cumul.declarations_defis, "défi relevé", "défis relevés")} depuis le lancement.`);

  const a_suivre: string[] = fin
    ? [
        "Partager ces résultats en interne : les équipes aiment voir l'effet collectif.",
        "Prendre 30 minutes ensemble pour le bilan complet et l'impact ressenti.",
        "Garder l'élan : un prochain challenge dans les mois qui viennent évite que l'habitude retombe.",
      ]
    : [
        ...(zero ? [`${pl(zero, "inscrit")} n'${zero > 1 ? "ont" : "a"} pas encore démarré : un mot du management à mi-parcours fait souvent la différence.`] : []),
        ...(quiz && Number(quiz.participants) ? [`Le quiz quotidien est un levier simple : des points sans effort physique, accessibles à tous.`] : []),
        `Côté biped, nous relançons les équipes avec des posts et des notifications ciblées pendant les ${pl(restants, "jour")} restant${restants > 1 ? "s" : ""}.`,
        "Rendez-vous à la fin du challenge pour le bilan complet.",
      ];

  const titre = fin ? "Bilan de fin de challenge" : "Bilan à mi-parcours";
  const sujet = fin
    ? `${f.challenge} : le bilan de vos équipes`
    : `${f.challenge} : où en sont vos équipes à mi-parcours`;
  const corps = [
    "Bonjour,",
    fin
      ? `« ${f.challenge} » vient de se terminer. Voici ce que vos équipes ont accompli en ${pl(f.dureeJours, "jour")}.`
      : `Nous sommes au jour ${f.numeroJour} sur ${f.dureeJours} de « ${f.challenge} ». Voici où en sont vos équipes, avant la seconde moitié.`,
    `En chiffres : ${actifs} participants actifs sur ${inscrits} (${taux} %), ${pl(cumul.activites_total, "activité")}, environ ${n(heures)} heures de sport et ${n(cumul.km_marche_environ)} km parcourus à pied.${cause?.association ? ` Chaque activité soutient aussi ${cause.association}.` : ""}`,
    points_forts.length ? `Ce qui marche :\n${points_forts.map((p) => `• ${p}`).join("\n")}` : "",
    `${fin ? "Pour la suite" : "Pour la seconde moitié"} :\n${a_suivre.map((p) => `• ${p}`).join("\n")}`,
    "Belle journée,\nL'équipe biped",
  ].filter(Boolean).join("\n\n");

  return { type, titre, sujet, corps, indicateurs, points_forts, a_suivre, jour: f.numeroJour, duree: f.dureeJours };
}

// --- Kit de communication interne ---------------------------------------------------------
// Des visuels prêts à poster par le client dans son canal interne (Teams, Slack, intranet),
// avec un message court à copier, pour relancer ses équipes pendant la seconde moitié.

export type ElementKit = { id: string; visuel: Visuel; message: string };

export function kitInterne(f: FaitsDuJour, type: TypeBilan = bilanDuJour(f) ?? "mi_parcours"): ElementKit[] {
  const c = (id: string) => (f.faits.find((x: Fait) => x.id === id)?.chiffres as C | undefined) ?? null;
  const cumul = c("cumul_challenge");
  if (!cumul) return [];
  const k = c("classement");
  const cause = c("compte_a_rebours");
  const inscrits = Number(cumul.participants) || 0;
  const actifs = Number(cumul.participants_actifs) || 0;
  const taux = inscrits ? Math.round((actifs / inscrits) * 100) : 0;
  const restants = Number(cause?.jours_restants ?? Math.max(0, f.dureeJours - f.numeroJour));
  const fin = type === "fin";
  const kit: ElementKit[] = [];

  kit.push({
    id: "collectif",
    visuel: {
      surtitre: fin ? "Mission accomplie" : "À mi-parcours", titre: fin ? "Merci à toutes et à tous" : "Vous êtes au rendez-vous",
      chiffre: `${taux} %`, unite: `des inscrits ont déjà bougé (${actifs}/${inscrits})`, accent: "vert",
      lignes: [
        { rang: "⏱", nom: "Heures de sport cumulées", valeur: n(Number(cumul.minutes_total) / 60) },
        { rang: "👟", nom: "Kilomètres à pied (environ)", valeur: n(cumul.km_marche_environ) },
        { rang: "★", nom: "Sports différents", valeur: n(cumul.sports_differents) },
      ],
    },
    message: fin
      ? `🏁 Le challenge est terminé ! ${actifs} d'entre vous ont bougé, ${n(Number(cumul.minutes_total) / 60)} heures de sport au total et ${n(cumul.km_marche_environ)} km à pied. Merci à chacun, c'est une vraie réussite collective.`
      : `📊 On est à mi-parcours du challenge et ${taux} % d'entre vous ont déjà bougé : ${n(Number(cumul.minutes_total) / 60)} heures de sport et ${n(cumul.km_marche_environ)} km à pied en ${pl(f.numeroJour, "jour")}. Bravo ! Il reste ${pl(restants, "jour")} pour faire encore mieux, chaque activité compte.`,
  });

  if (k && Number(k.nb_equipes) > 1)
    kit.push({
      id: "equipes",
      visuel: {
        surtitre: fin ? "Classement final" : "Le match des équipes", titre: String(k.equipe_en_tete), chiffre: n(k.ecart_points), unite: "points d'écart en tête", accent: "violet",
        lignes: [{ rang: "1", nom: String(k.equipe_en_tete), valeur: `${n(k.points_en_tete)} pts` }, { rang: "2", nom: String(k.equipe_suivante), valeur: `${n(k.points_suivante)} pts` }],
        duel: { a: { nom: String(k.equipe_en_tete), valeur: Number(k.points_en_tete) }, b: { nom: String(k.equipe_suivante), valeur: Number(k.points_suivante) }, unite: "pts" },
      },
      message: fin
        ? `🏆 Bravo à ${k.equipe_en_tete}, qui remporte le challenge avec ${n(k.points_en_tete)} points ! Et merci à toutes les équipes pour l'énergie.`
        : `⚔️ Le match est lancé : ${k.equipe_en_tete} mène avec ${n(k.points_en_tete)} points, ${k.equipe_suivante} suit avec ${n(k.points_suivante)}. ${pl(restants, "jour")} pour renverser la tendance : qui relève le défi ?`,
    });

  if (!fin)
    kit.push({
      id: "relance",
      visuel: {
        surtitre: "Seconde moitié", titre: "On continue ensemble", chiffre: `J-${restants}`, unite: cause?.association ? `pour ${cause.association}` : "avant la fin du challenge", accent: "rose",
        lignes: [
          { rang: "1", nom: "Une marche de 15 minutes", valeur: "ça compte" },
          { rang: "2", nom: "Le quiz du jour", valeur: "30 s" },
          { rang: "3", nom: "Le défi de la semaine", valeur: "bonus" },
        ],
      },
      message: `💪 Plus que ${pl(restants, "jour")} de challenge${cause?.association ? `, au profit de ${cause.association}` : ""}. Pas besoin d'être sportif : une marche de 15 minutes, le quiz du jour ou un défi, tout fait gagner des points à votre équipe. On compte sur vous !`,
    });

  return kit;
}

// --- Version HTML (aperçu et envoi), aux couleurs de biped ---------------------------------

const e = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const POLICE = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function bilanClientHtml(b: BilanClient, entreprise: string, pied: string) {
  const tuile = (i: Indicateur, k: number) => `<td width="33%" style="padding:5px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${k === 0 ? "#ecfdf3" : "#f5f3ff"};border-radius:16px">
<tr><td align="center" style="padding:16px 6px 4px;font:800 24px/1.1 ${POLICE};color:${k === 0 ? "#16823a" : "#2a1a7a"};letter-spacing:-.02em">${e(i.valeur)}</td></tr>
<tr><td align="center" style="padding:0 6px 14px;font:700 10px/1.35 ${POLICE};color:#64748b;text-transform:uppercase;letter-spacing:.08em">${e(i.libelle)}</td></tr></table></td>`;
  const lignes = [b.indicateurs.slice(0, 3), b.indicateurs.slice(3, 6)].filter((l) => l.length)
    .map((l, r) => `<tr>${l.map((i, k) => tuile(i, r * 3 + k)).join("")}</tr>`).join("");
  const liste = (titre: string, xs: string[], couleur: string) => !xs.length ? "" : `<tr><td style="padding:18px 32px 0">
<div style="font:800 12px/1 ${POLICE};color:${couleur};letter-spacing:.12em;text-transform:uppercase;margin-bottom:10px">${titre}</div>
${xs.map((x) => `<div style="font:400 15px/1.55 ${POLICE};color:#0f172a;padding:6px 0 6px 14px;border-left:3px solid ${couleur};margin-bottom:6px">${e(x)}</div>`).join("")}</td></tr>`;
  const intro = e(b.corps.split("\n\n")[1] ?? "");
  const pct = Math.max(4, Math.min(100, Math.round((b.jour / Math.max(1, b.duree)) * 100)));

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(b.sujet)}</title></head>
<body style="margin:0;padding:0;background:#eef0f7">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0f7"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 12px 40px -18px rgba(15,23,42,.35)">
<tr><td bgcolor="#1a1257" style="background:#1a1257;background-image:linear-gradient(135deg,#050816 0%,#2a1a7a 58%,#6650d8 100%);padding:26px 32px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font:800 italic 24px/1 ${POLICE};color:#ffffff;letter-spacing:-.03em">biped</td>
<td align="right"><span style="display:inline-block;padding:5px 11px;border:1px solid rgba(255,255,255,.28);border-radius:999px;font:700 10px/1 ${POLICE};color:#ffffff;letter-spacing:.1em">JOUR ${b.jour}/${b.duree}</span></td></tr></table>
<div style="margin-top:24px"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:rgba(74,222,128,.16);font:800 11px/1 ${POLICE};color:#86efac;letter-spacing:.12em;text-transform:uppercase">${b.type === "fin" ? "🏁" : "📊"} ${e(b.titre)} · ${e(entreprise)}</span></div>
<div style="margin-top:14px;font:800 26px/1.2 ${POLICE};color:#ffffff;letter-spacing:-.02em">${e(b.sujet)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;background:rgba(255,255,255,.14);border-radius:999px"><tr>
<td width="${pct}%" style="height:8px;border-radius:999px;background:#4ade80;font-size:0;line-height:0">&nbsp;</td><td style="font-size:0;line-height:0">&nbsp;</td></tr></table>
</td></tr>
<tr><td style="padding:24px 32px 4px;font:400 16px/1.6 ${POLICE};color:#0f172a"><p style="margin:0">Bonjour,</p><p style="margin:12px 0 0">${intro}</p></td></tr>
<tr><td style="padding:14px 27px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lignes}</table></td></tr>
${liste("Ce qui marche", b.points_forts, "#16823a")}
${liste(b.type === "fin" ? "Pour la suite" : "Pour la seconde moitié", b.a_suivre, "#6650d8")}
<tr><td style="padding:22px 32px 0;font:400 16px/1.6 ${POLICE};color:#0f172a">Belle journée,<br>L'équipe biped</td></tr>
<tr><td style="padding:24px 32px 0"><div style="height:4px;border-radius:4px;background:#6650d8;background-image:linear-gradient(90deg,#6650d8,#22a447)"></div></td></tr>
<tr><td style="padding:16px 32px 28px;font:400 12px/1.5 ${POLICE};color:#94a3b8">${e(pied)}<br>Chiffres agrégés uniquement : aucun participant n'est nommé.</td></tr>
</table></td></tr></table></body></html>`;
}
