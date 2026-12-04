# Suivi des poids — Musée des réussites (EROOM)

Seuil S = **12 000 o**, à confirmer après la mesure de la version déployée (justification : [METHODE.md §4 bis](METHODE.md)).
Unité : octets (1 ko = 1 000 o).

## Définitions (détail : [METHODE.md §1](METHODE.md))

- **Poids d'une page** : taille complète de ses ressources, même servies par le cache. C'est lui que la règle compare.
- **Total de la session** : somme des poids des pages vues.
- **Transféré** : octets réellement transférés pendant la visite, affichés à côté du poids et du total.
- Lors d'un premier chargement à froid, poids et transféré sont égaux.

## Sources des colonnes

| Colonne | Source |
|---|---|
| Statique | `npm run budget` (Brotli q11 + 300 o par fichier) |
| Local froid (app) | `node scripts/cdp-parcours.mjs --scenario=tous` : journal de l'application (Resource Timing) — Edge 158 headless, profil vierge, `npm run serve` |
| Local froid (DevTools) | même commande : `Network.loadingFinished.encodedDataLength` (colonne « Transféré » de DevTools) |
| Prod froid | même commande avec l'URL publique (voir README, « Vérification en production ») |
| Revisite | poids de la page / octets transférés lors d'un retour sur la salle |

## Budgets et mesures par salle (2026-12-04, ordre de visite par poids décroissant)

Un budget est un **plafond, pas un objectif**. Poids d'une salle = tout ce qu'elle affiche lors d'une transition, illustrations SVG comprises.

| Salle | Budget | Statique | Local froid (app) | Local froid (DevTools) | Prod froid | Revisite (poids / transféré) | Verdict local |
|---|---|---|---|---|---|---|---|
| Commun (HTML + JS + CSS) | 14 000 | 12 708 | 12 708 | — | — | — | — |
| 1. Le Musée | 12 000 | 6 098 | 6 098 | 6 069 | — (salle d'entrée) | 6 098 / 0 | ✅ |
| 2. Les grandes réussites | 12 000 | 10 114 | 10 114 | 10 015 | 11 857 | 10 114 / 0 | ✅ |
| 3. La force du collectif | 12 000 | 8 545 | 8 545 | 8 421 | 10 037 | 8 545 / 0 | ✅ |
| 4. Pourquoi célébrer ? | 12 000 | 7 975 | 7 975 | 7 851 | 9 192 | — | ✅ |
| 5. Transmettre l'espoir | 12 000 | 3 147 | 3 147 | 3 118 | 3 563 | — | ✅ |
| 6. Notre vision du musée | 12 000 | 2 322 | 2 322 | 2 291 | 2 620 | — | ✅ |
| **1re visite (commun + salle 1)** | — | 18 806 | 18 806 | 18 719 | 21 714 ¹ | — | Référence |
| Page `/reinitialiser/` (hors session) | — | 644 | — | — | à mesurer | — | non comptée |

- ¹ Prod froid : Vercel, `https://eroom-henna.vercel.app/`, commit 358ca76 (adaptation aux téléphones comprise), rapport `reports/parcours-tous-2026-12-04T04-22-42-904Z.json`. Vercel compresse en Brotli moins fort que `npm run budget` (q11) : +14 à +17 % par salle. Salles 3 à 6 identiques à la mesure de b93de3a. Le build suivant (seuil fixe affiché, catalogue des tailles corrigé) ajoute 289 o à la première page en local (socle +275 o, salle 1 +14 o) : à remesurer après déploiement.
- En local, l'estimation statique et la mesure réseau de l'application sont identiques à l'octet près.
- L'écart avec DevTools (+29 à +124 o par salle, +87 o pour la 1re visite, +73 o pour un 304) vient du forfait de 300 o par fichier, comparé aux en-têtes réels.

## Parcours de contrôle (local, profil vierge — rapport `reports/parcours-tous-2026-12-04T04-53-12-440Z.json`)

Notation : poids de la page, puis `[transféré]` quand il diffère. ᴿ = rechargement, hors comparaison, compté dans la session.

| Parcours | Poids des pages (o) | Total session / transféré | Verdicts | Observations |
|---|---|---|---|---|
| **Linéaire 1 → 6 (ordre du musée)** | 18 806 → 10 114 → 8 545 → 7 975 → 3 147 → 2 322 | 50 909 / 50 909 | Réf. + 5 conformes | **décroissant à chaque étape** : −46,2 % (limite ⅔ × 18 806 = 12 537), −15,5 %, −6,7 %, −60,5 %, −26,2 % (limite = S) |
| Validation : 1 → 2 → 3 → retour 2 → 3 → F5 → Ctrl+F5 | 18 806 → 10 114 → 8 545 → 10 114 [0] → 8 545 [0] → 21 253 ᴿ [300] → 21 253 ᴿ [14 513] | 98 630 / 52 278 | Réf. + 4 conformes + 2 rechargements | les revisites gardent leur poids sans rien transférer |
| Rechargements : 1 → 2 → F5 → 3 → Ctrl+F5 → 4 | 18 806 → 10 114 → 22 822 ᴿ [300] → 8 545 → 21 253 ᴿ [14 513] → 7 975 | 89 515 / 60 253 | Réf. + 3 conformes + 2 rechargements | salle 3 comparée à la salle 2, salle 4 à la salle 3 : jamais au rechargement |
| Collectif (entrée) → Musée | 21 253 → 6 098 | 27 351 / 27 351 | Réf. + conforme | limite = ⅔ × 21 253 = 14 168 > S : branche ⅔ |
| Musée → Réussites → Musée → Pourquoi | 18 806 → 10 114 → 6 098 [0] → 7 975 | 42 993 / 36 895 | Réf. + 3 conformes | navigation libre : +30,8 % autorisé (7 975 ≤ S) |
| Entrées directes (6 salles), puis une transition | 1re visite : 18 806 / 22 822 / 21 253 / 20 683 / 15 855 / 15 030 | — | Réf. + transition conforme (×6) | |
| « Recommencer à zéro » : 1 → 2 → 3 → remise à zéro → 2 | 18 806 → 10 114 → 8 545 ‖ 18 806 [5 586] → 10 114 [7 217] | 28 920 / 12 803 (nouvelle session) | Réf. + 2 conformes ‖ Réf. + conforme | le poids des pages ne dépend pas du cache mémoire de l'onglet ; seuls les octets transférés diminuent |
| Mesure indisponible (autre origine) | 18 806 → 7 975 + 1 ressource opaque | 26 781 / 26 781 | Réf. + **non concluant** | jamais affichée comme conforme |

Le scénario « requête tardive » (serveur à +800 ms) n'a pas été relancé depuis la refonte ; dernier résultat conforme en P4.

**Convention (détail : [METHODE.md §4 ter](METHODE.md)) :**
- Une **navigation**, un **retour** ou une **avance** est un changement de page dans la SPA. La visite est comparée à la précédente.
- Une **première visite directe** est la référence de la session, quelle que soit la salle d'entrée.
- Un **rechargement** (F5, Ctrl+F5) ou un nouveau chargement du document est compté dans la session sans être comparé comme une transition. Le statut affiché est « Rechargement — hors comparaison des transitions ». La visite suivante se compare à la dernière visite qui n'en est pas un. Le compteur n'est jamais remis à zéro, sauf à la demande du visiteur (« Recommencer à zéro »).

## Production (Vercel) — 2026-12-04

**Build 358ca76 (déployé, adaptation aux téléphones comprise), tous les scénarios** — rapport `reports/parcours-tous-2026-12-04T04-22-42-904Z.json` : **aucune anomalie sur les 12 séries** (le scénario `indisponible` ne tourne qu'en local), toutes les transitions conformes. Le build b93de3a avait donné le même résultat (rapport `reports/parcours-tous-2026-12-04T04-10-43-656Z.json`, première page 21 469 o, salle 2 11 843 o).

| Parcours | Poids des pages (o) | Observations |
|---|---|---|
| Linéaire 1 → 6 | 21 714 → 11 857 → 10 037 → 9 192 → 3 563 → 2 620 | décroissant à chaque étape : −45,4 % (limite ⅔ × 21 714 = 14 476), −15,3 %, −8,4 %, −61,2 %, −26,5 % |
| Validation (retour, F5, Ctrl+F5) | 21 714 → 11 857 → 10 037 → 11 857 [0] → 10 037 [0] → 24 588 ᴿ [300] → 24 588 ᴿ [16 558] | revisites à 0 o transféré, rechargements hors comparaison |
| Entrées directes (6 salles) | 1re visite : 21 714 / 26 408 / 24 588 / 23 743 / 18 114 / 17 171 | chaque transition suivante conforme |
| « Recommencer à zéro » | 21 714 → 11 857 → 10 037 ‖ **21 714** [6 582] → 11 857 [8 454] | la première page garde son poids complet après la remise à zéro (corrigé : 3 430 o auparavant) |

En-têtes servis (vérifiés avec `curl.exe -sI`) : document `no-cache` ; `/assets/` `public, max-age=31536000, immutable` ; `/reinitialiser/` `no-store` + `Clear-Site-Data: "cache"` ; `content-encoding: br`.

Sur téléphone (375 × 812, site déployé) : largeur de page 375 px, tableau de bord entièrement visible (607 à 812 px).

Première mesure (build 4c608b1, rapport `reports/parcours-lineaire-2026-12-04T03-48-11-661Z.json`) : 21 270 → 11 843 → 10 037 → 9 192 → 3 563 → 2 620 o. Deux défauts constatés, corrigés dans b93de3a :
- Vercel ignore `_headers` : les fichiers hachés étaient servis en `max-age=0, must-revalidate` et `/reinitialiser/` sans `Clear-Site-Data`. Les en-têtes sont désormais dans `vercel.json`.
- Après « Recommencer à zéro », Chromium rapportait des revalidations (304) sans taille de corps (`encodedBodySize = 0`). L'application comptait alors 300 o par fichier : première page affichée à 3 430 o au lieu de 21 270 o. Désormais une telle entrée prend la taille déjà mesurée pour le même fichier haché, et sinon reste inconnue (verdict « non concluant ») : jamais un poids sous-estimé.

## Décision du seuil

| Élément | Local | Production |
|---|---|---|
| Salle la plus lourde en transition | 10 114 o (salle 2, Les grandes réussites) | 11 857 o (salle 2, build 358ca76) |
| Marge sous S = 12 000 o | ≈ 16 % | **≈ 1,2 %** (143 o) |
| Compression de l'hébergeur (salle 2, estimation statique) | Brotli 4 : 11 533 o · gzip 6 : 11 707 o · Brotli 1 : 13 166 o | `content-encoding: br` constaté ; plus faible que q11 (11 857 o mesurés) |
| S retenu | **12 000 o** | toutes les transitions ≤ 12 000 o sur le build déployé 358ca76 (12 séries, aucune anomalie) ; à revérifier après chaque déploiement, la marge de la salle 2 étant faible |

S est passé de 3 000 à 12 000 o à cause des illustrations ajoutées lors de la refonte. Aucun contenu n'a été ajusté pour atteindre un poids donné.

Si une salle dépasse 12 000 o en production : S = plus petit multiple de 500 o ≥ (poids maximal mesuré en transition × 1,1). La valeur doit être consignée ici avec le rapport `reports/parcours-tous-*.json`, sans modifier aucun contenu.

## Historique

| Date | Commit | Jalon | Commun | Salles 1 à 6 (local froid) | Remarques |
|---|---|---|---|---|---|
| 2026-12-03 | P1 (988f3cb) | Salles provisoires | 6 477 | 746 / 637 / 607 / — / — / — | Moteur validé avec réserves (Chromium, local) |
| 2026-12-03 | P2 (d134e74) | Outillage | 6 616 | 746 / 637 / 607 / — / — / — | Règles extraites dans `regles.js` |
| 2026-12-04 | P3 (fad4b52) | Six salles finales | 8 838 | 2 106 / 1 714 / 2 264 / 1 559 / 927 / 1 232 | S = 20 000 o ; toutes les transitions testées conformes en local |
| 2026-12-04 | P4 (1506770) | Livraison | 8 931 | 2 106 / 1 849 / 2 373 / 1 703 / 927 / 1 253 | S = 3 000 o ; rechargement hors comparaison ; corrections éditoriales sourcées ; manifeste retiré de `dist/` |
| 2026-12-04 | P4 bis | Poids « à froid » affiché | 9 543 | 2 106 / 1 849 / 2 373 / 1 703 / 927 / 1 253 | Revisite : « Page 0 ko (salle à froid 2,1 ko) », information seulement ; règle et total inchangés |
| 2026-12-04 | (non commité) | Refonte visuelle, illustrations, remise à zéro, poids complet | 12 073 | 6 025 / 7 975 / 10 103 / 8 545 / 2 322 / 3 147 | S = 12 000 o ; tableau de bord permanent ; bouton « Recommencer à zéro » (Clear-Site-Data) ; 17 illustrations SVG originales ; engagement « seuil de 12 ko » annoncé dans la salle 1 ; énoncé et grille dans `docs/DEFI.md` ; « Cette page » = poids complet (même en cache), total de session = somme des poids des pages, octets transférés affichés à côté ; socle marqué par document (pas de faux dépassement après un redéploiement) |
| 2026-12-04 | (non commité) | Ordre de visite par poids décroissant | 12 060 | 6 084 / 10 103 / 8 545 / 7 975 / 3 147 / 2 322 (nouvel ordre) | Salles 2 à 6 réordonnées (Réussites, Collectif, Pourquoi, Espoir, Vision) : chaque page du parcours pèse moins que la précédente ; contenus inchangés ; contrôle automatique dans le scénario `lineaire` |
| 2026-12-04 | b93de3a | Déploiement Vercel, revalidations sans taille | 12 231 | 6 084 / 10 103 / 8 545 / 7 975 / 3 147 / 2 322 | `vercel.json` (en-têtes de cache et remise à zéro) ; un 304 sans taille de corps n'est plus compté 300 o ; production : toutes les transitions conformes, salle 2 à 11 843 o |
| 2026-12-04 | 358ca76 | Adaptation aux téléphones | 12 433 | 6 084 / 10 114 / 8 545 / 7 975 / 3 147 / 2 322 | En-tête sans débordement horizontal (le tableau de bord fixe sortait de l'écran des téléphones) ; salle courante centrée dans le menu ; tableau de bord compact à l'horizontale ; titres de la frise sous l'étiquette de thème. Production : 12 séries sans anomalie, salle 2 à 11 857 o, tableau de bord visible en 375 px |
| 2026-12-04 | (non commité) | Seuil fixe affiché, catalogue des tailles corrigé | 12 708 | 6 098 / 10 114 / 8 545 / 7 975 / 3 147 / 2 322 | Tableau de bord : « Seuil fixe : 12 ko » affiché en permanence sur tous les écrans, séparé de la « Limite de cette page » (⅔ de la précédente ou seuil, branche indiquée). Correction : une réponse de 300 o au plus n'est plus jamais prise pour une taille complète ; le catalogue v1, qui pouvait contenir 300 o pour des modules revalidés sous une ancienne version, est abandonné (constaté sur un onglet de production : salles 1, 3 à 6 affichées 1 à 2,2 ko trop légères) ; salle 1 : phrase sur le tableau de bord corrigée (elle parlait encore du poids transféré) |
