# Défi EROOM — énoncé et grille de conformité

> **À lire avant toute modification du projet.** Toute modification (contenu, style, code, images, configuration) doit laisser chaque ligne de la grille ci-dessous satisfaite. Si une modification en casse une, elle n'est pas faite, ou elle est corrigée avant d'être livrée.

## 1. Énoncé officiel (Nuit de l'Info 2026)

Apporté par le hub : [Université d'Angers](https://www.nuitdelinfo.com/hubs/01a1ba7e-4ea9-701e-ba21-d648e1d4ac62)

Mettez "Moore" à l'envers et vous obtiendrez "EROOM". Cette méthodologie montre qu'en optimisant un logiciel régulièrement, il devient possible de doubler la puissance disponible sans changer de matériel.

Dans ce défi, la contrainte doit s'appliquer page après page lors de la navigation d'un visiteur. La première page pourra charger la totalité de ses contenus et servira de point haut de référence. Chaque changement de page devra être accompagné d'une réduction d'au moins un tiers du poids de la page par rapport à la précédente, jusqu'à atteindre un seuil minimum que vous aurez fixé.

[Lien externe](https://boavizta.org/eroom)

**Éléments attendus**

* Une information, visible sur tout le parcours du visiteur suit le poids total de sa session et celui de sa page courante.
* Le poids d'une page doit être inférieur ou égal aux deux tiers de celui de la précédente, ou inférieur ou égal à votre seuil.
* Choix d'un seuil de poids minimum que vos pages s'engagent à atteindre.
* La première page visitée ne doit pas être artificiellement "gonflée"

Le lien externe (boavizta.org/eroom, lu le 2026-12-04) présente la méthode EROOM : « Moore à l'envers », sobriété logicielle, diagnostic par questionnaire. Il ne donne **aucune** règle de mesure du poids, de choix du seuil ou d'affichage. L'énoncé ci-dessus est donc la seule référence.

## 2. Lecture opérationnelle

| Terme de l'énoncé | Ce que le projet en fait |
|---|---|
| Poids d'une page | Taille complète de toutes les ressources que la page affiche, **même servies par le cache** : `transferSize` pour une réponse réseau, corps encodé mesuré par le navigateur + 300 o pour une ressource en cache (même formule). Une salle revisitée garde donc son poids. Première page : document + socle commun (HTML, JS, CSS) + salle. Pages suivantes : ressources de la salle. |
| Poids total de la session | Somme des poids des pages vues depuis le début de la session (la liste des pages visitées s'additionne en ce total). Les octets **réellement transférés** sont affichés en dessous. |
| Changement de page | Navigation dans la SPA : lien, menu, retour, avance. Chaque changement crée une visite comparée à la précédente. |
| Première page | Première visite de la session, quelle que soit la salle d'entrée : c'est la référence, elle n'a pas de limite. |
| Règle | Énoncé : `poids(n) ≤ max(⌊⅔ × poids(n−1)⌋, S)`. Limite appliquée par le projet, plus stricte : **S pour toute page après la première** (`poids(n) ≤ S`), ce qui satisfait toujours la règle de l'énoncé. Les deux tiers de la précédente restent affichés pour information. |
| Seuil S | **12 000 o** (`eroom.config.json`), **fixe** : il ne change jamais pendant la visite. Affiché en permanence sur tous les écrans (« Seuil fixe : 12 ko »), séparément de la limite de chaque page. |
| Ordre de visite | Salles 2 à 6 rangées par poids décroissant : 18 880 → 10 114 → 8 545 → 7 975 → 3 147 → 2 322 o en local (22 055 → 11 857 → 10 037 → 9 192 → 3 563 → 2 620 o mesurés sur Vercel). Dans l'ordre du musée, chaque page pèse moins que la précédente (dès la première transition, chaque page est sous le seuil ; la baisse continue à chaque étape). Calcul détaillé : `docs/METHODE.md` §4 bis. |
| Session | Onglet du visiteur (`sessionStorage`). Le bouton « Recommencer à zéro » en ouvre une nouvelle. |
| Rechargement (F5, Ctrl+F5) ou nouveau chargement du document | Ce n'est pas un changement de page du parcours (les liens du musée ne rechargent jamais le document). Ses octets comptent dans le total de la session et son poids complet est affiché, mais il n'est pas comparé ; la visite suivante est comparée à la dernière visite qui n'en est pas un. |

## 3. Grille de conformité

| # | Élément attendu | Mise en œuvre | Preuve |
|---|---|---|---|
| 1 | Information visible sur **tout** le parcours : poids **total de la session** et poids de la **page courante** | Tableau de bord `aside#eroom` dans `index.html`, hors de la zone remplacée par le routeur, donc présent dans les 6 salles : tuiles « Cette page » (poids complet, avec le transféré en dessous quand une partie vient du cache) et « Total de la session » (somme des poids des pages, avec les octets réellement transférés en dessous), plus le seuil fixe, la limite de la page (le seuil fixe dès la deuxième page, avec les deux tiers de la précédente pour information), le verdict et le poids de chaque page visitée. Panneau à droite sur grand écran, barre fixe en bas sur mobile. | Contrôle visuel en 1440×900 et 375×812 ; valeurs = journal de mesure |
| 2 | `poids ≤ ⅔ × précédente` **ou** `poids ≤ S` | Règle dans `src/meter/regles.js`, appliquée à chaque visite : dès la deuxième page, la limite est S (`poids ≤ S`, seconde branche de l'énoncé), plus stricte que ⅔ de la précédente quand ces deux tiers dépassent S. La tuile « Limite de cette page » l'affiche avec le calcul des deux tiers (ex. salle 2 après la salle 1 : « ≤ 12 ko · = le seuil fixe · ⅔ × 18,88 ko = 12,59 ko : le seuil fixe, plus strict, s'applique »). | 31 tests (`npm test`) ; tous les parcours réels conformes (`node scripts/cdp-parcours.mjs --scenario=tous`) |
| 3 | Seuil choisi, que les pages s'engagent à atteindre | S = 12 000 o, justifié dans `docs/METHODE.md` §4 bis. Annoncé dans la salle 1 et dans l'en-tête du tableau de bord. Engagement tenu : chaque salle chargée seule pèse au plus 10 114 o < S en local et 11 857 o en production, ce que `npm run budget` vérifie à chaque build. | `npm run budget` ; `docs/SUIVI-POIDS.md` |
| 4 | Première page **non gonflée** | La première visite ne charge que l'interface (HTML, JS, CSS communs) et la salle affichée : aucun préchargement, aucun fichier inutile, aucune ressource ajoutée pour grossir. Les illustrations sont le contenu des salles et se chargent seulement dans leur salle. | `npm run budget` (aucun fichier « rattaché à aucune page ») ; liste des requêtes de la 1re visite dans le journal |

**Conséquences vérifiées par la mesure** (local, Edge headless, profil vierge) :
- Toute première visite (15 085 à 22 877 o) pèse plus que toute salle chargée lors d'une transition (2 322 à 10 114 o) : la page d'entrée est toujours le point haut.
- Une salle revisitée affiche le même poids qu'à son premier chargement (0 o transféré). La limite de toute page après la première vaut S ; comme chaque salle pèse moins que S, **tout parcours, dans n'importe quel ordre, est conforme**.

## 4. Interdits (découlent de l'énoncé et des consignes de l'équipe)

- Ne jamais ajouter de ressource inutile pour grossir la première page (élément 4).
- Ne pas modifier un contenu pour atteindre un poids prédéterminé.
- Ne jamais remplacer une mesure réelle par une simulation, ni afficher « conforme » quand une ressource n'est pas mesurable (verdict « non concluant »).
- Ne jamais remettre le compteur à zéro pour masquer un dépassement : la remise à zéro n'existe qu'à la demande du visiteur.
- Ne déclarer la conformité finale qu'après mesure de la version déployée.

## 5. Contrôle avant toute livraison

1. `npm run check` : tests, build et budget statique (aucune salle > S).
2. `npm run serve`, puis `node scripts/cdp-parcours.mjs --scenario=tous` : aucune anomalie, toutes les transitions conformes.
3. Contrôle visuel du tableau de bord sur grand écran et sur mobile, dans les 6 salles.
4. Mettre à jour `docs/SUIVI-POIDS.md` si un poids change.
5. En production : même commande avec l'URL publique, puis consigner les résultats.

## 6. État au 2026-12-04

Éléments 1 à 4 : satisfaits, mesurés en local et **sur la version déployée** (`https://eroom-henna.vercel.app/`, commit ffb62d7) : 12 séries de parcours sans anomalie, toutes les transitions conformes, en-têtes de cache et de remise à zéro vérifiés (`docs/SUIVI-POIDS.md`, section Production). Point de vigilance : la salle 2 pèse 11 857 o en production, 143 o sous S.

L'adaptation aux téléphones est déployée : sur le site public en 375 × 812, la page tient dans la largeur de l'écran et le tableau de bord est entièrement visible, seuil fixe compris. Toute modification ultérieure doit être déployée puis remesurée.

**Non déployé :** la limite vaut désormais S dès la deuxième page (salle 2 comprise, au lieu de ⅔ de la page d'entrée). Vérifié en local (31 tests, 13 séries, toutes les transitions conformes) ; à déployer puis remesurer en production.
