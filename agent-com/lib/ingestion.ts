// Point d'entrée unique des données d'un challenge, quelle que soit la source :
// l'export Excel aujourd'hui, le back-office biped en direct demain (même forme de données).
import { calculerFaits, jourDe, type lireExport } from "./faits";
import { avecPersonnesFictives } from "./demo";
import { proposerPosts } from "./proposer";
import { enregistrerJournee } from "./stockage";

export type Donnees = Awaited<ReturnType<typeof lireExport>>;

export async function ingerer(source: Donnees, opts: { jour?: string; avecPrenom?: boolean; fictifs?: boolean; lien?: string }) {
  const data = opts.fictifs ? avecPersonnesFictives(source) : source;
  const jour = opts.jour || jourDe(data.exporteLe) || new Date().toISOString().slice(0, 10);
  const faits = calculerFaits(data, jour, { avecPrenom: opts.avecPrenom ?? true });
  const journee = await enregistrerJournee(faits);
  try {
    return { ...journee, proposition: await proposerPosts(journee.faits, opts.lien) };
  } catch (e) {
    console.error(e);
    return { ...journee, proposition: { posts: [], slack: false, raison: e instanceof Error ? e.message : "Rédaction impossible" } };
  }
}
