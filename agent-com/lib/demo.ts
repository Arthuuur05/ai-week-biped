// Jeu de démo : remplace les vrais noms et e-mails des participants par des personnes fictives,
// avant tout calcul. Rien de nominatif n'apparaît alors dans le Studio, Slack ou les captures.
import type { Donnees } from "./ingestion";

const PRENOMS = ["Léa", "Hugo", "Inès", "Nathan", "Chloé", "Yanis", "Manon", "Lucas", "Jade", "Adam", "Zoé", "Rayan", "Camille", "Théo", "Sarah", "Louis", "Emma", "Noah", "Alice", "Sacha"];
const NOMS = ["Martin", "Bernard", "Petit", "Durand", "Leroy", "Moreau", "Simon", "Laurent", "Michel", "Garcia", "Roux", "Fournier", "Girard", "Bonnet", "Dupont", "Lambert", "Fontaine", "Chevalier", "Robin", "Mercier"];

export function avecPersonnesFictives(data: Donnees): Donnees {
  const table = new Map<string, string>();
  data.membres.forEach((m, i) => {
    const vrai = String(m["Nom"] ?? "").trim();
    if (vrai && !table.has(vrai)) table.set(vrai, `${PRENOMS[i % PRENOMS.length]} ${NOMS[(i * 7) % NOMS.length]}`);
  });
  const sans = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, ".");
  const ligne = (l: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries(l).map(([k, v]) => {
        if (typeof v !== "string") return [k, v];
        if (/mail/i.test(k)) return [k, v ? `${sans(table.get(String(l["Nom"] ?? "").trim()) ?? "participant")}@exemple.fr` : v];
        return [k, table.get(v.trim()) ?? v];
      }),
    );
  const t = (rows: Record<string, unknown>[]) => rows.map(ligne);
  return { ...data, membres: t(data.membres), activites: t(data.activites), defis: t(data.defis), quiz: t(data.quiz) } as Donnees;
}
