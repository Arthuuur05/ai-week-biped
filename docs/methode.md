# Méthode : taux de renouvellement (16 %)

**Définition (brief, p. 23).** Entreprises avec au moins 2 challenges en 12 mois / toutes les entreprises.

**Source.** Ventes signées dans HubSpot (`hubspot_deals.csv`), seule source qui couvre plus de 12 mois.
L'appli ne contient des challenges clients que depuis le 14/09/2026 (70 jours) : elle donnerait 2 %, mécaniquement trop bas.

1. Un challenge = un deal signé (159), dont on garde 150 : retrait des deals sans entreprise ou sans date (5),
   des deals « CAUSE » à 0 € (3, associations bénéficiaires) et d'un team building physique (1).
2. Un client = un groupe (établissements LNA Santé fusionnés) : 117 clients.
3. Deux ventes au même client à moins de 30 jours = une seule opération.
4. 19 clients ont 2 opérations à 12 mois d'écart au plus : **19 / 117 = 16 %**, contre plus de 50 % annoncés
   par biped (FAQ de agence-biped.com, sans période ni méthode).

Limites : 2026 n'est pas terminée (dernière vente le 14/11/2026) ; une vente non saisie dans HubSpot n'est pas vue.
