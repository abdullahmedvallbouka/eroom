# EROOM — Le musée des réussites de l'Humanité · Équipe 404

Musée numérique en six salles (sujet national de La Nuit de l'Info 2026), conçu pour le défi EROOM : chaque visite est mesurée en conditions réelles (Resource Timing), affichée en permanence et soumise à la règle du défi `W(n) ≤ max(⅔ × W(n−1), S)`, appliquée sous une forme plus stricte : `W(n) ≤ S` pour toute page après la première, avec S = 12 000 o, seuil fixe confirmé par la mesure de la version déployée. Un tableau de bord permanent affiche le seuil fixe, le poids de la page, sa limite (le seuil fixe dès la deuxième page), le total de la session et le poids de chaque page visitée ; le bouton « Recommencer à zéro » remet la visite au début.

SPA Vanilla JS + Vite, sans dépendance d'exécution. Lien vers l'application principale : à renseigner dans `eroom.config.json` (`projetPrincipal`).

## Commandes

| Commande | Rôle |
|---|---|
| `npm install` | Installe Vite (seule dépendance, de développement) |
| `npm run dev` | Serveur de développement (**non compressé : ne pas l'utiliser pour mesurer**) |
| `npm run build` | Build de production dans `dist/`. Le manifeste Vite est déplacé vers `.eroom/` (non publié) par `scripts/postbuild.mjs` |
| `npm run serve` | Sert `dist/` en local : Brotli, ETag/304, en-têtes de `_headers` (mêmes règles que `vercel.json`) — http://localhost:4173 |
| `node scripts/serve.mjs 4174 --delai=800` | Idem, avec 800 ms de latence sur les modules de page (test des requêtes tardives) |
| `npm test` | Tests des règles EROOM (node:test, sans dépendance) |
| `npm run budget` | Budget statique des ressources réelles de `dist/` (commun + pages, `eroom.config.json`) |
| `npm run check` | Tests + build + budget |
| `npm run verif` | Parcours de validation dans Edge/Chrome headless, comparaison app ↔ DevTools (CDP) et contrôles automatiques |
| `node scripts/illustrations.mjs` | Régénère les illustrations SVG originales des salles (`src/pages/img/`) |
| `node scripts/cdp-parcours.mjs [url] --scenario=tous` | Tous les parcours : validation, rechargements, remise à zéro, linéaire, libres, entrées directes, mesure indisponible (local uniquement) |
| `node scripts/cdp-parcours.mjs http://localhost:4174/ --scenario=tardif` | Requête tardive (serveur lancé avec `--delai=800`) |

## Méthode de mesure (résumé — détail dans [docs/METHODE.md](docs/METHODE.md), suivi dans [docs/SUIVI-POIDS.md](docs/SUIVI-POIDS.md), sources des contenus dans [docs/SOURCES.md](docs/SOURCES.md))

- Source : `PerformanceObserver` (`navigation` + `resource`, `buffered: true`).
- Octets transférés d'une réponse = `transferSize`. Selon la spec, c'est **le corps encodé + un forfait fixe de 300 o** pour les en-têtes, pas leur taille réelle. Vérifié : `transferSize − encodedBodySize = 300` sur chaque réponse réseau.
- **Poids d'une page** (« Cette page », comparé par la règle) = taille complète de toutes ses ressources, même servies par le cache : `transferSize`, ou corps encodé + 300 o pour une ressource en cache. Une salle revisitée garde donc son poids. **Total de la session** = somme des poids des pages vues ; les octets réellement transférés sont affichés en dessous.
- Statuts :
  - `réseau` (`transferSize > 0`) ;
  - `cache confirmé` (`transferSize = 0` **et** `deliveryType = "cache"`) ;
  - `indéterminé` (0 sans confirmation) ;
  - `mesure indisponible` (API absente ou ressource opaque).
- Un transfert « indéterminé » n'est jamais ajouté au total (affiché « non confirmé »), mais la taille de la ressource reste connue. Une ressource dont la taille est inconnue (opaque) rend la visite **« non concluante »**, sauf si le reste de la page dépasse déjà la limite, auquel cas c'est une violation.
- Attribution : une requête appartient à la visite pendant laquelle elle a **commencé** (`startTime ≥ t0` de la visite). Si elle se termine après le changement de page, elle est marquée « tardive » et les verdicts sont recalculés.
- Limite de la visite n ≥ 2 : S = 12 000 o (`eroom.config.json`), plus stricte que la règle du défi `max(S, ⌊⅔ × poids de la page n−1⌋)` ; les deux tiers de la précédente sont affichés pour information. Seule la visite 1 de la session sert de référence.
- Rechargement (F5, Ctrl+F5) ou nouveau chargement du document : compté dans la session, jamais masqué, mais **hors comparaison des transitions**. La visite suivante se compare à la dernière visite qui n'en est pas un ([METHODE.md §4 ter](docs/METHODE.md)).
- Session : stockée dans `sessionStorage` (par onglet), jamais remise à zéro par un rechargement, qui ajoute une visite « rechargement » portée par un nouveau document. Les entrées de performance sont propres à chaque document, donc il n'y a pas de double comptage.
- Aucun préchargement : chaque page est un module `import()` demandé au moment où l'on y arrive. Le favicon est en `data:` pour éviter une requête invisible.

## Comparer avec Chrome DevTools (manuel)

1. `npm run build && npm run serve`, puis ouvrir http://localhost:4173 dans Chrome ou Edge.
2. F12 → onglet **Réseau**, cocher « Conserver le journal », laisser « Désactiver le cache » **décoché**.
3. Faire le parcours. Comparer la colonne **Transféré** avec le journal (bouton « Détail des mesures » de l'indicateur).
4. Écart attendu par réponse réseau : DevTools compte les en-têtes réels (≈ 230–295 o ici), l'application compte le forfait de 300 o. L'écart vaut donc quelques octets par requête et +73 o sur un 304.

## Déploiement — Cloudflare Pages

Aucun identifiant n'est stocké dans ce dépôt. L'authentification est faite **par un membre de l'équipe**, dans son navigateur.

### 1. Contrôles avant déploiement (sans réseau externe)

```
npm ci
npm run check                                    # 31 tests + build + budget statique
npm run serve                                    # dans un second terminal : http://localhost:4173
node scripts/cdp-parcours.mjs --scenario=tous    # parcours réels, aucune anomalie attendue
```

`dist/` doit contenir uniquement `index.html`, `_headers` et `assets/` (pas de `.vite/`).

### 2. Déploiement

**Vercel (déploiement actuel : `https://eroom-henna.vercel.app/`)** : le projet est relié au dépôt GitHub ; chaque push sur `main` redéploie. `vercel.json` fixe la commande de build (`npm run build`), le dossier de sortie (`dist`) et les en-têtes : document en `no-cache`, fichiers hachés en `max-age=31536000, immutable`, `/reinitialiser/` avec `Clear-Site-Data: "cache"`. Vercel **ignore** `_headers`.

**Variante Cloudflare Pages (Wrangler)**

```
npx wrangler login                                                      # ouvre le navigateur : connexion Cloudflare
npx wrangler pages project create eroom-404 --production-branch main    # une seule fois
npx wrangler pages deploy dist --project-name eroom-404 --branch main
```

- `--branch main` est nécessaire : la branche Git locale s'appelle `master`. Sans cette option, Wrangler publierait un **aperçu** au lieu de la production.
- L'URL publique est affichée par Wrangler à la fin du déploiement (`https://<projet>.pages.dev`). Le sous-domaine exact dépend de la disponibilité du nom : **utilisez l'URL affichée**, pas une URL supposée.
- `dist/_headers` est appliqué par Cloudflare Pages : document en `no-cache`, fichiers hachés en `max-age=31536000, immutable`, `/reinitialiser/` avec `Clear-Site-Data: "cache"` (bouton « Recommencer à zéro »).

Variante sans CLI : tableau de bord Cloudflare → Workers & Pages → Créer → Pages → connecter le dépôt Git. Commande de build : `npm run build`, dossier de sortie : `dist`, variable `NODE_VERSION=22` (Vite 7 exige Node ≥ 20.19).

**À ne pas activer** : Cloudflare Web Analytics, Rocket Loader, Email Obfuscation, ou toute injection de script. Ces options ajoutent des requêtes que la règle EROOM doit compter. Le contrôle CDP les signalerait (« vue par DevTools, absente du journal »).

### 3. Vérification en production

Remplacer `<URL>` par l'URL publique (avec la barre oblique finale), par exemple `https://eroom-henna.vercel.app/`.

```
node scripts/cdp-parcours.mjs <URL> --scenario=tous
node scripts/cdp-parcours.mjs <URL> --scenario=rechargements
```

- Le scénario `indisponible` est ignoré automatiquement hors local. Le scénario `tardif` exige le serveur local ralenti.
- Le rapport complet est écrit dans `reports/parcours-*.json`.
- Critères : « aucune anomalie » sur chaque série, toutes les transitions ≤ 12 000 o, rechargements affichés « hors comparaison ».

En-têtes servis (PowerShell : utiliser `curl.exe`, pas l'alias `curl`) :

```
curl.exe -sI -H "Accept-Encoding: br, gzip" <URL>
curl.exe -sI -H "Accept-Encoding: br, gzip" <URL>assets/<fichier p3-reussites-….js de dist/assets>
```

Attendu : `content-encoding: br` (ou `gzip`) sur les fichiers JS et CSS. `cache-control` vaut `no-cache` pour le document et `public, max-age=31536000, immutable` pour `/assets/`.

Contrôle manuel dans un vrai navigateur : ouvrir `<URL>`, parcourir les six salles, faire un retour, F5 et Ctrl+F5. Ouvrir ensuite « Détail des mesures » → export JSON, et comparer avec l'onglet Réseau de DevTools (voir ci-dessus).

### 4. Après la mesure

Reporter les valeurs mesurées en production dans la colonne « Prod froid » de [docs/SUIVI-POIDS.md](docs/SUIVI-POIDS.md).
- Si toutes les transitions sont ≤ 12 000 o, S = 12 000 o est confirmé : mettre à jour `seuilStatut` dans `eroom.config.json`.
- Sinon, appliquer la règle de [METHODE.md §4 bis](docs/METHODE.md), sans modifier aucun contenu.

**Aucune conformité finale ne doit être déclarée avant cette étape.**
