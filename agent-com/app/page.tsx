"use client";
import Link from "next/link";
import { useState } from "react";
import type { FaitsDuJour } from "@/lib/faits";
import type { Post } from "@/lib/stockage";

type Reponse = { faits: FaitsDuJour; posts: Post[]; ia: boolean };

export default function Page() {
  const [res, setRes] = useState<Reponse | null>(null);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setChargement(true);
    setErreur("");
    try {
      const r = await fetch("/api/generer", { method: "POST", body: new FormData(e.currentTarget) });
      const json = await r.json();
      if (!r.ok) throw new Error(json.erreur);
      setRes(json);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Erreur");
    } finally {
      setChargement(false);
    }
  }

  return (
    <>
      <h1>Posts du jour</h1>
      <p className="sous">Dépose l&apos;export Excel du challenge : l&apos;agent calcule les faits du jour et propose des posts à valider.</p>

      <div className="carte">
        <form className="grille" onSubmit={envoyer}>
          <label>
            Export du challenge (.xlsx)
            <input type="file" name="export" accept=".xlsx" required />
          </label>
          <label>
            Jour
            <input type="date" name="jour" defaultValue={new Date().toISOString().slice(0, 10)} />
          </label>
          <label>
            Nombre de posts
            <select name="nb" defaultValue="2">
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
            </select>
          </label>
          <label className="case">
            <input type="checkbox" name="mi_parcours" /> Inclure le bilan à mi-parcours (automatique le jour du milieu)
          </label>
          <label className="case">
            <input type="checkbox" name="prenoms" /> Autoriser les prénoms (sinon seulement les équipes)
          </label>
          <div>
            <button className="principal" type="submit" disabled={chargement}>
              {chargement ? "Rédaction en cours…" : "Générer les posts"}
            </button>
          </div>
        </form>
      </div>

      {erreur && <p className="erreur">{erreur}</p>}

      {res && (
        <>
          {!res.ia && (
            <div className="note">
              Pas de clé API Claude configurée : les posts ci-dessous sont des brouillons qui listent les faits. Ajoute
              <code> ANTHROPIC_API_KEY</code> dans les variables d&apos;environnement pour la vraie rédaction.
            </div>
          )}
          <h2>{res.faits.challenge}</h2>
          <div className="tuiles">
            <div className="tuile violet">
              <div className="etiquette">Avancement</div>
              <div className="valeur">
                Jour {res.faits.numeroJour}
                <small>sur {res.faits.dureeJours}</small>
              </div>
              <div className="barre-prog">
                <span style={{ width: `${Math.min(100, (100 * res.faits.numeroJour) / res.faits.dureeJours)}%` }} />
              </div>
            </div>
            <div className="tuile vert">
              <div className="etiquette">Posts proposés</div>
              <div className="valeur">
                {res.posts.length}
                <small>à valider · {res.faits.faits.length} faits</small>
              </div>
            </div>
          </div>
          <p className="sous">Export du {res.faits.exporteLe}. Les chiffres cumulés sont arrêtés à cette heure-là.</p>
          {res.posts.map((p) => (
            <div className="carte" key={p.id}>
              <div className="entete-post">
                <span className="badge idee">{p.idee.replaceAll("_", " ")}</span>
                <span className="badge a_valider">à valider</span>
              </div>
              <h3 style={{ margin: "0 0 6px" }}>{p.titre}</h3>
              <div className="texte-post">{p.texte}</div>
            </div>
          ))}
          <p>
            <Link href="/validation">Relire, modifier et valider ces posts →</Link>
          </p>
          <details className="carte">
            <summary>Les {res.faits.faits.length} faits calculés</summary>
            <ul>
              {res.faits.faits.map((f, i) => (
                <li key={i}>
                  <strong>{f.titre}</strong>
                  <br />
                  <code>{JSON.stringify(f.chiffres)}</code>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </>
  );
}
