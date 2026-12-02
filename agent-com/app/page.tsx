"use client";
import { useState } from "react";
import type { FaitsDuJour } from "@/lib/faits";

export default function Page() {
  const [res, setRes] = useState<FaitsDuJour | null>(null);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setChargement(true);
    setErreur("");
    const r = await fetch("/api/faits", { method: "POST", body: new FormData(e.currentTarget) });
    const json = await r.json();
    setChargement(false);
    if (!r.ok) return setErreur(json.erreur);
    setRes(json);
  }

  return (
    <main>
      <h1>Agent de com biped</h1>
      <p>Dépose l&apos;export Excel du challenge : l&apos;agent calcule les faits du jour qui serviront aux posts.</p>
      <form onSubmit={envoyer} style={{ display: "grid", gap: 12, margin: "24px 0" }}>
        <input type="file" name="export" accept=".xlsx" required />
        <label>
          Jour : <input type="date" name="jour" defaultValue={new Date().toISOString().slice(0, 10)} />
        </label>
        <label>
          <input type="checkbox" name="prenoms" /> Autoriser les prénoms (sinon seulement les équipes)
        </label>
        <button type="submit" disabled={chargement}>{chargement ? "Calcul…" : "Calculer les faits du jour"}</button>
      </form>
      {erreur && <p style={{ color: "crimson" }}>{erreur}</p>}
      {res && (
        <section>
          <h2>
            {res.challenge} : jour {res.numeroJour} sur {res.dureeJours}
          </h2>
          <p style={{ color: "#666" }}>Export du {res.exporteLe}. Les chiffres cumulés sont arrêtés à cette date.</p>
          <ul>
            {res.faits.map((f, i) => (
              <li key={i} style={{ marginBottom: 12 }}>
                <strong>{f.titre}</strong>
                <br />
                <code style={{ fontSize: 13 }}>{JSON.stringify(f.chiffres)}</code>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
