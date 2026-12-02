-- Agent de com biped : journées (faits calculés depuis l'export) et posts proposés.
-- Par défaut les posts ne nomment que des équipes (aucun nom de participant).
-- Accès uniquement côté serveur (clé secrète) : RLS activé, aucune policy publique.

create table if not exists journees_com (
  challenge text not null,
  jour date not null,
  numero_jour int,
  faits jsonb not null,          -- faits du jour calculés par le code (chiffres agrégés)
  modifie_le timestamptz not null default now(),
  primary key (challenge, jour)
);

create table if not exists posts_com (
  id uuid primary key,
  challenge text not null,
  jour date not null,
  numero_jour int,
  idee text not null,            -- type d'idée (classement_equipes, sport_original…), sert à varier
  titre text not null,
  texte text not null,           -- version actuelle (éventuellement modifiée par biped)
  texte_ia text not null,        -- version rédigée par l'IA
  faits jsonb,                   -- les chiffres sur lesquels le post s'appuie
  statut text not null default 'a_valider' check (statut in ('a_valider', 'valide', 'refuse', 'publie')),
  commentaire text,              -- raison d'un refus, remarque de biped
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);

create index if not exists posts_com_challenge_jour on posts_com (challenge, jour);

alter table journees_com enable row level security;
alter table posts_com enable row level security;
-- Les nouveaux projets Supabase n'ouvrent plus les tables à l'API par défaut.
grant select, insert, update, delete on table journees_com, posts_com to service_role;
notify pgrst, 'reload schema';
