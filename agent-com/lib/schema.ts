// Crée les tables Supabase au premier lancement, si la base est reliée au projet Vercel
// (l'intégration Supabase de Vercel fournit POSTGRES_URL). Sans cette variable, on suppose
// que la migration supabase/migrations/0002_posts_agent_com.sql a été appliquée à la main.
import postgres from "postgres";

const SQL = `
create table if not exists journees_com (
  challenge text not null,
  jour date not null,
  numero_jour int,
  faits jsonb not null,
  modifie_le timestamptz not null default now(),
  primary key (challenge, jour)
);
create table if not exists posts_com (
  id uuid primary key,
  challenge text not null,
  jour date not null,
  numero_jour int,
  idee text not null,
  titre text not null,
  texte text not null,
  texte_ia text not null,
  faits jsonb,
  statut text not null default 'a_valider' check (statut in ('a_valider', 'valide', 'refuse', 'publie')),
  commentaire text,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);
create index if not exists posts_com_challenge_jour on posts_com (challenge, jour);
alter table journees_com enable row level security;
alter table posts_com enable row level security;
grant select, insert, update, delete on table journees_com, posts_com to service_role;
notify pgrst, 'reload schema';
`;

let pret: Promise<void> | null = null;

export function preparerSchema(): Promise<void> {
  const url = process.env.POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL;
  if (!url) return Promise.resolve();
  pret ??= (async () => {
    const sql = postgres(url, { ssl: "require", max: 1, prepare: false, onnotice: () => {} });
    try {
      await sql.unsafe(SQL);
    } finally {
      await sql.end();
    }
  })().catch((e) => {
    pret = null; // on réessaiera à la prochaine requête
    throw new Error(`Création des tables Supabase impossible : ${e instanceof Error ? e.message : e}`);
  });
  return pret;
}
