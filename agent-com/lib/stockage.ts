// Stockage : Supabase si les variables sont présentes, sinon un fichier JSON local
// (.data/ en local, /tmp sur Vercel, effacé aux redémarrages).
import { createClient } from "@supabase/supabase-js";
import { promises as fs } from "fs";
import path from "path";
import type { FaitsDuJour } from "./faits";
import { preparerSchema } from "./schema";
import { calculerAlertes } from "./alertes";

export type Statut = "a_valider" | "valide" | "refuse" | "publie";

export type Post = {
  id: string;
  challenge: string;
  jour: string; // AAAA-MM-JJ
  numero_jour: number;
  idee: string;
  titre: string;
  texte: string;
  texte_ia: string; // version d'origine, pour voir ce que biped corrige
  faits: unknown;
  statut: Statut;
  commentaire: string | null;
  cree_le: string;
  modifie_le: string;
};

// Une journée = les faits calculés depuis un export, pour régénérer sans renvoyer le fichier.
export type Journee = { challenge: string; jour: string; numero_jour: number; faits: FaitsDuJour; modifie_le: string };

const T_POSTS = "posts_com";
const T_JOURNEES = "journees_com";

function supabase() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  return url && cle ? createClient(url, cle, { auth: { persistSession: false } }) : null;
}

// Client Supabase prêt à l'emploi (tables créées si besoin), ou null en mode local.
async function base() {
  const sb = supabase();
  if (sb) await preparerSchema();
  return sb;
}

export function modeStockage(): "supabase" | "local" | "temporaire" {
  return supabase() ? "supabase" : process.env.VERCEL ? "temporaire" : "local";
}

// --- fichier local ---
const DOSSIER = process.env.VERCEL ? "/tmp/agent-com" : path.join(process.cwd(), ".data");
type Base = { posts: Post[]; journees: Journee[] };
async function lire(): Promise<Base> {
  try {
    const b = JSON.parse(await fs.readFile(path.join(DOSSIER, "base.json"), "utf8"));
    return { posts: b.posts ?? [], journees: b.journees ?? [] };
  } catch {
    return { posts: [], journees: [] };
  }
}
async function ecrire(b: Base) {
  await fs.mkdir(DOSSIER, { recursive: true });
  await fs.writeFile(path.join(DOSSIER, "base.json"), JSON.stringify(b, null, 2));
}

function verifier<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(`Supabase : ${r.error.message}`);
  return r.data as T;
}

// --- journées ---
export async function enregistrerJournee(f: FaitsDuJour, secours?: FaitsDuJour): Promise<Journee> {
  // Notifications : on compare avec la photo de l'import précédent (même jour, sinon le dernier jour connu).
  if (f.instantane) {
    const memeJour = (await lireJournee(f.challenge, f.jour))?.faits ?? (secours?.jour === f.jour ? secours : null);
    const avant = memeJour?.instantane ?? (await listerJournees()).find((x) => x.challenge === f.challenge && x.jour < f.jour)?.faits.instantane;
    f.precedent = avant && avant.le !== f.instantane.le ? avant : memeJour?.precedent;
    f.alertes = calculerAlertes(f.instantane, f.precedent);
  }
  const j: Journee = { challenge: f.challenge, jour: f.jour, numero_jour: f.numeroJour, faits: f, modifie_le: new Date().toISOString() };
  const sb = await base();
  if (sb) {
    verifier(await sb.from(T_JOURNEES).upsert(j, { onConflict: "challenge,jour" }));
    return j;
  }
  const b = await lire();
  b.journees = [...b.journees.filter((x) => !(x.challenge === j.challenge && x.jour === j.jour)), j];
  await ecrire(b);
  return j;
}

export async function listerJournees(): Promise<Journee[]> {
  const sb = await base();
  const tri = (a: Journee, b: Journee) => b.jour.localeCompare(a.jour);
  if (sb) return verifier(await sb.from(T_JOURNEES).select("*").order("jour", { ascending: false })) as Journee[];
  return (await lire()).journees.sort(tri);
}

export async function lireJournee(challenge: string, jour: string): Promise<Journee | null> {
  const sb = await base();
  if (sb) return verifier(await sb.from(T_JOURNEES).select("*").eq("challenge", challenge).eq("jour", jour).maybeSingle()) as Journee | null;
  return (await lire()).journees.find((x) => x.challenge === challenge && x.jour === jour) ?? null;
}

// --- posts ---
export async function listerPosts(filtre: { challenge?: string } = {}): Promise<Post[]> {
  const sb = await base();
  if (sb) {
    let q = sb.from(T_POSTS).select("*").order("jour", { ascending: false }).order("cree_le", { ascending: false });
    if (filtre.challenge) q = q.eq("challenge", filtre.challenge);
    return verifier(await q) as Post[];
  }
  return (await lire()).posts
    .filter((p) => !filtre.challenge || p.challenge === filtre.challenge)
    .sort((a, b) => b.jour.localeCompare(a.jour) || b.cree_le.localeCompare(a.cree_le));
}

export async function ajouterPosts(nouveaux: Omit<Post, "id" | "cree_le" | "modifie_le" | "statut" | "commentaire">[]): Promise<Post[]> {
  const maintenant = new Date().toISOString();
  const posts: Post[] = nouveaux.map((p) => ({ ...p, id: crypto.randomUUID(), statut: "a_valider", commentaire: null, cree_le: maintenant, modifie_le: maintenant }));
  const sb = await base();
  if (sb) {
    verifier(await sb.from(T_POSTS).insert(posts));
    return posts;
  }
  const b = await lire();
  b.posts.push(...posts);
  await ecrire(b);
  return posts;
}

export async function lirePost(id: string): Promise<Post | null> {
  const sb = await base();
  if (sb) return verifier(await sb.from(T_POSTS).select("*").eq("id", id).maybeSingle()) as Post | null;
  return (await lire()).posts.find((p) => p.id === id) ?? null;
}

export async function modifierPost(
  id: string,
  champs: Partial<Pick<Post, "titre" | "texte" | "texte_ia" | "statut" | "commentaire">>,
  secours?: Post, // copie envoyée par le navigateur si le serveur a perdu le post (mode sans base)
): Promise<Post> {
  const maj = { ...champs, modifie_le: new Date().toISOString() };
  const sb = await base();
  if (sb) return verifier(await sb.from(T_POSTS).update(maj).eq("id", id).select().single()) as Post;
  const b = await lire();
  let i = b.posts.findIndex((p) => p.id === id);
  if (i < 0 && secours?.id === id) i = b.posts.push(secours) - 1;
  if (i < 0) throw new Error("Post introuvable");
  b.posts[i] = { ...b.posts[i], ...maj };
  await ecrire(b);
  return b.posts[i];
}
