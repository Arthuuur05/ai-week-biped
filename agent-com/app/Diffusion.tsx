"use client";
// Diffusion : réglages (mode démo / réel), envoi vers chaque canal, journal des envois et onglet Connexions.
// En mode démo, rien ne part vers les participants : les emails vont à l'adresse de test, les push sur ton téléphone.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import qrcode from "qrcode-generator";
import type { Journee } from "@/lib/stockage";
import type { Alerte } from "@/lib/alertes";
import { emailsDuJour } from "@/lib/emails";
import { Pictogramme } from "./Logo";

export type Canal = "push" | "slack" | "email" | "hubspot" | "webhook";
export type Connecteurs = { push: boolean; slack: boolean; email: boolean; hubspot: boolean; webhook: boolean; base: boolean };
type Reglages = { mode: "demo" | "reel"; emailTest: string; topic: string };
type Entree = { id: string; quand: string; canal: Canal; titre: string; pour?: string; dest: string; statut: "envoye" | "simule" | "erreur"; erreur?: string };
type Meta = { titres: { titre: string; pour?: string }[]; evenement?: string; discret?: boolean };
type Bilan = { ok: number; simule: boolean };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CLE_R = "biped-diffusion-v1";
const CLE_J = "biped-journal-v1";
const lire = <T,>(cle: string, defaut: T): T => { try { return { ...defaut, ...JSON.parse(localStorage.getItem(cle) ?? "null") } as T; } catch { return defaut; } };
const lireListe = <T,>(cle: string): T[] => { try { const v = JSON.parse(localStorage.getItem(cle) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const ecrire = (cle: string, v: unknown) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch {} };

export const CANAUX: Record<Canal, { nom: string; icone: string; couleur: string }> = {
  push: { nom: "Push téléphone", icone: "📲", couleur: "#7c6af0" },
  email: { nom: "Emails", icone: "✉️", couleur: "#38bdf8" },
  slack: { nom: "Slack", icone: "💬", couleur: "#e01e5a" },
  hubspot: { nom: "HubSpot", icone: "🧲", couleur: "#ff7a59" },
  webhook: { nom: "Appli & base biped", icone: "🔗", couleur: "#22a447" },
};

type Ctx = {
  reglages: Reglages;
  regler: (r: Partial<Reglages>) => void;
  connecteurs: Connecteurs;
  journal: Entree[];
  vider: () => void;
  diffuser: (canal: Canal, elements: Record<string, unknown>[], meta: Meta) => Promise<Bilan>;
  pousserNotifs: (alertes: Alerte[]) => Promise<Bilan>;
  publierPost: (p: { titre: string; texte: string; contexte: string; idee: string }) => Promise<string>;
};
const Contexte = createContext<Ctx | null>(null);
export const useDiffusion = () => {
  const c = useContext(Contexte);
  if (!c) throw new Error("DiffusionProvider manquant");
  return c;
};

export function DiffusionProvider({ connecteurs, children }: { connecteurs?: Partial<Connecteurs>; children: ReactNode }) {
  const [reglages, setReglages] = useState<Reglages>({ mode: "demo", emailTest: "", topic: "" });
  const [journal, setJournal] = useState<Entree[]>([]);
  useEffect(() => {
    const r = lire<Reglages>(CLE_R, { mode: "demo", emailTest: "", topic: "" });
    if (!r.topic) r.topic = `biped-demo-${Math.random().toString(36).slice(2, 8)}`;
    setReglages(r);
    ecrire(CLE_R, r);
    setJournal(lireListe<Entree>(CLE_J));
  }, []);
  const regler = useCallback((r: Partial<Reglages>) => setReglages((x) => { const n = { ...x, ...r }; ecrire(CLE_R, n); return n; }), []);
  const ajouter = useCallback((e: Entree[]) => setJournal((j) => { const n = [...e, ...j].slice(0, 200); ecrire(CLE_J, n); return n; }), []);
  const c: Connecteurs = { push: true, slack: false, email: false, hubspot: false, webhook: false, base: false, ...connecteurs };

  const diffuser = useCallback(async (canal: Canal, elements: Record<string, unknown>[], meta: Meta): Promise<Bilan> => {
    const demo = reglages.mode === "demo";
    const options: Record<string, string> = {};
    if (canal === "push") options.topic = reglages.topic;
    if (canal === "webhook") options.evenement = meta.evenement ?? "studio";
    if (canal === "email" && demo) {
      if (!EMAIL.test(reglages.emailTest)) throw new Error("Indique ton adresse de test dans l'onglet Connexions");
      options.redirection = reglages.emailTest;
    }
    const dest = (pour?: string) =>
      canal === "push" ? "ton téléphone" : canal === "email" ? (demo ? reglages.emailTest : pour ?? "") : canal === "slack" ? "canal Slack" : canal === "hubspot" ? "CRM HubSpot" : "appli biped";
    const quand = new Date().toISOString();
    const entrees = (statut: Entree["statut"], erreur?: string, res?: { ok: boolean; erreur?: string }[]) =>
      meta.titres.map((t, i): Entree => ({ id: `${quand}-${canal}-${i}-${Math.random().toString(36).slice(2, 6)}`, quand, canal, titre: t.titre, pour: t.pour, dest: dest(t.pour),
        statut: res ? (res[i]?.ok ?? res[0]?.ok ? "envoye" : "erreur") : statut, erreur: res ? res[i]?.erreur : erreur }));
    let r: Response;
    try {
      r = await fetch("/api/diffuser", { method: "POST", body: JSON.stringify({ canal, elements, options }) });
    } catch {
      ajouter(entrees("erreur", "Studio injoignable"));
      throw new Error("Serveur injoignable");
    }
    const j = await r.json().catch(() => ({}));
    if (r.status === 409) { if (!meta.discret) ajouter(entrees("simule")); return { ok: elements.length, simule: true }; }
    if (!r.ok) { ajouter(entrees("erreur", j.erreur)); throw new Error(j.erreur ?? "Envoi impossible"); }
    ajouter(entrees("envoye", undefined, j.resultats));
    return { ok: Number(j.ok ?? elements.length), simule: false };
  }, [reglages, ajouter]);

  // Démo : tout arrive sur ton téléphone. Réel : le perso part dans l'appli biped (webhook), le collectif aussi en push.
  const pousserNotifs = useCallback(async (alertes: Alerte[]) => {
    const demo = reglages.mode === "demo";
    const pourPush = demo ? alertes : alertes.filter((a) => a.cible === "tous");
    let bilan: Bilan = { ok: 0, simule: false };
    if (pourPush.length)
      bilan = await diffuser("push",
        pourPush.map((a) => ({ titre: `${a.emoji} ${a.titre}`, message: a.pour && demo ? `Pour ${a.pour} · ${a.message}` : a.message })),
        { titres: pourPush.map((a) => ({ titre: `${a.emoji} ${a.titre}`, pour: a.pour ?? "Tout le monde" })) });
    if (demo) return bilan; // en démo, rien ne part vers l'appli des participants
    const w = await diffuser("webhook", alertes.map(({ cible, pour, equipe, type, titre, message }) => ({ cible, pour, equipe, type, titre, message })),
      { evenement: "notifications", titres: alertes.map((a) => ({ titre: `${a.emoji} ${a.titre}`, pour: a.pour ?? "Tout le monde" })) });
    return { ok: alertes.length, simule: w.simule };
  }, [reglages.mode, diffuser]);

  const publierPost = useCallback(async (p: { titre: string; texte: string; contexte: string; idee: string }) => {
    const s = await diffuser("slack", [{ titre: p.titre, texte: p.texte, contexte: p.contexte }], { titres: [{ titre: p.titre }] });
    const w = await diffuser("webhook", [{ type: "post", ...p }], { evenement: "post", titres: [{ titre: p.titre }] });
    const reels = [!s.simule && "Slack", !w.simule && "l'appli biped"].filter(Boolean);
    return reels.length ? `Publié sur ${reels.join(" et ")}` : "Publication simulée (Slack et appli pas encore branchés)";
  }, [diffuser]);

  const valeur = useMemo<Ctx>(() => ({ reglages, regler, connecteurs: c, journal, vider: () => { setJournal([]); ecrire(CLE_J, []); }, diffuser, pousserNotifs, publierPost }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reglages, regler, journal, diffuser, pousserNotifs, publierPost, JSON.stringify(c)]);
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

// --- petits éléments réutilisés ------------------------------------------------

export function PastilleMode({ onClick }: { onClick: () => void }) {
  const { reglages } = useDiffusion();
  return (
    <button className={`pastille-mode ${reglages.mode}`} onClick={onClick} title="Réglages d'envoi">
      <span className="point" /> {reglages.mode === "demo" ? "Mode démo" : "Envois réels"}
    </button>
  );
}

function QR({ texte, taille = 132 }: { texte: string; taille?: number }) {
  const { n, d } = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(texte);
    q.make();
    const n = q.getModuleCount();
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { n, d };
  }, [texte]);
  return (
    <svg className="qr" width={taille} height={taille} viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="QR code pour s'abonner">
      <rect x={-2} y={-2} width={n + 4} height={n + 4} rx={2} fill="#fff" />
      <path d={d} fill="#0b1020" />
    </svg>
  );
}

const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

// --- onglet Connexions ----------------------------------------------------------

export function Connexions({ journee, notifier }: { journee: Journee; notifier: (t: string, e?: boolean) => void }) {
  const { reglages, regler, connecteurs: c, journal, vider, diffuser } = useDiffusion();
  const [occupe, setOccupe] = useState<string>("");
  const [confirmerReel, setConfirmerReel] = useState(false);
  const [confirmerCrm, setConfirmerCrm] = useState(false);
  const demo = reglages.mode === "demo";
  const lienPush = `https://ntfy.sh/${reglages.topic}`;
  const membres = journee.faits.instantane?.membres ?? [];
  const derniersPush = journal.filter((e) => e.canal === "push" && e.statut === "envoye").slice(0, 3);
  const emails = useMemo(() => emailsDuJour(journee.faits), [journee]);

  async function tester(canal: Canal) {
    setOccupe(canal);
    const ctx = `${journee.challenge} · jour ${journee.numero_jour}`;
    try {
      const essai: Record<Canal, () => Promise<Bilan>> = {
        push: () => diffuser("push", [{ titre: "🎉 Ça marche !", message: `Les notifications du challenge ${journee.challenge} arrivent bien sur ce téléphone.` }], { titres: [{ titre: "🎉 Test push" }] }),
        email: () => {
          const e = emails[0];
          return diffuser("email", [{ email: reglages.emailTest, pour: e?.pour ?? "toi", sujet: e?.sujet ?? "Test biped", corps: e?.corps ?? "Ceci est un test.", pied: ctx, stats: e?.stats }], { titres: [{ titre: `Test · ${e?.sujet ?? "email"}`, pour: e?.pour }] });
        },
        slack: () => diffuser("slack", [{ titre: "🔌 Le Studio biped est branché", texte: "Les posts validés arriveront ici, prêts à être publiés.", contexte: ctx }], { titres: [{ titre: "Test Slack" }] }),
        hubspot: () => diffuser("hubspot", [{ email: reglages.emailTest, prenom: "Test", note: `Test de synchronisation depuis le Studio biped (${ctx}).` }], { titres: [{ titre: "Contact de test" }] }),
        webhook: () => diffuser("webhook", [{ type: "test", challenge: journee.challenge, jour: journee.jour }], { evenement: "test", titres: [{ titre: "Test webhook" }] }),
      };
      if ((canal === "email" || canal === "hubspot") && !EMAIL.test(reglages.emailTest)) throw new Error("Indique d'abord ton adresse de test, juste au-dessus");
      const b = await essai[canal]();
      notifier(b.simule ? (canal === "email" ? "Email pas encore parti : ajoute la clé Brevo dans Vercel (voir la carte Emails perso)" : `${CANAUX[canal].nom} : envoi simulé (pas encore branché)`) : `${CANAUX[canal].nom} : test envoyé ✓`);
    } catch (e) {
      notifier(e instanceof Error ? e.message : "Test impossible", true);
    } finally {
      setOccupe("");
    }
  }

  async function syncCrm() {
    setOccupe("hubspot");
    setConfirmerCrm(false);
    try {
      const liste = membres.filter((m) => m.email);
      const general = [...membres].sort((a, b) => b.points - a.points);
      const b = await diffuser("hubspot", liste.map((m) => ({
        email: m.email, prenom: m.qui,
        note: `${journee.challenge}, jour ${journee.numero_jour} : ${m.points} points (${general.findIndex((g) => g.qui === m.qui) + 1}e), ${m.pas.toLocaleString("fr-FR")} pas, équipe ${m.equipe}, palier ${m.palier || "aucun"}.`,
      })), { titres: [{ titre: `${liste.length} participants synchronisés` }] });
      notifier(b.simule ? "Synchronisation simulée (HubSpot pas encore branché)" : `${liste.length} fiches HubSpot à jour ✓`);
    } catch (e) {
      notifier(e instanceof Error ? e.message : "Synchronisation impossible", true);
    } finally {
      setOccupe("");
    }
  }

  const statut = (ok: boolean) => <span className={`etat-connecteur ${ok ? "ok" : "demo"}`}>{ok ? "● Branché" : "◌ Simulé en démo"}</span>;
  const bouton = (canal: Canal, texte = "Tester") => (
    <button className="bouton secondaire" disabled={!!occupe} onClick={() => tester(canal)}>{occupe === canal ? <><span className="rouage" /> Envoi…</> : texte}</button>
  );

  return (
    <section className="connexions">
      <div className="barre-outils">
        <div>
          <p className="surtitre">Tout part d&apos;ici</p>
          <h1>Connexions</h1>
        </div>
      </div>

      <div className="flux" aria-label="Schéma des connexions">
        <div className="flux-col">
          <div className="noeud ok"><span>📊</span><b>Export Excel</b><small>aujourd&apos;hui</small></div>
          <div className={`noeud ${c.base ? "ok" : ""}`}><span>🗄️</span><b>Base de données</b><small>{c.base ? "branchée" : "à brancher"}</small></div>
        </div>
        <div className="flux-liens gauche" aria-hidden><i /><i /></div>
        <div className="flux-coeur"><Pictogramme taille={30} /><b>Studio biped</b><small>rédige · relit · envoie</small></div>
        <div className="flux-liens droite" aria-hidden><i /><i /><i /><i /><i /></div>
        <div className="flux-col">
          {(["push", "email", "slack", "hubspot", "webhook"] as Canal[]).map((k) => (
            <div key={k} className={`noeud ${c[k] ? "ok" : "demo"}`}><span>{CANAUX[k].icone}</span><b>{CANAUX[k].nom}</b><small>{c[k] ? "branché" : "simulé"}</small></div>
          ))}
        </div>
      </div>

      <div className={`mode-carte ${reglages.mode}`}>
        <div className="mode-texte">
          <h3>{demo ? "🛡️ Mode démo" : "🚀 Envois réels"}</h3>
          <p>{demo
            ? "Aucun participant ne reçoit rien. Les emails partent vers ton adresse de test, les notifications arrivent sur ton téléphone."
            : "Les emails partent vers les vrais participants et les notifications perso vers l'appli biped. Chaque envoi reste déclenché à la main."}</p>
          {demo && (
            <label className="champ-test">
              <span>Ton adresse de test</span>
              <span className="champ-test-ligne">
                <input type="email" placeholder="toi@exemple.fr" value={reglages.emailTest} onChange={(e) => regler({ emailTest: e.target.value.trim() })} />
                <button type="button" className="bouton primaire" disabled={!!occupe || !EMAIL.test(reglages.emailTest)} onClick={() => tester("email")}>
                  {occupe === "email" ? <><span className="rouage" /> Envoi…</> : "✉️ M'envoyer un email test"}
                </button>
              </span>
            </label>
          )}
        </div>
        <div className="mode-actions">
          <nav className="segments" aria-label="Mode d'envoi">
            <button className={demo ? "actif" : ""} onClick={() => { regler({ mode: "demo" }); setConfirmerReel(false); }}>Démo</button>
            <button className={!demo ? "actif" : ""} onClick={() => !demo || setConfirmerReel(true)}>Réel</button>
          </nav>
          {confirmerReel && (
            <div className="confirmer">
              <span>Passer en envois réels ? Les prochains envois toucheront les participants.</span>
              <button className="bouton danger" onClick={() => { regler({ mode: "reel" }); setConfirmerReel(false); }}>Oui, passer en réel</button>
              <button className="bouton fantome" onClick={() => setConfirmerReel(false)}>Annuler</button>
            </div>
          )}
        </div>
      </div>

      <div className="grille-connecteurs">
        <article className="connecteur large">
          <div className="co-tete"><span className="co-icone" style={{ background: "rgba(124,106,240,.18)" }}>📲</span><div><h3>Push sur téléphone</h3>{statut(true)}</div></div>
          <div className="co-push">
            <div>
              <ol className="co-etapes">
                <li>Installe l&apos;appli gratuite <b>ntfy</b> (App Store ou Google Play).</li>
                <li>Scanne le QR code, ou abonne-toi au canal <code>{reglages.topic}</code>.</li>
                <li>Appuie sur Tester : la notification arrive en 2 secondes.</li>
              </ol>
              <div className="co-actions">{bouton("push", "📲 Envoyer un test")}<a className="bouton fantome" href={lienPush} target="_blank" rel="noreferrer">Ouvrir le canal</a></div>
              <p className="co-client"><b>Chez biped :</b> les mêmes messages partent dans leur appli via leur service de push, branché par le webhook.</p>
            </div>
            <QR texte={lienPush} />
            <div className="mini-tel" aria-label="Aperçu des derniers push">
              <div className="mini-tel-encoche" />
              <p className="mini-tel-heure">{new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</p>
              {derniersPush.length === 0 && <p className="mini-tel-vide">Les push envoyés s&apos;afficheront ici</p>}
              {derniersPush.map((e) => (
                <div key={e.id} className="mini-notif"><span className="notif-app"><Pictogramme taille={11} /> biped · {heure(e.quand)}</span><b>{e.titre}</b>{e.pour && <small>Pour {e.pour}</small>}</div>
              ))}
            </div>
          </div>
        </article>

        <article className="connecteur">
          <div className="co-tete"><span className="co-icone" style={{ background: "rgba(56,189,248,.16)" }}>✉️</span><div><h3>Emails perso</h3>{statut(c.email)}</div></div>
          <p>Un email designé aux couleurs biped pour chaque participant, envoyé en un clic.</p>
          <p className="co-client"><b>Pour brancher :</b> compte Brevo gratuit (300 emails/jour), puis <code>BREVO_API_KEY</code> et <code>EMAIL_EXPEDITEUR</code>. Chez biped, leur propre domaine d&apos;envoi.</p>
          <div className="co-actions">{bouton("email", "✉️ M'envoyer un exemple")}</div>
        </article>

        <article className="connecteur">
          <div className="co-tete"><span className="co-icone" style={{ background: "rgba(224,30,90,.16)" }}>💬</span><div><h3>Slack</h3>{statut(c.slack)}</div></div>
          <p>Chaque post validé part dans un canal, mis en forme, avec un clic sur « Publier ».</p>
          <p className="co-client"><b>Pour brancher :</b> un webhook entrant du canal (gratuit), dans <code>SLACK_WEBHOOK_URL</code>. Marche avec le Slack de biped comme avec le tien.</p>
          <div className="co-actions">{bouton("slack")}</div>
        </article>

        <article className="connecteur">
          <div className="co-tete"><span className="co-icone" style={{ background: "rgba(255,122,89,.16)" }}>🧲</span><div><h3>HubSpot</h3>{statut(c.hubspot)}</div></div>
          <p>Chaque participant a sa fiche contact, avec une note du jour : points, rang, pas, palier.</p>
          <p className="co-client"><b>Pour brancher :</b> CRM HubSpot gratuit, appli privée avec droits contacts, dans <code>HUBSPOT_TOKEN</code>.</p>
          <div className="co-actions">
            {bouton("hubspot")}
            {confirmerCrm ? (
              <span className="confirmer"><button className="bouton primaire" disabled={!!occupe} onClick={syncCrm}>Oui, synchroniser</button><button className="bouton fantome" onClick={() => setConfirmerCrm(false)}>Annuler</button></span>
            ) : (
              <button className="bouton fantome" disabled={!!occupe || !membres.some((m) => m.email)} onClick={() => setConfirmerCrm(true)}>Synchroniser {membres.filter((m) => m.email).length} participants</button>
            )}
          </div>
        </article>

        <article className="connecteur">
          <div className="co-tete"><span className="co-icone" style={{ background: "rgba(34,164,71,.16)" }}>🔗</span><div><h3>Appli et base biped</h3>{statut(c.webhook)}</div></div>
          <p>Posts publiés et notifications envoyés en JSON à leur appli ou à leur base de données, en temps réel.</p>
          <p className="co-client"><b>Pour brancher :</b> l&apos;adresse de réception de leur équipe technique dans <code>WEBHOOK_URL</code>, sécurisée par <code>WEBHOOK_SECRET</code>.</p>
          <div className="co-actions">{bouton("webhook")}</div>
        </article>

        <article className="connecteur">
          <div className="co-tete"><span className="co-icone" style={{ background: "rgba(251,191,36,.16)" }}>🗄️</span><div><h3>Données du challenge</h3><span className={`etat-connecteur ${c.base ? "ok" : "demo"}`}>{c.base ? "● Historique enregistré" : "◌ Mémoire du navigateur"}</span></div></div>
          <p>Aujourd&apos;hui, l&apos;export Excel suffit : il contient tout ce qu&apos;il faut.</p>
          <p className="co-client"><b>Chez biped :</b> lecture directe de leur base (Postgres, MySQL) ou de leur API à la place de l&apos;export, pour que tout tourne seul plusieurs fois par jour.</p>
        </article>
      </div>

      <div className="journal">
        <div className="journal-tete">
          <h3>Journal des envois <span className="compteur">{journal.length}</span></h3>
          {journal.length > 0 && <button className="bouton fantome" onClick={vider}>Vider</button>}
        </div>
        {journal.length === 0 ? (
          <p className="journal-vide">Rien n&apos;est encore parti. Teste un canal ou pousse une notification.</p>
        ) : (
          <ul>
            {journal.slice(0, 40).map((e) => (
              <li key={e.id} className={`j-${e.statut}`}>
                <span className="j-icone" style={{ background: `${CANAUX[e.canal].couleur}22` }}>{CANAUX[e.canal].icone}</span>
                <span className="j-titre"><b>{e.titre}</b><small>{e.pour ? `Pour ${e.pour} · ` : ""}{e.statut === "simule" ? "simulé" : e.dest}{e.erreur ? ` · ${e.erreur}` : ""}</small></span>
                <span className="j-statut">{e.statut === "envoye" ? "✓ Envoyé" : e.statut === "simule" ? "Simulé" : "Échec"}</span>
                <time>{heure(e.quand)}</time>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
