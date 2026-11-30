# Agent de rétention biped (AI Week)

Un agent qui repère les clients de biped qui risquent de ne pas refaire de challenge, explique pourquoi
avec des chiffres, et prépare une relance qu'un commercial valide avant tout envoi.

## Ce qu'on a mesuré (lundi)

- **Renouvellement : 17 %** des clients payants ont fait au moins 2 challenges en 12 mois (18/106, ventes signées
  HubSpot, définition du brief), contre plus de 50 % annoncés. Calcul : `pipeline/taux_renouvellement.py`.
- Pendant un challenge, l'engagement est bon (93 % des invités rejoignent, 91 % des inscrits actifs).
  Après, seuls **24 % des participants** reviennent dans l'appli.
- 29 % des clients partis n'ont eu aucune nouvelle opportunité ouverte dans HubSpot.

## Données : rien dans ce dépôt

Le dépôt est **public**. Les données biped contiennent des noms et des e-mails : elles restent sur
l'ordinateur et ne sont jamais commitées (`.gitignore`). Le pipeline produit des tables
**pseudonymisées** (identifiants `CLI-xxxxxxxx`, sans nom ni e-mail). La correspondance vers les vrais noms
(`mapping_prive.csv`) reste chez biped.

## Lancer

```bash
export BIPED_DATA_DIR="$HOME/Desktop/ai week"   # contient EXPORT DEV/, APP BIPED/, HUBSPOT/
export BIPED_SALT="une-phrase-secrete"          # ne jamais la commiter
python3 -m pipeline.build      # -> $BIPED_DATA_DIR/SORTIES_PSEUDO/{clients,engagement_app,scores,mapping_prive}.csv
python3 -m pipeline.backtest   # teste le score sur 2025 -> 2026
```

Python 3.10+, bibliothèque standard uniquement.

## Contenu

| Fichier | Rôle |
| --- | --- |
| `pipeline/engagement_app.py` | Engagement appli par entreprise et challenge (activation, tenue, retour après la fin) |
| `pipeline/clients_hubspot.py` | Historique commercial par client : achats, relances, derniers contacts |
| `pipeline/score.py` | Score de risque 0-100 à règles explicites ; chaque point a une raison lisible |
| `pipeline/build.py` | Assemble, pseudonymise et écrit les tables |
| `pipeline/taux_renouvellement.py` | Le taux de renouvellement retenu (17 %), avec fichiers de vérification |
| `pipeline/backtest.py` | Se place au 31/12/2025 et vérifie qui a vraiment racheté |
| `supabase/migrations/` | Schéma Supabase, dont la table des propositions à valider |
| `docs/methode.md` | Méthode du taux de renouvellement et limites |

## Fiabilité du score (backtest 31/12/2025 -> 2026, 56 clients)

| Priorité | Clients | Partis |
| --- | --- | --- |
| haute | 6 | 6 (100 %) |
| moyenne | 37 | 27 (73 %) |
| basse | 13 | 8 (62 %) |

Le score classe correctement les cas extrêmes mais reste peu discriminant au milieu : 56 clients, et le
backtest ne voit pas l'appli (lancée en juin 2026). À refaire avec l'historique complet.
