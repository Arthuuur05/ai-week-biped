// Historique des posts et de leur statut. Supabase si les variables sont présentes,
// sinon un fichier local (.data/posts.json, ignoré par git) pour travailler sans base.
import { createClient } from "@supabase/supabase-js";
import { promises as fs } from "fs";
import path from "path";

export type Statut = "a_valider" | "valide" | "refuse" | "publie";

export type Post = {
  id: string;
  challenge: string;
  jour: string; // AAAA-MM-JJ
  numero_jour: number;
  idee: string;
  titre: string;
  texte: string;
  texte_ia: string; // version d'origine, pour mesurer ce que biped modifie
  faits: unknown;
  statut: Statut;
  commentaire: string | null;
  cree_le: string;
  modifie_le: string;
};

const TABLE = "posts_com";

function supabase() {
  const url = process.env.SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && cle ? createClient(url, cle, { auth: { persistSession: false } }) : null;
}

export function modeStockage() {
  return supabase() ? "Supabase" : process.env.VERCEL ? "temporaire (Supabase pas encore branché)" : "fichier local";
}

// --- fichier local ---
// Sur Vercel seul /tmp est inscriptible, et il est effacé à chaque redémarrage : y brancher Supabase.
const FICHIER = process.env.VERCEL ? "/tmp/agent-com/posts.json" : path.join(process.cwd(), ".data", "posts.json");
async function lireLocal(): Promise<Post[]> {
  try {
    return JSON.parse(await fs.readFile(FICHIER, "utf8"));
  } catch {
    return [];
  }
}
async function ecrireLocal(posts: Post[]) {
  await fs.mkdir(path.dirname(FICHIER), { recursive: true });
  await fs.writeFile(FICHIER, JSON.stringify(posts, null, 2));
}

// --- API ---
export async function listerPosts(filtre: { challenge?: string } = {}): Promise<Post[]> {
  const sb = supabase();
  if (sb) {
    let q = sb.from(TABLE).select("*").order("jour", { ascending: false }).order("cree_le", { ascending: true });
    if (filtre.challenge) q = q.eq("challenge", filtre.challenge);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data as Post[];
  }
  const tous = await lireLocal();
  return tous
    .filter((p) => !filtre.challenge || p.challenge === filtre.challenge)
    .sort((a, b) => b.jour.localeCompare(a.jour) || a.cree_le.localeCompare(b.cree_le));
}

export async function ajouterPosts(nouveaux: Omit<Post, "id" | "cree_le" | "modifie_le" | "statut" | "commentaire">[]): Promise<Post[]> {
  const maintenant = new Date().toISOString();
  const posts: Post[] = nouveaux.map((p) => ({
    ...p,
    id: crypto.randomUUID(),
    statut: "a_valider",
    commentaire: null,
    cree_le: maintenant,
    modifie_le: maintenant,
  }));
  const sb = supabase();
  if (sb) {
    const { error } = await sb.from(TABLE).insert(posts);
    if (error) throw new Error(error.message);
    return posts;
  }
  await ecrireLocal([...(await lireLocal()), ...posts]);
  return posts;
}

export async function modifierPost(id: string, champs: Partial<Pick<Post, "titre" | "texte" | "statut" | "commentaire">>): Promise<Post> {
  const maj = { ...champs, modifie_le: new Date().toISOString() };
  const sb = supabase();
  if (sb) {
    const { data, error } = await sb.from(TABLE).update(maj).eq("id", id).select().single();
    if (error) throw new Error(error.message);
    return data as Post;
  }
  const tous = await lireLocal();
  const i = tous.findIndex((p) => p.id === id);
  if (i < 0) throw new Error("Post introuvable");
  tous[i] = { ...tous[i], ...maj };
  await ecrireLocal(tous);
  return tous[i];
}
