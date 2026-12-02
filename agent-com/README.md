# Agent de com biped

Pendant un challenge, l'agent lit l'export Excel du back-office et propose chaque jour des posts
personnalisés (classement, meilleur marcheur, sport original, défi du jour…), plus un bilan à mi-parcours.
biped valide chaque post avant publication.

## Étape 1 : les faits du jour (fait)

`lib/faits.ts` lit l'export et calcule les faits du jour, sans IA. L'IA ne fera que rédiger à partir
de ces chiffres : elle ne peut pas en inventer.

Par défaut, aucun participant n'est nommé (« un membre de l'équipe X »). Les prénoms ne sortent que si
l'option est cochée.

```bash
npm install
npm run faits -- "<chemin>/export.xlsx" 2026-12-01   # en ligne de commande
npm run dev                                        # page web : http://localhost:3000
```

Limite : l'export est une photo à l'heure où il est généré. Les cumuls (points, pas) s'arrêtent là.

## Données

Le dépôt est public : aucun export n'est commité (`*.xlsx` ignoré). Le fichier envoyé sur la page n'est
pas stocké.

## Étapes suivantes

1. Rédaction de 2 posts par jour avec l'API Claude, à partir des faits.
2. Page de validation (valider, modifier, refuser) et historique dans Supabase.
3. Bilan à mi-parcours.
4. Mise en ligne sur Vercel.
