-- Agent de com biped : posts proposés pendant un challenge et leur validation.
-- Par défaut les posts ne nomment que des équipes (aucun nom de participant).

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

-- Accès uniquement côté serveur (clé service_role) : pas de lecture publique.
alter table posts_com enable row level security;
