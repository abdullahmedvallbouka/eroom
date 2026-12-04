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
| Commun (HTML + JS + CSS) | 14 000 | 12 060 | 12 060 | — | à mesurer | — | — |
| 1. Le Musée | 12 000 | 6 084 | 6 084 | 6 055 | à mesurer | 6 084 / 0 | ✅ |
| 2. Les grandes réussites | 12 000 | 10 103 | 10 103 | 10 004 | à mesurer | 10 103 / 0 | ✅ |
| 3. La force du collectif | 12 000 | 8 545 | 8 545 | 8 421 | à mesurer | 8 545 / 0 | ✅ |
| 4. Pourquoi célébrer ? | 12 000 | 7 975 | 7 975 | 7 851 | à mesurer | — | ✅ |
| 5. Transmettre l'espoir | 12 000 | 3 147 | 3 147 | 3 118 | à mesurer | — | ✅ |
| 6. Notre vision du musée | 12 000 | 2 322 | 2 322 | 2 291 | à mesurer | — | ✅ |
| **1re visite (commun + salle 1)** | — | 18 144 | 18 144 | 18 057 | à mesurer | — | Référence |
| Page `/reinitialiser/` (hors session) | — | 644 | — | — | à mesurer | — | non comptée |

- En local, l'estimation statique et la mesure réseau de l'application sont identiques à l'octet près.
- L'écart avec DevTools (+29 à +124 o par salle, +87 o pour la 1re visite, +73 o pour un 304) vient du forfait de 300 o par fichier, comparé aux en-têtes réels.

## Parcours de contrôle (local, profil vierge — rapport `reports/parcours-tous-2026-12-04T02-46-27-659Z.json`)

Notation : poids de la page, puis `[transféré]` quand il diffère. ᴿ = rechargement, hors comparaison, compté dans la session.

| Parcours | Poids des pages (o) | Total session / transféré | Verdicts | Observations |
|---|---|---|---|---|
| **Linéaire 1 → 6 (ordre du musée)** | 18 144 → 10 103 → 8 545 → 7 975 → 3 147 → 2 322 | 50 236 / 50 236 | Réf. + 5 conformes | **décroissant à chaque étape** : −44,3 % (limite ⅔ × 18 144 = 12 096), −15,4 %, −6,7 %, −60,5 %, −26,2 % (limite = S) |
| Validation : 1 → 2 → 3 → retour 2 → 3 → F5 → Ctrl+F5 | 18 144 → 10 103 → 8 545 → 10 103 [0] → 8 545 [0] → 20 605 ᴿ [300] → 20 605 ᴿ [13 865] | 96 650 / 50 957 | Réf. + 4 conformes + 2 rechargements | les revisites gardent leur poids sans rien transférer |
| Rechargements : 1 → 2 → F5 → 3 → Ctrl+F5 → 4 | 18 144 → 10 103 → 22 163 ᴿ [300] → 8 545 → 20 605 ᴿ [13 865] → 7 975 | 87 535 / 58 932 | Réf. + 3 conformes + 2 rechargements | salle 3 comparée à la salle 2, salle 4 à la salle 3 : jamais au rechargement |
| Collectif (entrée) → Musée | 20 605 → 6 084 | 26 689 / 26 689 | Réf. + conforme | limite = ⅔ × 20 605 = 13 736 > S : branche ⅔ |
| Musée → Réussites → Musée → Pourquoi | 18 144 → 10 103 → 6 084 [0] → 7 975 | 42 306 / 36 222 | Réf. + 3 conformes | navigation libre : +31,1 % autorisé (7 975 ≤ S) |
| Entrées directes (6 salles), puis une transition | 1re visite : 18 144 / 22 163 / 20 605 / 20 035 / 15 207 / 14 382 | — | Réf. + transition conforme (×6) | |
| « Recommencer à zéro » : 1 → 2 → 3 → remise à zéro → 2 | 18 144 → 10 103 → 8 545 ‖ 18 144 [5 525] → 10 103 [7 217] | 28 247 / 12 742 (nouvelle session) | Réf. + 2 conformes ‖ Réf. + conforme | le poids des pages ne dépend pas du cache mémoire de l'onglet ; seuls les octets transférés diminuent |
| Mesure indisponible (autre origine) | 18 144 → 7 975 + 1 ressource opaque | 26 119 / 26 119 | Réf. + **non concluant** | jamais affichée comme conforme |

Le scénario « requête tardive » (serveur à +800 ms) n'a pas été relancé depuis la refonte ; dernier résultat conforme en P4.

**Convention (détail : [METHODE.md §4 ter](METHODE.md)) :**
- Une **navigation**, un **retour** ou une **avance** est un changement de page dans la SPA. La visite est comparée à la précédente.
- Une **première visite directe** est la référence de la session, quelle que soit la salle d'entrée.
- Un **rechargement** (F5, Ctrl+F5) ou un nouveau chargement du document est compté dans la session sans être comparé comme une transition. Le statut affiché est « Rechargement — hors comparaison des transitions ». La visite suivante se compare à la dernière visite qui n'en est pas un. Le compteur n'est jamais remis à zéro, sauf à la demande du visiteur (« Recommencer à zéro »).

## Décision du seuil

| Élément | Local | Production |
|---|---|---|
| Salle la plus lourde en transition | 10 103 o (salle 2, Les grandes réussites) | à mesurer |
| Marge sous S = 12 000 o | ≈ 16 % | à calculer |
| Compression de l'hébergeur (salle 2, estimation statique) | Brotli 4 : 11 533 o · gzip 6 : 11 707 o · Brotli 1 : 13 166 o | à vérifier (en-tête `Content-Encoding`) |
| S retenu | **12 000 o** (provisoire) | confirmé si toutes les transitions ≤ 12 000 o |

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
