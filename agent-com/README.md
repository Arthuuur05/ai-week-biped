# Agent de com biped

Pendant un challenge, l'agent lit l'export Excel du back-office et propose chaque jour des posts
personnalisés (classement, meilleur marcheur, sport original, défi du jour…), plus un bilan à mi-parcours.
biped valide chaque post avant publication.

## Ce qui marche

1. **Faits du jour** (`lib/faits.ts`) : le code lit l'export et calcule les chiffres (classement, meilleur
   marcheur, sport original, défis, quiz…). Aucune IA ici.
2. **Idées de posts** (`lib/idees.ts`) : 13 idées (classement, remontada, sport original, relance
   bienveillante, palier proche, bilan à mi-parcours…). Chaque jour le code choisit les idées possibles avec
   les faits, les moins utilisées dans l'historique, sans deux posts sur le même fait le même jour. Le bilan
   à mi-parcours (chiffres cumulés depuis le début) passe en premier le jour du milieu, ou à la demande.
   Les posts visent la pleine journée : biped publie déjà un bilan chaque soir.
3. **Rédaction** (`lib/redaction.ts`) : Claude rédige chaque post à partir des seuls faits de l'idée, avec
   les 6 derniers posts pour éviter les répétitions. Sans clé API, l'agent produit des brouillons qui listent
   les faits, pour tester l'interface.
4. **Validation** (`/validation`) : biped relit, modifie, valide ou refuse (avec commentaire), copie le post.
   Le texte d'origine de l'IA est gardé pour voir ce qui a été corrigé.
5. **Historique** (`lib/stockage.ts`) : Supabase si configuré (table `posts_com`,
   `../supabase/migrations/0002_posts_agent_com.sql`), sinon un fichier local `.data/posts.json`.

Par défaut, aucun participant n'est nommé (« un membre de l'équipe X »). Les prénoms ne sortent que si
l'option est cochée.

## Lancer

```bash
cp .env.example .env.local      # puis y mettre ANTHROPIC_API_KEY (jamais commité)
npm install
npm run dev                     # http://localhost:3000 : Générer, puis Valider les posts
npm run faits -- "<chemin>/export.xlsx" 2026-12-01   # faits seuls, en ligne de commande
```

Limite : l'export est une photo à l'heure où il est généré. Les cumuls (points, pas) s'arrêtent là.

## Données

Le dépôt est public : aucun export n'est commité (`*.xlsx` ignoré). Le fichier envoyé sur la page n'est
pas stocké ; seuls les posts et les faits agrégés qu'ils citent le sont.

## Étapes suivantes

1. Brancher Supabase (variables `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).
2. Mise en ligne sur Vercel (racine du projet : `agent-com`), avec un accès protégé.
3. Envoi des posts validés sur Slack (option).
