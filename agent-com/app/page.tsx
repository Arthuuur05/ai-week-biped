"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Fait } from "@/lib/faits";
import { IDEES } from "@/lib/idees";
import { AGENCE, AGENT } from "@/lib/marque";
import { interet } from "@/lib/choix";
import type { Journee, Post, Statut } from "@/lib/stockage";
import Logo, { Pictogramme } from "./Logo";
import { MarqueEcho } from "./Echo";
import Visuel from "./Visuel";
import { visuelPour } from "@/lib/visuels";
import type { Alerte } from "@/lib/alertes";
import { emailsDuJour, type Email } from "@/lib/emails";
import { emailHtml } from "@/lib/emailHtml";
import { bilanClient, bilanClientHtml, jourMiParcours, kitInterne, type TypeBilan } from "@/lib/bilans";
import { Connexions, DiffusionProvider, PastilleMode, useDiffusion } from "./Diffusion";

type Etat = { journees: Journee[]; posts: Post[]; stockage: "supabase" | "local" | "temporaire"; ia: boolean; connecteurs?: { push: boolean; slack: boolean; email: boolean; hubspot: boolean; webhook: boolean; base: boolean }; erreur?: string };
type Filtre = Statut | "tous";

const STATUTS: Record<Statut, string> = { a_valider: "À valider", valide: "Validé", refuse: "Refusé", publie: "Publié" };
const SPORTS: Record<string, string> = {
  Swim: "Natation", Ride: "Vélo", Run: "Course", Walk: "Marche", Hike: "Rando", WeightTraining: "Muscu", Yoga: "Yoga",
  JiuJitsu: "Jiu-jitsu", BasketballClub: "Basket", MuayThai: "Muay-thaï", Hyrox: "Hyrox", Workout: "Renfo", VirtualRide: "Vélo virtuel",
};

const fait = (faits: Fait[], id: string) => faits.find((f) => f.id === id)?.chiffres ?? null;
const dateCourte = (jour: string) => new Date(`${jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

export default function Studio() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [sel, setSel] = useState<{ challenge: string; jour: string } | null>(null);
  const [filtre, setFiltre] = useState<Filtre>("a_valider");
  const [enCours, setEnCours] = useState<{ type: "import" | "generer"; n: number } | null>(null);
  const [toast, setToast] = useState<{ texte: string; erreur?: boolean } | null>(null);
  const [vue, setVue] = useState<"posts" | "bilans" | "notifs" | "emails" | "connexions">("posts");
  useEffect(() => { if (new URLSearchParams(location.search).get("vue") === "bilans") setVue("bilans"); }, []);

  const notifier = useCallback((texte: string, erreur = false) => {
    setToast({ texte, erreur });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const charger = useCallback(async () => {
    const r = await fetch("/api/etat", { cache: "no-store" });
    const e: Etat = await r.json();
    e.journees ??= [];
    e.posts ??= [];
    // Sans Supabase, le serveur en ligne oublie : le navigateur garde sa propre copie et la fusionne.
    if (e.stockage !== "supabase") {
      const local = lireLocal();
      const cle = (j: Journee) => `${j.challenge}|${j.jour}`;
      const cles = new Set(e.journees.map(cle));
      e.journees = [...e.journees, ...local.journees.filter((j) => !cles.has(cle(j)))].sort((a, b) => b.jour.localeCompare(a.jour));
      const ids = new Set(e.posts.map((p) => p.id));
      e.posts = [...e.posts, ...local.posts.filter((p) => !ids.has(p.id))].sort((a, b) => b.cree_le.localeCompare(a.cree_le));
    }
    setEtat(e);
    if (e.erreur) notifier(e.erreur, true);
    setSel((s) => s ?? (e.journees?.[0] ? { challenge: e.journees[0].challenge, jour: e.journees[0].jour } : null));
  }, [notifier]);
  useEffect(() => {
    charger().catch(() => notifier("Impossible de joindre le serveur", true));
  }, [charger, notifier]);

  useEffect(() => {
    if (etat && etat.stockage !== "supabase") ecrireLocal({ journees: etat.journees, posts: etat.posts });
  }, [etat]);

  const journee = etat?.journees.find((j) => j.challenge === sel?.challenge && j.jour === sel?.jour) ?? null;
  const postsDuJour = useMemo(
    () => (etat?.posts ?? []).filter((p) => p.challenge === sel?.challenge && p.jour === sel?.jour && !p.idee.startsWith("bilan_client")),
    [etat, sel],
  );
  const visibles = postsDuJour.filter((p) => filtre === "tous" || p.statut === filtre);
  const compte = (s: Filtre) => (s === "tous" ? postsDuJour.length : postsDuJour.filter((p) => p.statut === s).length);

  async function importer(fichier: File) {
    setEnCours({ type: "import", n: 0 });
    const form = new FormData();
    form.append("export", fichier);
    // En mode démo, les participants deviennent des personnes fictives : rien de nominatif à l'écran.
    try { if ((JSON.parse(localStorage.getItem("biped-diffusion-v1") ?? "{}").mode ?? "demo") === "demo") form.append("prenoms", "fictifs"); } catch { form.append("prenoms", "fictifs"); }
    try {
      const r = await fetch("/api/export", { method: "POST", body: form });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erreur);
      setSel({ challenge: j.challenge, jour: j.jour });
      setEtat((e) =>
        e ? { ...e, journees: [j, ...e.journees.filter((x) => !(x.challenge === j.challenge && x.jour === j.jour))] } : e,
      );
      const prop = j.proposition as { posts: Post[]; slack: boolean; raison?: string; bilan?: Post } | undefined;
      const nouveaux = [...(prop?.posts ?? []), ...(prop?.bilan ? [prop.bilan] : [])];
      if (nouveaux.length) setEtat((e) => (e ? { ...e, posts: [...nouveaux, ...e.posts] } : e));
      if (prop?.bilan) setTimeout(() => notifier("📊 Bilan de mi-parcours prêt pour l'entreprise cliente (onglet Bilan client)"), 3400);
      setFiltre("a_valider");
      notifier(prop?.posts.length ? `${prop.posts.length} posts proposés${prop.slack ? ", équipe prévenue sur Slack" : ""}` : `Export du jour ${j.numero_jour} importé`);
    } catch (e) {
      notifier(e instanceof Error ? e.message : "Import impossible", true);
    } finally {
      setEnCours(null);
    }
  }

  // Jour importé mais sans aucun post (ex. ancien import) : l'agent propose tout seul, sans clic.
  const dejaRelance = useRef<string>("");
  useEffect(() => {
    if (!etat || !sel || enCours) return;
    const cle = `${sel.challenge}|${sel.jour}`;
    if (dejaRelance.current === cle || etat.posts.some((p) => p.challenge === sel.challenge && p.jour === sel.jour)) return;
    dejaRelance.current = cle;
    setEnCours({ type: "generer", n: 2 });
    fetch("/api/proposer", { method: "POST", body: JSON.stringify({ ...sel, faits: journee?.faits }) })
      .then((r) => r.json())
      .then((j) => {
        if (j.erreur) throw new Error(j.erreur);
        const nouveaux = [...(j.posts ?? []), ...(j.bilan ? [j.bilan] : [])];
        if (nouveaux.length) setEtat((e) => (e ? { ...e, posts: [...nouveaux, ...e.posts] } : e));
        if (j.posts?.length) notifier(`${j.posts.length} posts proposés${j.slack ? ", équipe prévenue sur Slack" : ""}`);
      })
      .catch((e) => notifier(e instanceof Error ? e.message : "Proposition impossible", true))
      .finally(() => setEnCours(null));
  }, [etat, sel, enCours, journee, notifier]);

  function remplacer(p: Post) {
    setEtat((e) => (e ? { ...e, posts: e.posts.map((x) => (x.id === p.id ? p : x)) } : e));
  }

  if (!etat) return <Chargement />;

  return (
    <DiffusionProvider connecteurs={etat.connecteurs}>
    <div className="app">
      <header className="entete">
        <div className="entete-int">
          <div className="marque">
            <Logo hauteur={24} />
            <span className="sep" />
            <span className="produit"><MarqueEcho taille={22} /> {AGENT} <small>par l&apos;agence {AGENCE}</small></span>
          </div>
          {journee && <PastilleMode onClick={() => setVue("connexions")} />}
        </div>
      </header>

      {!journee ? (
        <Accueil onFichier={importer} enCours={enCours?.type === "import"} />
      ) : (
        <div className="grille">
          <aside className="colonne">
            <CarteChallenge
              journee={journee}
              journees={etat.journees.filter((j) => j.challenge === journee.challenge)}
              onJour={(jour) => setSel({ challenge: journee.challenge, jour })}
            />
            <Classement faits={journee.faits.faits} />
            <Chiffres faits={journee.faits.faits} />
            <Depot onFichier={importer} enCours={enCours?.type === "import"} compact />
          </aside>

          <main className="principal">
            <nav className="onglets" aria-label="Vue">
              <button className={vue === "posts" ? "actif" : ""} onClick={() => setVue("posts")}>📝 Posts du fil</button>
              <button className={vue === "bilans" ? "actif" : ""} onClick={() => setVue("bilans")}>
                📊 Bilan client {etat.posts.some((p) => p.challenge === journee.challenge && p.idee.startsWith("bilan_client") && p.statut === "a_valider") && <span className="compteur nouveau">1</span>}
              </button>
              <button className={vue === "notifs" ? "actif" : ""} onClick={() => setVue("notifs")}>
                🔔 Notifications <span className="compteur">{(journee.faits.alertes ?? []).length}</span>
              </button>
              <button className={vue === "emails" ? "actif" : ""} onClick={() => setVue("emails")}>
                ✉️ Emails perso <span className="compteur">{journee.faits.instantane?.membres.length ?? 0}</span>
              </button>
              <button className={vue === "connexions" ? "actif" : ""} onClick={() => setVue("connexions")}>🔌 Connexions</button>
            </nav>
            {vue === "bilans" ? (
              <Bilans journee={journee} posts={etat.posts.filter((p) => p.challenge === journee.challenge && p.idee.startsWith("bilan_client"))} onMaj={(p) => setEtat((e) => (e ? { ...e, posts: e.posts.some((x) => x.id === p.id) ? e.posts.map((x) => (x.id === p.id ? p : x)) : [p, ...e.posts] } : e))} notifier={notifier} />
            ) : vue === "connexions" ? (
              <Connexions journee={journee} notifier={notifier} />
            ) : vue === "emails" ? (
              <Emails journee={journee} notifier={notifier} />
            ) : vue === "notifs" ? (
              <Notifications alertes={(journee.faits.alertes ?? []) as Alerte[]} comparaison={!!journee.faits.precedent} notifier={notifier} onReglages={() => setVue("connexions")} />
            ) : (<>
            <div className="barre-outils">
              <div>
                <p className="surtitre">{dateCourte(journee.jour)} · jour {journee.numero_jour}</p>
                <h1>Posts du jour</h1>
              </div>
              <p className="aide-agent">✦ {AGENT} choisit les 2 posts les plus intéressants à chaque nouvel export et prévient l&apos;équipe sur Slack.</p>
            </div>

            <nav className="segments" aria-label="Filtrer les posts">
              {(["a_valider", "valide", "publie", "refuse", "tous"] as Filtre[]).map((f) => (
                <button key={f} className={filtre === f ? "actif" : ""} onClick={() => setFiltre(f)}>
                  {f === "tous" ? "Tous" : STATUTS[f]} <span className="compteur">{compte(f)}</span>
                </button>
              ))}
            </nav>

            {enCours?.type === "generer" && Array.from({ length: enCours.n }).map((_, i) => <Squelette key={i} />)}

            {visibles.map((p) => (
              <CartePost key={p.id} post={p} journee={journee} onMaj={remplacer} notifier={notifier} />
            ))}

            {!enCours && visibles.length === 0 && (
              <Vide
                filtre={filtre}
                aucunPost={postsDuJour.length === 0}
              />
            )}
            </>)}
          </main>
        </div>
      )}

      <footer className="pied-marque"><MarqueEcho taille={16} /> {AGENT} · une création de l&apos;agence {AGENCE} pour biped</footer>
      {toast && <div className={`toast ${toast.erreur ? "erreur" : ""}`} role="status">{toast.texte}</div>}
    </div>
    </DiffusionProvider>
  );
}

// En démo, une adresse ne s'affiche jamais en entier : p•••@gmail.com.
const masquer = (e?: string | null) => (e ? e.replace(/^(.)[^@]*/, "$1•••") : null);

// --- copie locale (mode sans Supabase) ------------------------------------------

const CLE_LOCALE = "biped-studio-v1";
function lireLocal(): { journees: Journee[]; posts: Post[] } {
  try {
    const b = JSON.parse(localStorage.getItem(CLE_LOCALE) ?? "{}");
    return { journees: b.journees ?? [], posts: b.posts ?? [] };
  } catch {
    return { journees: [], posts: [] };
  }
}
function ecrireLocal(b: { journees: Journee[]; posts: Post[] }) {
  try {
    localStorage.setItem(CLE_LOCALE, JSON.stringify(b));
  } catch {}
}

// --- éléments ----------------------------------------------------------------

function Emails({ journee, notifier }: { journee: Journee; notifier: (t: string, e?: boolean) => void }) {
  const { reglages, diffuser } = useDiffusion();
  const demo = reglages.mode === "demo";
  const emails = useMemo(() => emailsDuJour(journee.faits), [journee]);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [envoyes, setEnvoyes] = useState<Set<string>>(new Set());
  const [confirmer, setConfirmer] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const aEnvoyer = emails.filter((e) => (demo || e.email) && !envoyes.has(e.pour));
  async function envoyer(liste: Email[]) {
    setEnvoi(true);
    try {
      const pied = `${journee.challenge} · jour ${journee.numero_jour}`;
      const b = await diffuser("email", liste.map((e) => ({ ...e, pied })), { titres: liste.map((e) => ({ titre: e.sujet, pour: e.pour })) });
      if (!b.simule) setEnvoyes((s) => new Set([...s, ...liste.map((e) => e.pour)]));
      notifier(b.simule ? "Email pas encore parti : ajoute la clé Brevo dans Vercel (voir Connexions)" : demo ? `${b.ok} email${b.ok > 1 ? "s" : ""} envoyé${b.ok > 1 ? "s" : ""} vers ${reglages.emailTest}` : `${b.ok} email${b.ok > 1 ? "s" : ""} envoyé${b.ok > 1 ? "s" : ""}`);
    } catch (e) {
      notifier(e instanceof Error ? e.message : "Envoi impossible", true);
    } finally {
      setEnvoi(false);
      setConfirmer(false);
    }
  }
  async function copier(e: Email) {
    try { await navigator.clipboard.writeText(`${e.sujet}\n\n${e.corps}`); notifier(`Email pour ${e.pour} copié`); }
    catch { notifier("Copie impossible", true); }
  }
  if (!emails.length)
    return <div className="vide"><p>Réimporte l&apos;export pour préparer les emails personnalisés.</p></div>;
  const lot = demo ? aEnvoyer.filter((e, i) => aEnvoyer.findIndex((x) => x.scenario === e.scenario) === i) : aEnvoyer; // en démo : un exemple par profil
  return (
    <section className="emails">
      <div className="barre-outils">
        <div>
          <p className="surtitre">Un email par participant</p>
          <h1>Emails perso</h1>
        </div>
      </div>
      <p className="notifs-aide">Chaque participant reçoit un message adapté à sa situation : premier pas, relance douce, palier en vue, podium ou maillot jaune. Rien ne part tout seul : relis, puis envoie en un clic.</p>
      <div className={`bandeau-mode ${reglages.mode}`}>
        {demo ? <>🛡️ <span>Mode démo : les emails partent vers <b>{reglages.emailTest || "ton adresse de test (à renseigner dans Connexions)"}</b>, jamais vers les participants.</span></>
          : <>🚀 <span>Envois réels : chaque email part vers son participant.</span></>}
      </div>
      {lot.length > 0 && (
        <div className="envoi-groupe">
          {confirmer ? (
            <>
              <span>{demo ? `T'envoyer ${lot.length} exemples (un par profil) ?` : `Envoyer ${lot.length} email${lot.length > 1 ? "s" : ""} aux participants ? Ce n'est pas annulable.`}</span>
              <button className="bouton primaire" disabled={envoi} onClick={() => envoyer(lot)}>{envoi ? "Envoi…" : "Oui, envoyer"}</button>
              <button className="bouton fantome" onClick={() => setConfirmer(false)}>Annuler</button>
            </>
          ) : (
            <button className="bouton primaire" onClick={() => setConfirmer(true)}>✉️ {demo ? `M'envoyer ${lot.length} exemples` : `Envoyer les ${lot.length} emails`}</button>
          )}
        </div>
      )}
      <div className="liste-emails">
        {emails.map((e) => (
          <article key={e.pour + e.equipe} className={`email-carte ${ouvert === e.pour ? "ouvert" : ""}`}>
            <div className="email-rangee">
              <button className="email-tete" onClick={() => setOuvert(ouvert === e.pour ? null : e.pour)} aria-expanded={ouvert === e.pour}>
                <span className="email-avatar">{e.pour.charAt(0)}</span>
                <span className="email-qui"><b>{e.pour}</b><span>{e.equipe}</span></span>
                <span className={`email-scenario sc-${e.scenario}`}>{e.etiquette}</span>
                <span className="email-sujet">{e.sujet}</span>
              </button>
              <button className={`bouton ${envoyes.has(e.pour) ? "fantome" : "secondaire"} email-envoi`} disabled={envoi || envoyes.has(e.pour) || (!demo && !e.email)} onClick={() => envoyer([e])}>
                {envoyes.has(e.pour) ? "✓ Envoyé" : "✉️ Envoyer"}
              </button>
            </div>
            {ouvert === e.pour && (
              <div className="email-corps">
                <ApercuEmail html={emailHtml(e.sujet, e.corps, `${journee.challenge} · jour ${journee.numero_jour}`, e.stats)} />
                <p className="email-ligne">À : {demo ? <>{masquer(e.email) ?? "adresse absente"} → {reglages.emailTest || "ton adresse de test"}</> : e.email ?? "adresse absente de l'export"}</p>
                <div className="post-actions">
                  <button className="bouton primaire" disabled={envoi || envoyes.has(e.pour) || (!demo && !e.email)} onClick={() => envoyer([e])}>{envoyes.has(e.pour) ? "✓ Envoyé" : demo ? "M'envoyer cet email" : "Envoyer"}</button>
                  {e.email && !demo && (
                    <a className="bouton secondaire" href={`mailto:${e.email}?subject=${encodeURIComponent(e.sujet)}&body=${encodeURIComponent(e.corps)}`}>Ouvrir dans ma messagerie</a>
                  )}
                  <button className="bouton secondaire" onClick={() => copier(e)}>Copier</button>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

// Bilan pour l'entreprise cliente (la personne qui a acheté le challenge) + kit de visuels pour
// son canal interne. Préparé tout seul à mi-parcours, relu par biped avant tout envoi.
function Bilans({ journee, posts, onMaj, notifier }: { journee: Journee; posts: Post[]; onMaj: (p: Post) => void; notifier: (t: string, e?: boolean) => void }) {
  const f = journee.faits;
  const mi = jourMiParcours(f);
  const [type, setType] = useState<TypeBilan>(f.numeroJour >= f.dureeJours ? "fin" : "mi_parcours");
  const [entreprise, setEntreprise] = useState("Client A");
  useEffect(() => { try { setEntreprise(localStorage.getItem("biped-entreprise") || "Client A"); } catch {} }, []);
  const changerEntreprise = (v: string) => { setEntreprise(v); try { localStorage.setItem("biped-entreprise", v); } catch {} };
  const bilan = useMemo(() => bilanClient(f, type), [f, type]);
  const kit = useMemo(() => kitInterne(f, type), [f, type]);
  const post = [...posts].sort((a, b) => b.cree_le.localeCompare(a.cree_le)).find((p) => p.idee === `bilan_client_${type}`);
  const [occupe, setOccupe] = useState("");

  async function preparer() {
    setOccupe("prep");
    try {
      const r = await fetch("/api/bilan", { method: "POST", body: JSON.stringify({ challenge: journee.challenge, jour: journee.jour, faits: f, type }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erreur);
      onMaj(j);
      notifier("Bilan préparé, équipe prévenue sur Slack");
    } catch (e) { notifier(e instanceof Error ? e.message : "Bilan impossible", true); } finally { setOccupe(""); }
  }
  async function statut(s: Statut, message: string) {
    if (!post) return;
    setOccupe("maj");
    try {
      const r = await fetch(`/api/posts/${post.id}`, { method: "PATCH", body: JSON.stringify({ statut: s, post }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erreur);
      onMaj(j);
      notifier(message);
    } catch (e) { notifier(e instanceof Error ? e.message : "Erreur", true); } finally { setOccupe(""); }
  }
  async function copier(t: string, message: string) {
    try { await navigator.clipboard.writeText(t); notifier(message); } catch { notifier("Copie impossible", true); }
  }

  if (!bilan) return <div className="vide"><p>Réimporte l&apos;export pour préparer le bilan.</p></div>;
  const corps = bilan.corps.replace("Bonjour,", `Bonjour,`);
  const etatBilan = !post ? "Pas encore préparé" : post.statut === "publie" ? "✓ Envoyé au client" : post.statut === "valide" ? "Validé, prêt à envoyer" : "À relire";

  return (
    <section className="bilans">
      <div className="barre-outils">
        <div>
          <p className="surtitre">Pour la personne qui a acheté le challenge</p>
          <h1>Bilan client</h1>
        </div>
        <p className="aide-agent">✦ {AGENT} prépare ce bilan tout seul au jour {mi} sur {f.dureeJours}, puis le dernier jour, et prévient l&apos;équipe sur Slack.</p>
      </div>
      <nav className="segments" aria-label="Type de bilan">
        <button className={type === "mi_parcours" ? "actif" : ""} onClick={() => setType("mi_parcours")}>📊 Mi-parcours <span className="compteur">J{mi}</span></button>
        <button className={type === "fin" ? "actif" : ""} onClick={() => setType("fin")}>🏁 Fin de challenge <span className="compteur">J{f.dureeJours}</span></button>
      </nav>
      <div className={`bandeau-mode ${post?.statut === "publie" ? "reel" : "demo"}`}>
        {type === "mi_parcours" && f.numeroJour < mi
          ? <>⏳ <span>On est au jour {f.numeroJour} : {AGENT} préparera ce bilan au jour {mi}. Tu peux le générer dès maintenant avec les chiffres à date.</span></>
          : <>🛡️ <span>Statut : <b>{etatBilan}</b>. Rien ne part au client sans validation de l&apos;équipe biped. Aucun participant n&apos;est nommé.</span></>}
      </div>
      <label className="champ-entreprise">Entreprise cliente <input value={entreprise} onChange={(e) => changerEntreprise(e.target.value)} placeholder="Client A" /></label>

      <div className="bilan-grille">
        <ApercuEmail html={bilanClientHtml({ ...bilan, corps }, entreprise || "Client A", `${journee.challenge} · préparé par ${AGENT} pour biped`)} />
      </div>
      <div className="post-actions">
        {!post && <button className="bouton primaire" disabled={!!occupe} onClick={preparer}>{occupe === "prep" ? "Préparation…" : `✦ Préparer le bilan maintenant`}</button>}
        {post?.statut === "a_valider" && <button className="bouton primaire" disabled={!!occupe} onClick={() => statut("valide", "Bilan validé")}>✓ Valider</button>}
        {post?.statut === "valide" && <button className="bouton primaire" disabled={!!occupe} onClick={() => statut("publie", "Bilan marqué comme envoyé")}>📨 Marquer comme envoyé</button>}
        <button className="bouton secondaire" onClick={() => copier(`${bilan.sujet}\n\n${corps}`, "Bilan copié, prêt à coller dans un email")}>Copier l&apos;email</button>
        <a className="bouton secondaire" href={`mailto:?subject=${encodeURIComponent(bilan.sujet)}&body=${encodeURIComponent(corps)}`}>Ouvrir dans ma messagerie</a>
        {post && <button className="bouton fantome" disabled={!!occupe} onClick={preparer}>↻ Recalculer avec les derniers chiffres</button>}
      </div>

      <div className="barre-outils kit-titre">
        <div>
          <p className="surtitre">Kit de communication interne</p>
          <h2>Visuels prêts à poster par le client</h2>
        </div>
        <p className="aide-agent">À glisser dans le bilan : l&apos;entreprise les poste sur Teams, Slack ou l&apos;intranet pour relancer ses équipes.</p>
      </div>
      <div className="kit">
        {kit.map((k) => (
          <article key={k.id} className="kit-carte">
            <Visuel v={k.visuel} jour={`Jour ${f.numeroJour}/${f.dureeJours}`} challenge={journee.challenge} nomFichier={`kit-${type}-${k.id}`} />
            <p className="kit-message">{k.message}</p>
            <button className="bouton secondaire" onClick={() => copier(k.message, "Message copié")}>Copier le message</button>
          </article>
        ))}
      </div>
    </section>
  );
}

// Aperçu fidèle : le même HTML que l'email envoyé, dans un cadre isolé qui prend sa hauteur.
function ApercuEmail({ html }: { html: string }) {
  const [h, setH] = useState(700);
  return (
    <iframe className="apercu-iframe" title="Aperçu de l'email" srcDoc={html} style={{ height: h }} sandbox="allow-same-origin"
      onLoad={(ev) => { const d = ev.currentTarget.contentDocument; if (d) setH(d.documentElement.scrollHeight + 4); }} />
  );
}

function Notifications({ alertes, comparaison, notifier, onReglages }: { alertes: Alerte[]; comparaison: boolean; notifier: (t: string, e?: boolean) => void; onReglages: () => void }) {
  const { reglages, pousserNotifs } = useDiffusion();
  const demo = reglages.mode === "demo";
  const [cible, setCible] = useState<"perso" | "tous">("perso");
  const [poussees, setPoussees] = useState<Set<string>>(new Set());
  const [envoi, setEnvoi] = useState("");
  async function pousser(liste: Alerte[], cle: string) {
    setEnvoi(cle);
    try {
      const b = await pousserNotifs(liste);
      setPoussees((s) => new Set([...s, ...liste.map((a) => a.id)]));
      notifier(b.simule ? "Envoi simulé : l'appli biped n'est pas encore branchée" : demo ? `${liste.length > 1 ? `${liste.length} notifications envoyées` : "Notification envoyée"} sur ton téléphone 📲` : `${liste.length > 1 ? `${liste.length} notifications poussées` : "Notification poussée"}`);
    } catch (e) {
      notifier(e instanceof Error ? e.message : "Envoi impossible", true);
    } finally {
      setEnvoi("");
    }
  }
  const visibles = alertes.filter((a) => a.cible === cible);
  async function copier(a: Alerte) {
    try { await navigator.clipboard.writeText(`${a.emoji} ${a.titre}\n${a.message}`); notifier(a.pour ? `Notification pour ${a.pour} copiée` : "Notification copiée"); }
    catch { notifier("Copie impossible", true); }
  }
  return (
    <section className="notifs">
      <div className="barre-outils">
        <div>
          <p className="surtitre">Push dans l&apos;app biped</p>
          <h1>Notifications</h1>
        </div>
      </div>
      <p className="notifs-aide">
        {comparaison
          ? "Calculées en comparant cet import avec le précédent : dépassements, nouveaux leaders, paliers franchis."
          : "Premier import du jour : réimporte un export plus tard dans la journée pour détecter les dépassements (« tu n'es plus n°1 du jour »)."}
        {" "}2 notifications perso maximum par personne.
      </p>
      <div className={`bandeau-mode ${reglages.mode}`}>
        {demo ? <>📲 <span>Mode démo : chaque notification arrive sur <b>ton téléphone</b> (canal {reglages.topic}). <button className="lien" onClick={onReglages}>Brancher mon téléphone</button></span></>
          : <>🚀 <span>Envois réels : les notifications perso partent dans l&apos;appli biped, les collectives aussi en push.</span></>}
      </div>
      <nav className="segments" aria-label="Destinataires">
        <button className={cible === "perso" ? "actif" : ""} onClick={() => setCible("perso")}>Perso <span className="compteur">{alertes.filter((a) => a.cible === "perso").length}</span></button>
        <button className={cible === "tous" ? "actif" : ""} onClick={() => setCible("tous")}>Pour tout le monde <span className="compteur">{alertes.filter((a) => a.cible === "tous").length}</span></button>
      </nav>
      {visibles.some((a) => !poussees.has(a.id)) && (
        <div className="envoi-groupe">
          <button className="bouton primaire" disabled={!!envoi} onClick={() => pousser(visibles.filter((a) => !poussees.has(a.id)), "tout")}>
            {envoi === "tout" ? <><span className="rouage" /> Envoi…</> : <>📲 Pousser {visibles.filter((a) => !poussees.has(a.id)).length > 1 ? `les ${visibles.filter((a) => !poussees.has(a.id)).length} notifications` : "la notification"}</>}
          </button>
        </div>
      )}
      {visibles.length === 0 && <div className="vide"><p>{cible === "tous" ? "Aucun changement de leader depuis l'import précédent." : "Aucune notification perso pour cet import."}</p></div>}
      <div className="liste-notifs">
        {visibles.map((a) => (
          <article key={a.id} className="notif">
            <div className="notif-tel">
              <span className="notif-app"><Pictogramme taille={14} /> biped · maintenant</span>
              <b>{a.emoji} {a.titre}</b>
              <p>{a.message}</p>
            </div>
            <div className="notif-pied">
              <span className="pour">{a.pour ? <>Pour <b>{a.pour}</b> · {a.equipe}</> : "Tous les participants"}</span>
              <span className="notif-boutons">
                <button className="bouton fantome" onClick={() => copier(a)}>Copier</button>
                <button className="bouton secondaire" disabled={!!envoi || poussees.has(a.id)} onClick={() => pousser([a], a.id)}>{poussees.has(a.id) ? "✓ Poussée" : envoi === a.id ? "Envoi…" : "📲 Pousser"}</button>
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Chargement() {
  return (
    <div className="chargement">
      <Pictogramme taille={40} />
    </div>
  );
}

function Accueil({ onFichier, enCours }: { onFichier: (f: File) => void; enCours: boolean }) {
  return (
    <section className="accueil">
      <p className="surtitre">Challenge en cours</p>
      <h1>Des posts qui relancent la compétition, chaque midi.</h1>
      <p className="intro">
        Dépose l&apos;export du back-office : {AGENT} calcule les chiffres du jour (classement, sports originaux, défis, quiz…),
        choisit les 2 posts les plus forts et prévient l&apos;équipe sur Slack. Un clic sur « Publier » et c&apos;est en ligne.
      </p>
      <Depot onFichier={onFichier} enCours={enCours} />
      <ol className="etapes">
        <li><b>1</b> Importer l&apos;export Excel</li>
        <li><b>2</b> {AGENT} choisit les 2 meilleurs posts</li>
        <li><b>3</b> Publier depuis Slack ou ici</li>
      </ol>
    </section>
  );
}

function Depot({ onFichier, enCours, compact }: { onFichier: (f: File) => void; enCours: boolean; compact?: boolean }) {
  const [survol, setSurvol] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  return (
    <div
      className={`depot ${compact ? "compact" : ""} ${survol ? "survol" : ""}`}
      onClick={() => champ.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSurvol(false);
        const f = e.dataTransfer.files[0];
        if (f) onFichier(f);
      }}
      role="button"
      tabIndex={0}
    >
      <input
        ref={champ}
        type="file"
        accept=".xlsx"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFichier(f);
          e.target.value = "";
        }}
      />
      {enCours ? (
        <span className="depot-texte"><span className="rouage" /> Lecture de l&apos;export…</span>
      ) : compact ? (
        <span className="depot-texte">⤒ Importer un nouvel export</span>
      ) : (
        <>
          <span className="depot-icone">⤒</span>
          <span className="depot-texte"><b>Glisse l&apos;export .xlsx ici</b> ou clique pour le choisir</span>
          <span className="depot-aide">Le fichier n&apos;est pas conservé, seuls les chiffres agrégés le sont.</span>
        </>
      )}
    </div>
  );
}

function Anneau({ valeur, max }: { valeur: number; max: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, valeur / max));
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" className="anneau">
      <circle cx="38" cy="38" r={r} stroke="rgba(255,255,255,.25)" strokeWidth="7" fill="none" />
      <circle cx="38" cy="38" r={r} stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 38 38)" />
      <text x="38" y="38" textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize="18" fontWeight="800">
        {valeur}/{max}
      </text>
    </svg>
  );
}

function CarteChallenge({ journee, journees, onJour }: { journee: Journee; journees: Journee[]; onJour: (j: string) => void }) {
  const f = journee.faits;
  const cause = fait(f.faits, "compte_a_rebours");
  return (
    <section className="carte-challenge">
      <div className="cc-haut">
        <div>
          <p className="cc-label">Challenge</p>
          <h2>{f.challenge}</h2>
          <p className="cc-sous">
            {Number(cause?.jours_restants ?? 0) > 0 ? `Encore ${cause?.jours_restants} jour${Number(cause?.jours_restants) > 1 ? "s" : ""}` : "Dernier jour"}
            {cause?.association ? ` · pour ${cause.association}` : ""}
          </p>
        </div>
        <Anneau valeur={f.numeroJour} max={f.dureeJours} />
      </div>
      {journees.length > 1 && (
        <div className="jours">
          {[...journees].sort((a, b) => a.jour.localeCompare(b.jour)).map((j) => (
            <button key={j.jour} className={j.jour === journee.jour ? "actif" : ""} onClick={() => onJour(j.jour)}>
              J{j.numero_jour}
            </button>
          ))}
        </div>
      )}
      <p className="cc-export">Export du {f.exporteLe}</p>
    </section>
  );
}

function Classement({ faits }: { faits: Fait[] }) {
  const brut = String(fait(faits, "cumul_challenge")?.classement ?? "");
  const equipes = brut
    .split(" ; ")
    .map((l) => l.match(/^\d+\. (.+) \((\d+) pts\)$/))
    .filter(Boolean)
    .map((m) => ({ nom: m![1], points: Number(m![2]) }));
  if (!equipes.length) return null;
  const max = Math.max(...equipes.map((e) => e.points), 1);
  return (
    <section className="bloc">
      <h3>Classement</h3>
      <ol className="classement">
        {equipes.map((e, i) => (
          <li key={e.nom}>
            <span className={`rang r${i + 1}`}>{i + 1}</span>
            <div className="cl-corps">
              <div className="cl-ligne">
                <span className="cl-nom">{e.nom}</span>
                <span className="cl-pts">{e.points.toLocaleString("fr-FR")} <small>pts</small></span>
              </div>
              <div className="jauge"><span style={{ width: `${(100 * e.points) / max}%` }} /></div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Chiffres({ faits }: { faits: Fait[] }) {
  const act = fait(faits, "activites_du_jour");
  const cumul = fait(faits, "cumul_challenge");
  const quiz = fait(faits, "quiz");
  const sports = String(act?.sports ?? "").split(", ").filter(Boolean);
  const tuiles = [
    act && { v: act.nb_activites, l: "activités aujourd'hui", d: `${act.nb_activites_veille} la veille` },
    cumul && { v: cumul.km_marche_environ, l: "km marchés", d: `${Number(cumul.pas_total).toLocaleString("fr-FR")} pas` },
    cumul && { v: `${cumul.participants_actifs}/${cumul.participants}`, l: "participants actifs", d: `${cumul.activites_total} activités au total` },
    quiz && { v: quiz.repondants_du_jour, l: "au quiz du jour", d: `${quiz.repondants_veille} la veille` },
  ].filter(Boolean) as { v: string | number; l: string; d: string }[];
  return (
    <section className="bloc">
      <h3>Les chiffres du jour</h3>
      <div className="tuiles">
        {tuiles.map((t) => (
          <div className="tuile" key={t.l}>
            <span className="t-valeur">{t.v}</span>
            <span className="t-label">{t.l}</span>
            <span className="t-detail">{t.d}</span>
          </div>
        ))}
      </div>
      {sports.length > 0 && (
        <div className="puces">
          {sports.map((s) => <span key={s} className="puce">{SPORTS[s] ?? s}</span>)}
        </div>
      )}
    </section>
  );
}

function Squelette() {
  return (
    <article className="post squelette">
      <div className="post-tete"><span className="avatar" /><span className="ligne l1" /></div>
      <span className="ligne l2" />
      <span className="ligne l3" />
      <span className="ligne l4" />
      <p className="squelette-texte">Rédaction en cours…</p>
    </article>
  );
}

function Vide({ filtre, aucunPost }: { filtre: Filtre; aucunPost: boolean }) {
  if (aucunPost)
    return (
      <div className="vide">
        <span className="vide-icone">✦</span>
        <p><b>Aucun post pour ce jour.</b> Dépose l&apos;export du jour : l&apos;agent propose aussitôt les 2 meilleurs posts.</p>
      </div>
    );
  return (
    <div className="vide">
      <p>{filtre === "a_valider" ? "Tout est relu pour aujourd'hui 🎉" : "Rien ici pour l'instant."}</p>
    </div>
  );
}

function CartePost({ post, journee, onMaj, notifier }: { post: Post; journee: Journee; onMaj: (p: Post) => void; notifier: (t: string, e?: boolean) => void }) {
  const { publierPost } = useDiffusion();
  const [edition, setEdition] = useState(false);
  const [titre, setTitre] = useState(post.titre);
  const [texte, setTexte] = useState(post.texte);
  const [occupe, setOccupe] = useState<"" | "regen" | "maj">("");
  const [refus, setRefus] = useState(false);
  const [raison, setRaison] = useState("");
  const idee = IDEES.find((i) => i.id === post.idee);
  const pourquoi = useMemo(() => (idee ? interet(idee, journee.faits).raison : ""), [idee, journee]);
  const retouche = post.texte !== post.texte_ia;
  const brouillon = post.texte.startsWith("Brouillon sans IA");

  useEffect(() => {
    setTitre(post.titre);
    setTexte(post.texte);
  }, [post.titre, post.texte]);

  // Les anciens brouillons (avant la rédaction automatique) sont réécrits tout seuls à l'ouverture.
  const dejaReecrit = useRef(false);
  useEffect(() => {
    if (brouillon && !dejaReecrit.current) { dejaReecrit.current = true; regenerer(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brouillon]);

  async function maj(champs: Partial<Post>, message?: string) {
    setOccupe("maj");
    try {
      const r = await fetch(`/api/posts/${post.id}`, { method: "PATCH", body: JSON.stringify({ ...champs, post }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erreur);
      onMaj(j);
      setEdition(false);
      setRefus(false);
      if (message) notifier(message);
    } catch (e) {
      notifier(e instanceof Error ? e.message : "Erreur", true);
    } finally {
      setOccupe("");
    }
  }

  async function regenerer() {
    setOccupe("regen");
    try {
      const r = await fetch(`/api/posts/${post.id}/regenerer`, { method: "POST", body: JSON.stringify({ post, faits: journee.faits }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erreur);
      onMaj(j);
      notifier("Nouvelle version proposée");
    } catch (e) {
      notifier(e instanceof Error ? e.message : "Erreur", true);
    } finally {
      setOccupe("");
    }
  }

  async function copier() {
    await navigator.clipboard.writeText(`${post.titre}\n\n${post.texte}`);
    notifier("Post copié, prêt à coller");
  }

  async function publier() {
    setOccupe("maj");
    try {
      const msg = await publierPost({ titre: post.titre, texte: post.texte, contexte: `${journee.challenge} · jour ${journee.numero_jour}`, idee: post.idee });
      setOccupe("");
      await maj({ statut: "publie" }, msg);
    } catch (e) {
      notifier(e instanceof Error ? e.message : "Publication impossible", true);
    } finally {
      setOccupe("");
    }
  }

  const faitsUtilises = Array.isArray(post.faits) ? (post.faits as Fait[]) : [];
  const visuel = useMemo(() => visuelPour(post.idee, journee.faits.faits), [post.idee, journee]);

  return (
    <article className={`post statut-${post.statut} ${occupe === "regen" ? "regen" : ""}`}>
      <div className="post-tete">
        <span className="avatar"><Pictogramme taille={18} /></span>
        <div className="post-auteur">
          <b>biped</b>
          <span>{journee.challenge}</span>
        </div>
        <span className="etiquette-idee">{idee?.emoji} {idee?.nom ?? post.idee}</span>
        <span className={`statut ${post.statut}`}>{STATUTS[post.statut]}</span>
      </div>
      {pourquoi && <p className="pourquoi">✦ Choisi par {AGENT} : {pourquoi}</p>}

      {edition ? (
        <div className="edition">
          <input className="champ-titre" value={titre} onChange={(e) => setTitre(e.target.value)} />
          <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={Math.max(5, texte.split("\n").length + 2)} />
          <p className="compte-mots">{texte.trim().split(/\s+/).length} mots</p>
        </div>
      ) : (
        <div className="post-contenu">
          <div className={`post-corps ${brouillon ? "brouillon" : ""}`}>
            <h4>{post.titre}</h4>
            <p>{post.texte}</p>
          </div>
          {visuel && (
            <Visuel v={visuel} jour={`Jour ${journee.numero_jour}/${journee.faits.dureeJours}`} challenge={journee.challenge} nomFichier={`biped-${post.jour}-${post.idee}`} />
          )}
        </div>
      )}

      {post.commentaire && post.statut === "refuse" && <p className="raison">Refusé : {post.commentaire}</p>}

      {refus && (
        <div className="refus">
          <input autoFocus placeholder="Pourquoi ? (aide l'agent à mieux faire)" value={raison} onChange={(e) => setRaison(e.target.value)} />
          <button className="bouton danger" onClick={() => maj({ statut: "refuse", commentaire: raison }, "Post refusé")}>Refuser</button>
          <button className="bouton fantome" onClick={() => setRefus(false)}>Annuler</button>
        </div>
      )}

      <div className="post-actions">
        {edition ? (
          <>
            <button className="bouton primaire" disabled={!!occupe} onClick={() => maj({ titre, texte, statut: "valide" }, "Post validé avec tes modifications")}>✓ Valider</button>
            <button className="bouton secondaire" disabled={!!occupe} onClick={() => maj({ titre, texte }, "Modifications enregistrées")}>Enregistrer</button>
            <button className="bouton fantome" onClick={() => { setEdition(false); setTitre(post.titre); setTexte(post.texte); }}>Annuler</button>
          </>
        ) : (
          <>
            {(post.statut === "a_valider" || post.statut === "refuse") && (
              <button className="bouton primaire" disabled={!!occupe} onClick={() => maj({ statut: "valide" }, "Post validé")}>✓ Valider</button>
            )}
            {(post.statut === "valide" || post.statut === "publie") && (
              <button className={`bouton ${post.statut === "publie" ? "primaire" : "secondaire"}`} onClick={copier}>Copier le post</button>
            )}
            {post.statut === "valide" && (
              <button className="bouton primaire publier" disabled={!!occupe} onClick={publier}>📣 Publier</button>
            )}
            <button className="bouton secondaire" disabled={!!occupe} onClick={() => setEdition(true)}>Modifier</button>
            <button className="bouton secondaire" disabled={!!occupe} onClick={regenerer}>
              {occupe === "regen" ? <><span className="rouage" /> Réécriture…</> : "↻ Autre version"}
            </button>
            {(post.statut === "a_valider" || post.statut === "refuse") && <button className="bouton fantome" onClick={copier}>Copier</button>}
            {post.statut !== "refuse" && !refus && <button className="bouton fantome danger-texte" onClick={() => setRefus(true)}>Refuser</button>}
            {post.statut !== "a_valider" && <button className="bouton fantome" onClick={() => maj({ statut: "a_valider" })}>Remettre à valider</button>}
          </>
        )}
      </div>

      {faitsUtilises.length > 0 && (
        <details className="sources">
          <summary>Basé sur {faitsUtilises.length} fait{faitsUtilises.length > 1 ? "s" : ""} vérifié{faitsUtilises.length > 1 ? "s" : ""}{retouche ? " · retouché par toi" : ""}</summary>
          <ul>
            {faitsUtilises.map((f, i) => (
              <li key={i}>
                <b>{f.titre}</b>
                <span>{Object.entries(f.chiffres).map(([k, v]) => `${k.replaceAll("_", " ")} : ${v}`).join(" · ")}</span>
              </li>
            ))}
          </ul>
          {retouche && (
            <div className="version-ia">
              <p className="vi-titre">Version proposée à l&apos;origine</p>
              <p>{post.texte_ia}</p>
            </div>
          )}
        </details>
      )}
    </article>
  );
}
