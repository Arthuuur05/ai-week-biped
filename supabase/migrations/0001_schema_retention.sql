-- Schéma de l'agent de rétention biped. Données pseudonymisées uniquement :
-- aucun nom de personne, aucun e-mail, aucun nom d'entreprise. La correspondance
-- pseudonyme -> nom réel (mapping_prive.csv) reste chez biped, hors Supabase.

create table if not exists clients (
  client_id text primary key,               -- ex. CLI-3fa9c2d1
  secteur text,
  effectif text,
  nb_deals_gagnes int,
  annees_achat text,
  premier_achat date,
  dernier_achat date,
  montant_dernier numeric,
  montant_total numeric,
  relance_ouverte boolean,
  relance_proba numeric,
  relance_creee_le date,
  relances_perdues int,
  dernier_contact_commercial date,
  app_nb_challenges int,
  app_taux_activation numeric,
  app_part_vus_apres_fin numeric
);

create table if not exists engagement_app (
  client_id text references clients(client_id),
  challenge_id text,
  challenge text,
  format text,
  date_debut date,
  date_fin date,
  termine boolean,
  invites int, rejoints int, inscrits int, retires int, actifs int,
  taux_activation numeric,
  tenue_fin_vs_debut numeric,
  part_vus_apres_fin numeric,
  points_moy numeric,
  primary key (client_id, challenge_id)
);

create table if not exists scores (
  client_id text primary key references clients(client_id),
  score_risque int not null,
  priorite text not null check (priorite in ('haute','moyenne','basse')),
  raisons text,
  relancer_avant date,
  calcule_le timestamptz default now()
);

-- Ce que l'agent propose, et ce que l'humain décide : rien ne part sans validation.
create table if not exists propositions_agent (
  id bigint generated always as identity primary key,
  client_id text references clients(client_id),
  cree_le timestamptz default now(),
  action text not null,                     -- ex. email_relance, tache_hubspot
  brouillon text not null,                  -- texte rédigé par l'agent, avec placeholders {{nom_client}}
  justification text,                       -- chiffres utilisés, tous tirés des tables ci-dessus
  statut text not null default 'a_valider' check (statut in ('a_valider','validee','modifiee','refusee','envoyee')),
  valide_par text,
  valide_le timestamptz,
  commentaire_humain text
);

alter table clients enable row level security;
alter table engagement_app enable row level security;
alter table scores enable row level security;
alter table propositions_agent enable row level security;
-- Aucune policy pour le rôle anon : seules les fonctions serveur (service role) lisent et écrivent.
