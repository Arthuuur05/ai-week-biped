// Lit l'export Excel d'un challenge (back-office biped) et calcule les "faits du jour".
// Aucun appel à l'IA ici : tous les chiffres viennent du fichier, l'IA ne fera que les rédiger.
import ExcelJS from "exceljs";

export type Fait = {
  id: string; // type de fait, sert à varier les idées de posts
  titre: string; // résumé lisible du fait
  chiffres: Record<string, string | number>; // les chiffres exacts que le post pourra citer
  equipe?: string;
};

export type FaitsDuJour = {
  challenge: string;
  jour: string; // AAAA-MM-JJ
  numeroJour: number; // 1 = premier jour
  dureeJours: number;
  exporteLe: string; // date de génération de l'export : les chiffres cumulés sont arrêtés à ce moment

  faits: Fait[];
  // Photo du classement individuel et par équipe à l'heure de l'export (prénoms seulement),
  // pour détecter les changements entre deux imports et préparer les notifications.
  instantane?: Instantane;
  precedent?: Instantane; // photo de l'import précédent, si elle existe
  alertes?: unknown[]; // notifications calculées (voir lib/alertes.ts)
};

export type Instantane = {
  le: string; // date de l'export
  membres: { qui: string; email?: string; equipe: string; points: number; points_jour: number; pas: number; palier: string; prochain_palier: string; points_prochain: number }[];
  equipes: { equipe: string; points: number }[];
};

type Ligne = Record<string, unknown>;

// --- lecture -------------------------------------------------------------

function texte(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object" && v !== null && "richText" in v)
    return (v as { richText: { text: string }[] }).richText.map((r) => r.text).join("");
  if (v instanceof Date) return v.toISOString();
  return String(v).trim();
}

function nombre(v: unknown): number {
  const n = Number(texte(v).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

// "30/11/2026 17:30" ou "2026-12-01T09:00" -> "2026-11-30"
export function jourDe(v: unknown): string {
  const t = texte(v);
  const fr = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (fr) return `${fr[3]}-${fr[2]}-${fr[1]}`;
  const iso = t.match(/^(\d{4}-\d{2}-\d{2})/);
  return iso ? iso[1] : "";
}

// Lit une feuille ; la ligne d'en-tête est la première qui contient `colonneCle`.
function feuille(wb: ExcelJS.Workbook, nom: string, colonneCle: string): Ligne[] {
  const ws = wb.getWorksheet(nom);
  if (!ws) return [];
  const lignes: unknown[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => lignes.push((row.values as unknown[]).slice(1)));
  const iEntete = lignes.findIndex((l) => l.some((c) => texte(c) === colonneCle));
  if (iEntete < 0) return [];
  const entete = lignes[iEntete].map(texte);
  return lignes
    .slice(iEntete + 1)
    .map((l) => Object.fromEntries(entete.map((h, i) => [h, l[i]])))
    .filter((l) => texte(l[colonneCle]) !== "");
}

function parametres(wb: ExcelJS.Workbook): Record<string, string> {
  return Object.fromEntries(feuille(wb, "Paramètres", "Paramètre").map((l) => [texte(l["Paramètre"]), texte(l["Valeur"])]));
}

export async function lireExport(source: string | ArrayBuffer) {
  const wb = new ExcelJS.Workbook();
  if (typeof source === "string") await wb.xlsx.readFile(source);
  else await wb.xlsx.load(source);
  const bilan = feuille(wb, "Bilan", "Challenge");
  const exporteLe = texte(bilan.find((l) => texte(l["Challenge"]) === "Bilan généré le")?.[Object.keys(bilan[0] ?? {})[1]]);
  return {
    exporteLe,
    params: parametres(wb),
    membres: feuille(wb, "Membres", "Équipe"),
    equipes: feuille(wb, "Équipes", "Équipe"),
    activites: feuille(wb, "Activités", "Date"),
    defis: feuille(wb, "Défis", "Défi"),
    quiz: feuille(wb, "Quiz", "Question"),
    paliers: feuille(wb, "Paliers", "Niveau"),
    causes: feuille(wb, "Entreprises & causes", "Entreprise"),
  };
}

// --- calcul --------------------------------------------------------------

// Prénom affiché d'un participant (avec l'initiale du nom si deux participants ont le même prénom).
// Avec avecPrenom à false, on reste anonyme : "un membre de l'équipe X".
let PRENOMS: Map<string, number> = new Map();
function prenomDe(nom: string, avecPrenom: boolean, equipe: string): string {
  if (!avecPrenom || !nom) return `un membre de ${equipe}`;
  const [p, ...reste] = nom.split(/\s+/);
  const prenom = p.charAt(0).toUpperCase() + p.slice(1);
  return (PRENOMS.get(p.toLowerCase()) ?? 0) > 1 && reste[0] ? `${prenom} ${reste[0].charAt(0).toUpperCase()}.` : prenom;
}
function qui(l: Ligne, avecPrenom: boolean): string {
  return prenomDe(texte(l["Nom"] ?? l["Membre"]), avecPrenom, texte(l["Équipe"]));
}

function ajouterJours(jour: string, n: number): string {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function calculerFaits(
  data: Awaited<ReturnType<typeof lireExport>>,
  jour: string,
  options: { avecPrenom?: boolean } = {},
): FaitsDuJour {
  const avecPrenom = options.avecPrenom ?? true;
  const { params, membres, equipes, activites, defis, quiz, paliers, causes } = data;
  PRENOMS = new Map();
  membres.forEach((m) => { const p = texte(m["Nom"]).split(/\s+/)[0].toLowerCase(); PRENOMS.set(p, (PRENOMS.get(p) ?? 0) + 1); });
  const quiAct = (a: Ligne) => prenomDe(texte(a["Membre"]), avecPrenom, texte(a["Équipe"]));
  const debut = jourDe(params["Début"]);
  const dureeJours = nombre(params["Durée (jours)"]) || 1;
  const numeroJour = Math.round((Date.parse(jour) - Date.parse(debut)) / 86_400_000) + 1;
  const veille = ajouterJours(jour, -1);
  const faits: Fait[] = [];

  // 1. Classement des équipes (points cumulés)
  const classement = equipes
    .map((e) => ({ equipe: texte(e["Équipe"]), points: nombre(e["Points (somme membres)"]), membres: nombre(e["Membres"]) }))
    .sort((a, b) => b.points - a.points);
  if (classement.length >= 2) {
    const [premier, second] = classement;
    faits.push({
      id: "classement",
      titre: `${premier.equipe} mène le classement`,
      chiffres: {
        equipe_en_tete: premier.equipe,
        points_en_tete: premier.points,
        equipe_suivante: second.equipe,
        points_suivante: second.points,
        ecart_points: premier.points - second.points,
        nb_equipes: classement.length,
      },
      equipe: premier.equipe,
    });
  }

  // 2. Meilleur marcheur (pas cumulés, le fichier ne donne pas les pas jour par jour)
  const parPas = [...membres].sort((a, b) => nombre(b["Pas"]) - nombre(a["Pas"]));
  if (parPas.length && nombre(parPas[0]["Pas"]) > 0) {
    faits.push({
      id: "meilleur_marcheur",
      titre: "Meilleur marcheur depuis le début",
      chiffres: {
        qui: qui(parPas[0], avecPrenom),
        equipe: texte(parPas[0]["Équipe"]),
        pas: nombre(parPas[0]["Pas"]),
        km_environ: Math.round(nombre(parPas[0]["Pas"]) / 1500),
        ...(parPas[1] && nombre(parPas[1]["Pas"]) > 0
          ? { second: qui(parPas[1], avecPrenom), pas_second: nombre(parPas[1]["Pas"]), ecart_pas: nombre(parPas[0]["Pas"]) - nombre(parPas[1]["Pas"]) }
          : {}),
        ...(parPas[2] && nombre(parPas[2]["Pas"]) > 0 ? { troisieme: qui(parPas[2], avecPrenom), pas_troisieme: nombre(parPas[2]["Pas"]) } : {}),
      },
      equipe: texte(parPas[0]["Équipe"]),
    });
  }

  // 3. Activités du jour
  const duJour = activites.filter((a) => jourDe(a["Date"]) === jour);
  const deLaVeille = activites.filter((a) => jourDe(a["Date"]) === veille);
  if (duJour.length) {
    const sports = [...new Set(duJour.map((a) => texte(a["Type"])))];
    const plusLongue = [...duJour].sort((a, b) => nombre(b["Durée (min)"]) - nombre(a["Durée (min)"]))[0];
    faits.push({
      id: "activites_du_jour",
      titre: `${duJour.length} activités enregistrées aujourd'hui`,
      chiffres: {
        nb_activites: duJour.length,
        nb_activites_veille: deLaVeille.length,
        nb_sports: sports.length,
        sports: sports.join(", "),
        plus_longue_activite: texte(plusLongue["Type"]),
        plus_longue_duree_min: nombre(plusLongue["Durée (min)"]),
        plus_longue_equipe: texte(plusLongue["Équipe"]),
        plus_longue_qui: quiAct(plusLongue),
      },
    });

    // Sport le plus original : pratiqué une seule fois depuis le début du challenge
    const compte = new Map<string, number>();
    activites.forEach((a) => compte.set(texte(a["Type"]), (compte.get(texte(a["Type"])) ?? 0) + 1));
    const rares = duJour.filter((a) => compte.get(texte(a["Type"])) === 1);
    if (rares.length) {
      const rare = [...rares].sort((a, b) => nombre(b["Durée (min)"]) - nombre(a["Durée (min)"]))[0];
      faits.push({
        id: "sport_original",
        titre: `Sports jamais vus avant aujourd'hui : ${rares.map((a) => texte(a["Type"])).join(", ")}`,
        chiffres: {
          sports_uniques: rares.map((a) => texte(a["Type"])).join(", "),
          exemple_sport: texte(rare["Type"]),
          exemple_duree_min: nombre(rare["Durée (min)"]),
          exemple_distance_km: Math.round(nombre(rare["Distance (m)"]) / 100) / 10,
          exemple_equipe: texte(rare["Équipe"]),
          exemple_qui: quiAct(rare),
        },
      });
    }

    // Équipe la plus active du jour (points des activités du jour)
    const parEquipe = new Map<string, { points: number; n: number }>();
    duJour.forEach((a) => {
      const e = texte(a["Équipe"]);
      const v = parEquipe.get(e) ?? { points: 0, n: 0 };
      parEquipe.set(e, { points: v.points + nombre(a["Points (estimés)"]), n: v.n + 1 });
    });
    const top = [...parEquipe.entries()].sort((a, b) => b[1].points - a[1].points)[0];
    // Points du jour par participant : la star du jour et son dauphin.
    const parMembre = new Map<string, { points: number; n: number; equipe: string; qui: string }>();
    duJour.forEach((a) => {
      const k = texte(a["Membre"]);
      const v = parMembre.get(k) ?? { points: 0, n: 0, equipe: texte(a["Équipe"]), qui: quiAct(a) };
      parMembre.set(k, { ...v, points: v.points + nombre(a["Points (estimés)"]), n: v.n + 1 });
    });
    const stars = [...parMembre.values()].sort((a, b) => b.points - a.points);
    const starEquipe = stars.find((x) => x.equipe === top[0]);
    faits.push({
      id: "equipe_du_jour",
      titre: `${top[0]} a été l'équipe la plus active aujourd'hui`,
      chiffres: { equipe: top[0], activites: top[1].n, points_estimes: top[1].points, ...(starEquipe ? { star: starEquipe.qui, star_points: starEquipe.points } : {}) },
      equipe: top[0],
    });
    if (stars[0]?.points > 0)
      faits.push({
        id: "top_du_jour",
        titre: `${stars[0].qui} est le ou la plus active du jour`,
        chiffres: {
          qui: stars[0].qui,
          equipe: stars[0].equipe,
          points: stars[0].points,
          activites: stars[0].n,
          ...(stars[1] ? { second: stars[1].qui, equipe_second: stars[1].equipe, points_second: stars[1].points, ecart_points: stars[0].points - stars[1].points } : {}),
        },
        equipe: stars[0].equipe,
      });

    // Part des activités synchronisées par Strava
    const strava = activites.filter((a) => texte(a["Source"]).toUpperCase() === "STRAVA").length;
    faits.push({
      id: "strava",
      titre: "Part des activités venues de Strava",
      chiffres: { activites_strava: strava, activites_total: activites.length, pourcentage: Math.round((100 * strava) / activites.length) },
    });
  }

  // 4. Équipes sans activité ce jour
  const actives = new Set(duJour.map((a) => texte(a["Équipe"])));
  classement
    .filter((e) => !actives.has(e.equipe))
    .forEach((e) =>
      faits.push({ id: "equipe_silencieuse", titre: `${e.equipe} n'a enregistré aucune activité aujourd'hui`, chiffres: { equipe: e.equipe, points: e.points }, equipe: e.equipe }),
    );

  // 5. Membres encore à 0 point, par équipe
  const aZero = new Map<string, number>();
  membres.filter((m) => nombre(m["Points"]) === 0).forEach((m) => aZero.set(texte(m["Équipe"]), (aZero.get(texte(m["Équipe"])) ?? 0) + 1));
  aZero.forEach((n, equipe) =>
    faits.push({ id: "membres_a_zero", titre: `${n} membre(s) de ${equipe} encore à 0 point`, chiffres: { equipe, membres_a_zero: n }, equipe }),
  );

  // 6. Défi du jour et déclarations reçues
  defis
    .filter((d) => jourDe(d["Début"]) <= jour && jour <= jourDe(d["Fin"]))
    .forEach((d) =>
      faits.push({
        id: "defi_du_jour",
        titre: `Défi en cours : ${texte(d["Défi"])}`,
        chiffres: { defi: texte(d["Défi"]), points: nombre(d["Points"]), declarations_recues: nombre(d["Déclarations reçues"]), fin: jourDe(d["Fin"]) },
      }),
    );

  // 7. Quiz : réponses du jour comparées à la veille
  const reponses = (j: string) => {
    const q = quiz.filter((x) => jourDe(x["Programmé"]) === j);
    // Réponses reçues est compté par question : le nombre de répondants est le maximum sur les questions du jour.
    return { questions: q.length, reponses: Math.max(0, ...q.map((x) => nombre(x["Réponses reçues"]))) };
  };
  const qj = reponses(jour);
  if (qj.questions) {
    const qv = reponses(veille);
    faits.push({
      id: "quiz",
      titre: "Participation au quiz du jour",
      chiffres: { questions: qj.questions, repondants_du_jour: qj.reponses, repondants_veille: qv.reponses, participants: membres.length },
    });
  }

  // 8. Palier proche : membres à moins de 15 % du palier suivant
  const seuils = paliers.map((p) => ({ nom: texte(p["Nom"]), points: nombre(p["Points requis"]) })).sort((a, b) => a.points - b.points);
  membres.forEach((m) => {
    const pts = nombre(m["Points"]);
    const suivant = seuils.find((s) => s.points > pts);
    if (suivant && pts > 0 && suivant.points - pts <= 0.15 * suivant.points)
      faits.push({
        id: "palier_proche",
        titre: `Palier « ${suivant.nom} » tout proche`,
        chiffres: { qui: qui(m, avecPrenom), equipe: texte(m["Équipe"]), points: pts, palier: suivant.nom, points_manquants: suivant.points - pts },
        equipe: texte(m["Équipe"]),
      });
  });

  // 8 bis. Leader individuel au général (points cumulés)
  const parPoints = [...membres].sort((a, b) => nombre(b["Points"]) - nombre(a["Points"]));
  if (parPoints[0] && nombre(parPoints[0]["Points"]) > 0)
    faits.push({
      id: "leader_individuel",
      titre: "Meilleur score individuel depuis le début",
      chiffres: {
        qui: qui(parPoints[0], avecPrenom),
        equipe: texte(parPoints[0]["Équipe"]),
        points: nombre(parPoints[0]["Points"]),
        ...(parPoints[1] ? { second: qui(parPoints[1], avecPrenom), points_second: nombre(parPoints[1]["Points"]), ecart_points: nombre(parPoints[0]["Points"]) - nombre(parPoints[1]["Points"]) } : {}),
        ...(parPoints[2] ? { troisieme: qui(parPoints[2], avecPrenom), points_troisieme: nombre(parPoints[2]["Points"]) } : {}),
      },
      equipe: texte(parPoints[0]["Équipe"]),
    });

  // 9. Cumul depuis le début (sert au bilan à mi-parcours)
  const jusquIci = activites.filter((a) => jourDe(a["Date"]) <= jour);
  const totalPas = membres.reduce((s, m) => s + nombre(m["Pas"]), 0);
  faits.push({
    id: "cumul_challenge",
    titre: `Depuis le début : ${jusquIci.length} activités`,
    chiffres: {
      classement: classement.map((e, i) => `${i + 1}. ${e.equipe} (${e.points} pts)`).join(" ; "),
      activites_total: jusquIci.length,
      sports_differents: new Set(jusquIci.map((a) => texte(a["Type"]))).size,
      minutes_total: jusquIci.reduce((s, a) => s + nombre(a["Durée (min)"]), 0),
      pas_total: totalPas,
      km_marche_environ: Math.round(totalPas / 1500),
      participants_actifs: membres.filter((m) => nombre(m["Points"]) > 0).length,
      participants: membres.length,
      declarations_defis: defis.reduce((s, d) => s + nombre(d["Déclarations reçues"]), 0),
    },
  });

  // 10. Compte à rebours et cause
  const cause = causes[0];
  faits.push({
    id: "compte_a_rebours",
    titre: `Jour ${numeroJour} sur ${dureeJours}`,
    chiffres: {
      jour: numeroJour,
      jours_restants: Math.max(0, dureeJours - numeroJour),
      association: cause ? texte(cause["Association"]) : "",
      don_max_par_participant_eur: cause ? nombre(cause["Don max / participant (€)"]) : 0,
      participants: membres.length,
    },
  });

  // Photo pour les notifications
  const ptsJour = new Map<string, number>();
  duJour.forEach((a) => ptsJour.set(texte(a["Membre"]), (ptsJour.get(texte(a["Membre"])) ?? 0) + nombre(a["Points (estimés)"])));
  const instantane: Instantane = {
    le: data.exporteLe,
    membres: membres.map((m) => {
      const pts = nombre(m["Points"]);
      const prochain = seuils.find((x) => x.points > pts);
      return {
        qui: qui(m, avecPrenom),
        email: texte(m["Email"]) || undefined,
        equipe: texte(m["Équipe"]),
        points: pts,
        points_jour: ptsJour.get(texte(m["Nom"])) ?? 0,
        pas: nombre(m["Pas"]),
        palier: texte(m["Palier atteint"]),
        prochain_palier: prochain?.nom ?? "",
        points_prochain: prochain ? prochain.points - pts : 0,
      };
    }),
    equipes: classement.map((e) => ({ equipe: e.equipe, points: e.points })),
  };

  return { challenge: params["Nom"] ?? "", jour, numeroJour, dureeJours, exporteLe: data.exporteLe, faits, instantane };
}
