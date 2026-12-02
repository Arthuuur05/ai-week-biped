"use client";
import { useEffect, useState } from "react";
import type { Post, Statut } from "@/lib/stockage";

const LIBELLES: Record<Statut, string> = { a_valider: "à valider", valide: "validé", refuse: "refusé", publie: "publié" };
const FILTRES: (Statut | "tous")[] = ["a_valider", "valide", "refuse", "tous"];

export default function Validation() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [stockage, setStockage] = useState("");
  const [filtre, setFiltre] = useState<Statut | "tous">("a_valider");
  const [erreur, setErreur] = useState("");

  async function charger() {
    const r = await fetch("/api/posts", { cache: "no-store" });
    const json = await r.json();
    setPosts(json.posts);
    setStockage(json.stockage);
  }
  useEffect(() => {
    charger().catch(() => setErreur("Impossible de charger les posts"));
  }, []);

  async function maj(id: string, champs: Partial<Post>) {
    setErreur("");
    const r = await fetch(`/api/posts/${id}`, { method: "PATCH", body: JSON.stringify(champs) });
    const json = await r.json();
    if (!r.ok) return setErreur(json.erreur);
    setPosts((ps) => ps.map((p) => (p.id === id ? json : p)));
  }

  const visibles = posts.filter((p) => filtre === "tous" || p.statut === filtre);
  const parJour = new Map<string, Post[]>();
  visibles.forEach((p) => parJour.set(p.jour, [...(parJour.get(p.jour) ?? []), p]));

  return (
    <>
      <h1>Validation des posts</h1>
      <p className="sous">Relis, modifie puis valide ou refuse chaque post. Historique : {stockage || "…"}.</p>
      <div className="filtres">
        {FILTRES.map((f) => (
          <button key={f} className={filtre === f ? "actif" : ""} onClick={() => setFiltre(f)}>
            {f === "tous" ? "Tous" : LIBELLES[f]} ({f === "tous" ? posts.length : posts.filter((p) => p.statut === f).length})
          </button>
        ))}
      </div>
      {erreur && <p className="erreur">{erreur}</p>}
      {visibles.length === 0 && <p className="sous">Aucun post ici.</p>}
      {[...parJour.entries()].map(([jour, liste]) => (
        <section key={jour}>
          <h2>
            {new Date(`${jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
            {liste[0].numero_jour ? ` · jour ${liste[0].numero_jour}` : ""}
          </h2>
          {liste.map((p) => (
            <CartePost key={p.id} post={p} maj={maj} />
          ))}
        </section>
      ))}
    </>
  );
}

function CartePost({ post, maj }: { post: Post; maj: (id: string, champs: Partial<Post>) => Promise<void> }) {
  const [titre, setTitre] = useState(post.titre);
  const [texte, setTexte] = useState(post.texte);
  const [commentaire, setCommentaire] = useState(post.commentaire ?? "");
  const [copie, setCopie] = useState(false);
  const modifie = titre !== post.titre || texte !== post.texte;

  return (
    <div className="carte">
      <div className="entete-post">
        <span className="badge idee">{post.idee.replaceAll("_", " ")}</span>
        <span className={`badge ${post.statut}`}>{LIBELLES[post.statut]}</span>
      </div>
      <input className="titre" value={titre} onChange={(e) => setTitre(e.target.value)} />
      <div style={{ height: 8 }} />
      <textarea value={texte} onChange={(e) => setTexte(e.target.value)} />
      <div style={{ height: 8 }} />
      <input
        style={{ width: "100%" }}
        placeholder="Commentaire (ex. raison du refus)"
        value={commentaire}
        onChange={(e) => setCommentaire(e.target.value)}
      />
      <div className="actions">
        <button className="valider" onClick={() => maj(post.id, { titre, texte, commentaire, statut: "valide" })}>
          Valider{modifie ? " avec mes modifs" : ""}
        </button>
        <button className="refuser" onClick={() => maj(post.id, { commentaire, statut: "refuse" })}>
          Refuser
        </button>
        {modifie && <button onClick={() => maj(post.id, { titre, texte })}>Enregistrer</button>}
        {post.statut !== "a_valider" && <button onClick={() => maj(post.id, { statut: "a_valider" })}>Remettre à valider</button>}
        <button
          className="contour"
          onClick={async () => {
            await navigator.clipboard.writeText(`${titre}\n\n${texte}`);
            setCopie(true);
            setTimeout(() => setCopie(false), 1500);
          }}
        >
          {copie ? "Copié ✓" : "Copier"}
        </button>
      </div>
      <details style={{ marginTop: 10 }}>
        <summary>Faits utilisés{post.texte_ia !== post.texte ? " · texte d'origine de l'IA" : ""}</summary>
        <code>{JSON.stringify(post.faits)}</code>
        {post.texte_ia !== post.texte && <p className="texte-post">{post.texte_ia}</p>}
      </details>
    </div>
  );
}
