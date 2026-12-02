# Carnet Sport

Web-app perso (PWA) pour suivre mes séances de musculation, ma progression et mon poids.
Installée sur l'iPhone via Safari → Partager → « Sur l'écran d'accueil ». Fonctionne hors ligne.

- **Données** : stockées uniquement sur le téléphone (IndexedDB). Rien n'est envoyé sur un serveur.
  Sauvegarde : onglet *Plus* → *Exporter une sauvegarde* (vers iCloud Drive).
- **Programme** : les 5 séances (dimanche → jeudi) et les exercices sont préchargés au premier lancement
  (voir `src/db.ts`), puis modifiables dans l'appli.

## Développement

```bash
npm install
npm run dev      # http://localhost:5173/carnet-sport/
npm run build
```

Déploiement automatique sur GitHub Pages à chaque push sur `main` (`.github/workflows/deploy.yml`).

## Crédits

Photos de démonstration des exercices : [free-exercise-db](https://github.com/yuhonas/free-exercise-db)
(domaine public, Unlicense), redimensionnées dans `public/demos/`.
