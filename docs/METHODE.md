# Méthode de mesure EROOM — Équipe 404

## 0. Le musée

« Le musée des réussites de l'Humanité » (sujet national 2026) en six salles. Le fil narratif : **plus on avance dans le parcours, plus l'expérience numérique s'allège**.

| Salle | Contenu |
|---|---|
| 1. Le Musée | Hall d'entrée : façade en SVG, concept EROOM, plan des salles |
| 2. Les grandes réussites | Frise de onze cartels datés, filtrable par thème |
| 3. La force du collectif | Schéma de réseau, quatre exemples de coopération |
| 4. Pourquoi célébrer ? | Quatre vitrines : progrès, transmission, mémoire, coopération, avec des chiffres sourcés |
| 5. Transmettre l'espoir | Bilan de visite calculé à partir des mesures réelles |
| 6. Notre vision du musée | Principes de l'équipe 404, emplacement réservé à l'application principale |

Les salles 2 à 6 sont rangées par poids décroissant (§4 bis) : dans l'ordre du musée, chaque page pèse moins que la précédente.

- **Application principale :** le lien se configure dans `eroom.config.json` (`projetPrincipal`). Tant que l'URL n'est pas renseignée, aucun lien n'est affiché.
- **Techniques d'optimisation :**
  - aucun framework ;
  - polices système ;
  - illustrations en SVG dans le code des salles, aucune image matricielle ;
  - CSS commun d'environ 2,4 ko ; le CSS propre à une salle voyage dans son module, donc sans requête supplémentaire ;
  - modules `import()` par salle, minification Vite, compression Brotli ;
  - fichiers hachés et immuables ;
  - aucun préchargement, aucun tiers.

## 1. Ce qui est compté

**Visite** : intervalle entre deux changements de page. Un changement de page est :
- une navigation SPA (clic, retour ou avance dans l'historique) ;
- le chargement ou le rechargement du document ;
- une restauration depuis le cache arrière/avant (bfcache).

Deux grandeurs, toutes deux tirées de Resource Timing et Navigation Timing (aucune valeur simulée) :

**Poids de la page** (`PageWeight`) = taille complète de toutes les ressources que la page affiche, **qu'elles viennent du réseau ou du cache**. C'est lui que la règle compare et que la tuile « Cette page » affiche.

**Octets transférés** = somme des `transferSize` des requêtes attribuées à la visite : ce qui a réellement circulé sur le réseau.

Pour une réponse reçue du réseau, la spécification définit :

```
transferSize = encodedBodySize (corps tel que transmis, donc compressé) + 300 octets forfaitaires
```

Les 300 o sont un **forfait fixé par la spécification** pour représenter les en-têtes. Ce n'est **pas** leur taille réelle : DevTools mesure 227 à 294 o sur notre serveur. Cet écart de quelques octets par réponse explique les différences entre le journal et DevTools.

| Situation | Taille complète (poids de la page) | Octets transférés (session) |
|---|---|---|
| Réponse réseau 200 | `transferSize` = corps compressé + 300 o | idem |
| Revalidation (304 : le corps vient du cache) | corps encodé + 300 o | 300 o (forfait seul) |
| Réponse de 300 o au plus sans taille de corps (`transferSize` ≤ 300, `encodedBodySize = 0` : 304 constaté sur Vercel après une remise à zéro) | taille complète déjà mesurée pour la même URL (dans la session, ou dans le catalogue des fichiers hachés `/assets/` de l'onglet) ; sinon **inconnue** → non concluante. Jamais le forfait seul. | 300 o |
| Cache confirmé | corps encodé + 300 o (même formule que `transferSize`) | 0 o |
| Module ou image déjà présent dans la page (aucune requête) | taille complète mesurée lors de son chargement dans la même page | 0 o |
| Ressource opaque (corps inconnu) | inconnue : visite **non concluante** | 0 o |

**Ressources d'une page :**
- **chargement du document** (première visite, rechargement) : toutes ses requêtes, c'est-à-dire le document, le socle commun (`index.html` et les fichiers JS et CSS qu'il cite) et la salle ;
- **changement de page dans la SPA** : ses requêtes, plus les ressources propres à la même salle déjà chargées dans la même page (module déjà exécuté, image en mémoire). Le navigateur ne refait alors aucune requête, mais la page affiche bien ces ressources. Le document et le socle commun, chargés une fois pour tout le parcours, n'en font pas partie. Aucune ressource n'est reprise d'un autre document ni d'une autre salle.
- Mise en œuvre : `tailleComplete`, `ressourcesPage` et `calculer` dans `src/meter/regles.js`.

Le poids d'une page ne dépend donc pas de l'état du cache : une salle revisitée affiche le même poids qu'à son premier chargement.

**Poids de session** (`SessionWeight`) = somme des **poids des pages vues** (la liste « Poids de chaque page visitée » s'additionne exactement en ce total), y compris la première page et les rechargements. Il ne peut que croître. Les **octets réellement transférés** sont affichés juste en dessous (« dont x ko transférés, le reste en cache ») : ils mesurent ce que le cache a économisé, sans jamais remplacer le poids.

**Unité** : 1 ko = 1 000 octets, comme Chrome DevTools.

**Non comptés**, car invisibles pour une page web :
- TLS, TCP/QUIC, le tramage HTTP/2 ou HTTP/3, la résolution DNS ;
- les requêtes du navigateur lui-même (favicon, extensions).

Par conception, notre site ne fait aucune requête non mesurable :
- favicon en `data:` ;
- aucune ressource tierce ;
- polices système.

## 2. Statut de chaque ressource

| Statut | Condition | Octets transférés comptés | Taille complète (poids de la page) |
|---|---|---|---|
| réseau | `transferSize > 0` | `transferSize` | `transferSize` (corps encodé + 300 o si revalidation) |
| cache confirmé | `transferSize = 0` **et** `deliveryType = "cache"` | 0 | corps encodé + 300 o |
| indéterminé | `transferSize = 0` sans confirmation (navigateur sans `deliveryType`) | 0, avec « + x non confirmés » affiché à part | corps encodé + 300 o |
| mesure indisponible | `transferSize` non exposé, ou ressource opaque (autre origine sans `Timing-Allow-Origin`) | 0 | corps encodé + 300 o s'il est connu, sinon inconnue : visite **non concluante** |

- Un `transferSize` nul ne prouve jamais à lui seul un passage par le cache : un transfert possible mais non confirmé est affiché à part (« + x non confirmés ») et n'est jamais additionné au total de session.
- **Statut HTTP** : il n'est affiché que pour un échange réseau réel. Chromium rapporte `responseStatus = 200` pour une revalidation 304. Dans ce cas, le journal indique « revalidation, statut HTTP non exposé » et n'invente pas de statut.

## 3. Attribution des requêtes

- Chaque visite enregistre `t0 = performance.now()` au moment du changement de page, **avant** de demander son contenu. Le chargement du document commence à `t0 = 0`.
- Une requête appartient à la dernière visite **du même document** dont `t0 ≤ startTime`. Les requêtes asynchrones ou différées qui se terminent après un changement de page restent donc dans leur visite d'origine. Elles sont marquées « terminée après changement de page » et tous les verdicts sont recalculés.
- Les entrées de performance sont propres à chaque document. Après un rechargement, les anciennes requêtes ne sont jamais revues, donc il n'y a pas de double comptage. Une requête encore en cours au moment du rechargement est perdue.

## 4. Règle et verdicts

Règle de l'énoncé, pour toute visite n ≥ 2 : `poids(n) ≤ max(S, ⌊⅔ × poids(n−1)⌋)`.

**Limite appliquée par le projet, plus stricte : `poids(n) ≤ S` pour toute visite n ≥ 2.** Une page sous S respecte toujours la règle de l'énoncé. La limite ne dépend donc pas de la page précédente : c'est la même, le seuil fixe, pour toutes les pages après la première (choix de l'équipe, salle 2 comprise). Les deux tiers de la précédente (`deuxTiers`) sont calculés et affichés pour information.

- `poids` est le poids complet de la page (§1). Si la taille d'une ressource est inconnue, le poids retenu est la somme des tailles connues (verdict « non concluant », jamais « conforme »). La limite étant S, une visite précédente incertaine ne change pas la limite suivante.
- Les verdicts possibles :

| Verdict | Condition |
|---|---|
| Référence | 1re visite de la session |
| Conforme | sous la limite, toutes les ressources mesurées |
| Non conforme | le poids (même sans les ressources inconnues) dépasse la limite |
| Mesure en cours | la salle n'est pas encore affichée, ou une requête est arrivée il y a moins d'1 s (affichage provisoire, le verdict suit) |
| Non concluant | sous la limite, mais la taille d'une ressource au moins est inconnue |
| Rechargement / Nouveau chargement — hors comparaison | la visite recharge le document (F5, Ctrl+F5, URL saisie à nouveau dans le même onglet) : octets comptés dans la session, aucune limite appliquée (voir §4 ter) |

- Toute violation reste visible dans le tableau de bord et dans le journal.
- **Revisite :** une salle déjà chargée dans la page ne refait aucune requête. Son poids reste celui de ses ressources (module et illustrations), mesuré à leur chargement : la tuile « Cette page » affiche par exemple « 8 ko » avec « 0 ko transféré (cache) » en dessous. Le total de session augmente du poids de la salle ; les octets transférés, eux, n'augmentent pas.
- **Réduction affichée :** `1 − W(n) / W(n−1)`. Elle n'est calculée que si les deux poids sont entièrement mesurés et que W(n−1) > 0. Une baisse est affichée en négatif (« −83 % ») et une augmentation en positif (« +28 % »).
- **Conséquence pour la conception** : chaque page après la première doit peser au plus S, sur **tous** les parcours (navigation libre, liens directs, revisites). La règle de l'énoncé l'exigeait déjà après une petite salle (2,3 ko suivie de la plus lourde). Seule la page d'atterrissage, qui charge aussi le socle commun, peut dépasser S.

## 4 bis. Seuil S = 12 000 octets (confirmé par la mesure en production)

S est défini dans `eroom.config.json`, et l'application, le budget statique et le script de parcours le lisent à cet endroit (les tests unitaires passent leur seuil en paramètre). Il est passé de 3 000 à 12 000 o quand les salles ont reçu leurs illustrations : c'est une conséquence du nouveau contenu, aucun contenu n'a été ajusté pour atteindre un seuil.

**Mesures locales de la version de production** (`node scripts/cdp-parcours.mjs --scenario=tous`, Edge 158 headless, profil vierge, `npm run serve` avec Brotli) :

| Situation | Poids mesuré |
|---|---|
| Salle chargée lors d'une transition, à froid (module et illustrations) | 2 322 à **10 114** o (salle 2, Les grandes réussites) |
| Revisite d'une salle déjà chargée | même poids qu'à froid (0 o transféré) |
| Première visite, selon la salle d'entrée (socle commun 12 763 o et salle) | 15 085 à 22 877 o |
| Rechargement normal (F5, salle 3) | poids 21 308 o, 300 o transférés (304 du document, le reste en cache) |
| Rechargement forcé (Ctrl+F5, salle 3) | poids 21 308 o, 14 568 o transférés |

**Pourquoi 12 000 o :**
- Après une petite salle, la limite suivante vaut S. Chaque salle doit donc peser au plus S. La plus lourde, la salle 2 (Les grandes réussites : frise et trois illustrations), pèse 10 114 o en local, soit une marge d'environ 16 % ; en production (compression Vercel), 11 857 o, soit 143 o de marge.
- **La règle telle qu'elle est appliquée :** limite = S pour toute page après la première (§4), plus stricte que max(⌊⅔ × page précédente⌋, S). Le tableau de bord affiche le seuil fixe en permanence ; sous la limite de la page, « = le seuil fixe », puis le calcul des deux tiers pour information (masqué sur téléphone). Exemple relevé en local, salle 2 après la salle 1 : « ≤ 12 ko · = le seuil fixe · ⅔ × 18,88 ko = 12,59 ko : le seuil fixe, plus strict, s'applique ».
- **Sensibilité à la compression de l'hébergeur** (estimation statique, pas une mesure) : la salle 2 pèse 11 533 o en Brotli niveau 4 et 11 707 o en gzip niveau 6, donc encore sous 12 000 o. Elle dépasserait S en Brotli niveau 1 (13 166 o) ou sans compression (33 199 o) : il faudrait alors corriger la compression, pas relever S.
- **Si la mesure en production dépasse 12 000 o** pour une salle, la règle reste la même : prendre le plus petit multiple de 500 o supérieur ou égal au poids maximal mesuré d'une salle en transition, plus 10 %, puis consigner la mesure dans `docs/SUIVI-POIDS.md`. Aucun contenu n'est modifié pour forcer le résultat.

**Ordre de visite, choisi par le calcul :** les salles 2 à 6 sont rangées par poids décroissant, si bien que dans l'ordre du musée chaque page pèse moins que la précédente :

| Salle | Poids | ⌊⅔ × précédente⌋ (information) | Limite appliquée | Variation |
|---|---|---|---|---|
| 1. Le Musée (entrée, socle compris) | 18 880 o | — | référence | — |
| 2. Les grandes réussites | 10 114 o | 12 586 o | **12 000 o** (S, plus strict que ⅔) | −46,4 % |
| 3. La force du collectif | 8 545 o | 6 742 o | 12 000 o | −15,5 % |
| 4. Pourquoi célébrer ? | 7 975 o | 5 696 o | 12 000 o | −6,7 % |
| 5. Transmettre l'espoir | 3 147 o | 5 316 o | 12 000 o | −60,5 % |
| 6. Notre vision du musée | 2 322 o | 2 098 o | 12 000 o | −26,2 % |

- C'est le seul ordre des salles 2 à 6 dans lequel chaque page pèse moins que la précédente. Les contenus n'ont pas été modifiés : seul l'ordre a changé (menu, plan de la salle 1, liens « salle suivante »).
- Dès la première transition, la limite est S : la salle 2 (10 114 o) est sous le seuil, et sa baisse (−46,4 %) dépasse aussi un tiers. La baisse continue ensuite à chaque étape.
- Le script de parcours (`cdp-parcours.mjs`, scénario `lineaire`) signale une anomalie si une page du parcours ne pèse pas moins que la précédente.

**Illustrations :** dessins originaux en SVG, générés par `scripts/illustrations.mjs` dans `src/pages/img/`. Chaque image est un fichier haché, servi et mesuré comme une ressource de sa salle. Elle se charge immédiatement, sans chargement différé, pour que le poids d'une salle ne dépende pas du défilement, et n'est jamais préchargée par une autre salle.

## 4 ter. Types de visite et rechargements

| Type | Déclencheur | Comparée à la visite précédente ? |
|---|---|---|
| Chargement (première visite) | Premier document de la session de l'onglet (URL saisie, lien externe, favori, quelle que soit la salle) | Non : c'est la référence |
| Navigation | Changement de salle dans la SPA (clic sur un lien, menu, salle suivante) | Oui |
| Retour / avance | Bouton Précédent ou Suivant du navigateur à l'intérieur de la SPA (`hashchange` vers une position antérieure ou postérieure de l'historique) | Oui |
| bfcache | Restauration de la page depuis le cache arrière/avant (aucune requête) | Oui |
| **Rechargement** | F5, Ctrl+F5, bouton Recharger (`PerformanceNavigationTiming.type = "reload"`) | **Non : hors comparaison** |
| **Nouveau document / historique-document** | Nouveau chargement du document alors qu'une session existe : URL saisie dans le même onglet, retour vers le site après une autre page | **Non : hors comparaison** |

**Convention adoptée pour les rechargements :**
- Un rechargement, ou un nouveau chargement du document, ne correspond à aucune transition du parcours : l'internaute redemande le site, qui recharge tout son socle (dont le poids complet est alors compté). Les liens du musée, eux, ne rechargent jamais le document. Il n'est donc soumis à aucune limite. Son verdict affiché est « **Rechargement — hors comparaison des transitions** ».
- Ses octets ne sont **jamais masqués** : ils apparaissent dans le tableau de bord (« Cette page » et la liste des pages visitées), dans le journal, et ils sont ajoutés au **total de session**. Ce total n'est jamais remis à zéro par un rechargement.
- La visite qui suit un rechargement est comparée à la **dernière visite qui n'est pas un rechargement** : un rechargement ne peut ni assouplir ni durcir la limite suivante.
- Les mesures restent consignées. Sur la salle 3, un F5 transfère 300 o (304 du document, le reste en cache) et un Ctrl+F5 14 568 o ; dans les deux cas le poids de la page est 21 308 o.
- Mise en œuvre : `HORS_COMPARAISON` dans `src/meter/regles.js`, testée dans `tests/regles.test.mjs` et vérifiée par le scénario CDP `rechargements`.

## 5. Cache

Le cache est un mécanisme d'optimisation légitime. Il réduit le total transféré de la session, mais jamais le poids affiché d'une page (§1) :
- le document est servi en `no-cache` : il est revalidé à chaque fois (304, soit 300 o) ;
- les fichiers hachés par Vite sont servis en `max-age=31536000, immutable` ;
- **aucun préchargement** : chaque page est un module `import()` demandé à l'arrivée sur la page ; c'est vérifié automatiquement par `cdp-parcours.mjs` ;
- **contrôle à froid** : `budget.mjs` (estimation statique) et le parcours CDP sur profil vierge mesurent le coût de chaque page sans cache ;
- le rechargement forcé (Ctrl+F5) est testé et rendu visible : il retélécharge tout.

## 6. Session

- La session est stockée dans `sessionStorage`, donc par onglet. Elle survit à un rechargement, qui devient une visite « rechargement ».
- **« Recommencer à zéro »** (bouton du tableau de bord) efface la session, puis passe par `/reinitialiser/`. Cette page est servie avec `Clear-Site-Data: "cache"` et `Cross-Origin-Opener-Policy: same-origin`, puis renvoie vers la salle 1 avec une session neuve.
  - Le cache HTTP du site est vidé : les illustrations et le document sont retéléchargés et la nouvelle référence est mesurée.
  - **Limite constatée (Chromium) :** le JS et le CSS communs, ainsi que les modules des salles déjà vues, peuvent rester dans le cache mémoire de l'onglet. Le poids de la première page n'en dépend pas (18 880 o après remise à zéro, comme une vraie première visite) ; seuls les octets transférés sont plus faibles (environ 5,6 ko au lieu de 18,9 ko). Pour que les octets transférés soient eux aussi ceux d'une première visite, ouvrir une fenêtre de navigation privée.
  - La page `/reinitialiser/` (644 o) est hors session : elle n'a pas de compteur et elle est servie avant le début de la nouvelle session.
- Un onglet dupliqué copie la session : c'est une limite connue.

## 7. Vérifications

| Outil | Rôle |
|---|---|
| `npm test` | 31 tests des règles : classement, ⅔ et seuil, mesures inconnues, attribution, cumul de session (somme des poids) et octets transférés, réduction, rechargement et nouveau chargement hors comparaison, seuil passé en paramètre (cas à 3 000 o), poids complet des pages (réseau, cache, 304, revisite sans requête, jamais d'emprunt à un autre document, socle d'une ancienne version jamais compté dans une salle) |
| `npm run budget` | Budget statique sur `dist/` réel : commun et pages, sans double comptage, fichiers rattachés à aucune page. Le manifeste Vite est déplacé par `scripts/postbuild.mjs` vers `.eroom/manifest.json` : il n'est pas publié |
| `npm run verif` / `node scripts/cdp-parcours.mjs --scenario=tous` | Parcours réels dans Edge/Chrome, avec un profil vierge par série : validation, rechargements (F5 et Ctrl+F5 puis transitions), remise à zéro, linéaire 1→6, transitions libres (P4→P1, P1→P3→P1→P2), entrée directe sur les six salles, mesure indisponible. Compare chaque requête avec le protocole DevTools, contrôle le préchargement, les mesures inconnues et la conformité |
| `node scripts/cdp-parcours.mjs http://localhost:4174/ --scenario=tardif` | Requête terminée après un changement de page (serveur lancé avec `--delai=800`) |
| Journal (bouton de l'indicateur) | Détail de chaque requête et de chaque visite, export JSON |

## 8. Limites connues

- Mesures validées sur Chromium uniquement. Firefox et Safari n'exposent pas `deliveryType` : une ressource à 0 o y est « indéterminée ». Le poids de la page reste connu (corps encodé + 300 o), mais son transfert est affiché « non confirmé » à côté du total de session.
- Validation faite en local (HTTP/1.1, Brotli q11), puis sur Vercel (build ffb62d7 : 12 séries sans anomalie, voir `docs/SUIVI-POIDS.md`). Chaque nouveau déploiement doit être remesuré (procédure dans le README).
- Catalogue des tailles (`sessionStorage`, clé `eroom.tailles.v2`) : une valeur de 300 o au plus n'y est jamais retenue (ce serait le forfait d'en-têtes seul). La clé v1 est abandonnée : elle pouvait contenir 300 o pour des modules revalidés sous une version antérieure, ce qui faisait afficher des salles trop légères. Le catalogue n'est pas effacé par « Recommencer à zéro », car il ne contient aucun compteur, seulement la taille déjà mesurée de fichiers dont le nom haché garantit le contenu. Il sert uniquement quand le navigateur ne rapporte pas cette taille.
- Ressource opaque (autre origine) : même le protocole DevTools rapporte 0 o à la fin du chargement. L'application la classe « mesure indisponible » et rend la visite « non concluante ».
- Le budget statique compresse en Brotli q11. L'hébergeur peut compresser moins fort : seule la mesure réseau fait foi.
- Sources des contenus : voir [SOURCES.md](SOURCES.md).
