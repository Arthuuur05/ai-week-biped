"use client";
import { useState } from "react";
import Logo from "../Logo";
import { MarqueEcho } from "../Echo";
import { AGENCE, AGENT } from "@/lib/marque";

export default function Connexion() {
  const [mdp, setMdp] = useState("");
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  async function entrer(e: React.FormEvent) {
    e.preventDefault();
    setOccupe(true);
    setErreur("");
    const r = await fetch("/api/connexion", { method: "POST", body: JSON.stringify({ motDePasse: mdp }) }).catch(() => null);
    if (r?.ok) window.location.href = "/";
    else { setErreur((await r?.json().catch(() => null))?.erreur ?? "Serveur injoignable"); setOccupe(false); }
  }
  return (
    <div className="app">
      <section className="accueil connexion">
        <div className="connexion-marque"><MarqueEcho taille={44} /><span>{AGENT}</span></div>
        <p className="surtitre">par l&apos;agence {AGENCE} · pour <Logo hauteur={13} /></p>
        <h1>Accès réservé à l&apos;équipe</h1>
        <form onSubmit={entrer} className="connexion-form">
          <input type="password" autoFocus placeholder="Mot de passe de l'équipe" value={mdp} onChange={(e) => setMdp(e.target.value)} />
          <button className="bouton primaire" disabled={occupe || !mdp}>{occupe ? "…" : "Entrer"}</button>
        </form>
        {erreur && <p className="connexion-erreur">{erreur}</p>}
      </section>
    </div>
  );
}
