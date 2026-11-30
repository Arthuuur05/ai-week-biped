# Méthode : taux de renouvellement (17 %)

**Définition (brief, p. 23).** Entreprises avec au moins 2 challenges en 12 mois / toutes les entreprises.

**Source.** Ventes HubSpot (`hubspot_deals.csv`), seule source qui couvre plus de 12 mois. L'appli ne contient
des challenges clients que depuis le 14/09/2026 (70 jours).

1. Un challenge = un deal « Fermé gagné », avec entreprise, date et montant payé > 0 € : 138 sur 159.
   Exclus : sans entreprise ou date (5), gagnés à 0 € / participations offertes (10), deals « CAUSE »
   d'associations bénéficiaires (5), team building physique (1).
2. Un client = un groupe (LNA Santé fusionné) : 106 clients payants, aucun prospect.
3. Deux ventes à moins de 30 jours d'écart = une seule opération.
4. 18 clients ont 2 opérations à 12 mois d'écart au plus : **18 / 106 = 17 %**, contre plus de 50 % annoncés.
