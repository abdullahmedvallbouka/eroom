# Consignes pour ce dépôt

**Avant toute action, lire [docs/DEFI.md](docs/DEFI.md)** : énoncé du défi EROOM et grille de conformité. Chaque modification doit laisser les quatre éléments attendus satisfaits. La méthode de mesure est dans [docs/METHODE.md](docs/METHODE.md) et les poids mesurés dans [docs/SUIVI-POIDS.md](docs/SUIVI-POIDS.md).

- Ne jamais gonfler artificiellement la première page, ni modifier un contenu pour atteindre un poids donné.
- Ne jamais remplacer une mesure réelle par une simulation.
- Ne pas déclarer la conformité finale avant la mesure de la version déployée.
- Ne demander ni stocker aucun identifiant.
- Après une modification qui change un poids : `npm run check`, puis `node scripts/cdp-parcours.mjs --scenario=tous` (serveur `npm run serve`), puis mettre à jour `docs/SUIVI-POIDS.md`.
- Commit uniquement à la demande.
