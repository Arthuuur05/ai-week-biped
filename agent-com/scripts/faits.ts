// Usage : npm run faits -- <export.xlsx> [AAAA-MM-JJ] [--prenoms]
import { calculerFaits, lireExport } from "../lib/faits";

const [fichier, jourArg] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!fichier) {
  console.error("Usage : npm run faits -- <export.xlsx> [AAAA-MM-JJ] [--prenoms]");
  process.exit(1);
}
const jour = jourArg ?? new Date().toISOString().slice(0, 10);

lireExport(fichier).then((data) => {
  const r = calculerFaits(data, jour, { avecPrenom: process.argv.includes("--prenoms") });
  console.log(`${r.challenge} — jour ${r.numeroJour}/${r.dureeJours} (${r.jour}) — export du ${r.exporteLe} — ${r.faits.length} faits\n`);
  for (const f of r.faits) console.log(`- [${f.id}] ${f.titre}\n    ${JSON.stringify(f.chiffres)}`);
});
