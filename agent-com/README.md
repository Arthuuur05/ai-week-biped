# Écho, l'agent de com de l'agence Foulée pour biped

Pendant un challenge, l'agent lit l'export Excel du back-office et propose chaque jour des posts
personnalisés (classement, meilleur marcheur, sport original, défi du jour…), plus un bilan à mi-parcours.
biped valide chaque post avant publication.

## Ce qui marche

Une seule page, le **studio de posts** :

1. **Importer l'export** (glisser-déposer). Le code calcule les faits du jour (`lib/faits.ts`), sans IA, et les
   enregistre pour le jour de l'export. Le fichier n'est pas conservé.
2. **Tableau de bord du challenge** : jour X sur Y, classement des équipes, chiffres du jour, sports pratiqués.
3. **Posts proposés tout seuls** : aucun bouton à cliquer. À chaque export, l'agent note toutes les idées
   réalisables (`lib/choix.ts` : duel serré, sport jamais vu, palier tout proche, bilan de mi-parcours…, moins de
   points pour une idée déjà utilisée la veille), garde les 2 meilleures sur des sujets différents, les rédige
   (`lib/redaction.ts`) et prévient l'équipe sur Slack (`lib/proposer.ts`). Chaque post a ses boutons « Publier » et « Refuser » dans
   Slack : le clic arrive sur `/api/slack` (signature Slack vérifiée avec `SLACK_SIGNING_SECRET`), passe le post en
   « Publié » dans le Studio, l'envoie à l'appli biped si `WEBHOOK_URL` est branché, et affiche qui a publié.
   La raison du choix est affichée sous chaque post. Demain, la même fonction tournera sur la base biped en direct
   (`POST /api/proposer`, appelable par une tâche planifiée) au lieu de l'export.
4. **Relecture** : valider, modifier, demander une autre version, refuser avec une raison, copier le post.
   Le texte d'origine de l'IA et les faits utilisés restent visibles sous chaque post.
5. **Historique** dans Supabase (`lib/stockage.ts`, tables `journees_com` et `posts_com`). Si la base est reliée
   au projet Vercel, les tables sont créées automatiquement au premier lancement (`lib/schema.ts`). Sans
   Supabase, un fichier local `.data/base.json` prend le relais.

Les posts citent les prénoms des participants (jamais de nom de famille). Pour rester anonyme (« un membre de
l'équipe X »), envoyer `prenoms=off` avec l'export. En mode démo, les adresses e-mail sont masquées à l'écran.

## Accès

Tout le Studio et ses API sont fermés par un mot de passe d'équipe (`STUDIO_MOT_DE_PASSE` dans Vercel). Seul
`/api/slack` reste ouvert, car chaque clic y est vérifié avec la signature Slack (`SLACK_SIGNING_SECRET`).

## Lancer

```bash
cp .env.example .env.local      # puis y mettre ANTHROPIC_API_KEY (jamais commité)
npm install
npm run dev                     # http://localhost:3000
npm run faits -- "<chemin>/export.xlsx" 2026-12-01   # faits seuls, en ligne de commande
```

Limite : l'export est une photo à l'heure où il est généré. Les cumuls (points, pas) s'arrêtent là.

## Données

Le dépôt est public : aucun export n'est commité (`*.xlsx` ignoré). Le fichier envoyé sur la page n'est
pas stocké ; seuls les posts et les faits agrégés qu'ils citent le sont.

## Étapes suivantes

1. Relier une base Supabase au projet Vercel (Storage > Supabase) : variables `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY` et `POSTGRES_URL` ajoutées automatiquement.
2. Mise en ligne sur Vercel (racine du projet : `agent-com`), avec un accès protégé.
3. Lecture directe de la base biped à la place de l'export, plusieurs fois par jour, via `POST /api/proposer`.
