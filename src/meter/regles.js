// Règles EROOM pures (sans DOM ni navigateur) : classement des mesures, attribution, verdicts.
// Testées par tests/regles.test.mjs ; utilisées par meter.js.

/** Forfait d'en-têtes inclus par la spec Resource Timing dans transferSize (pas la taille réelle). */
export const FORFAIT_ENTETES = 300;

export const ST = {
  RESEAU: 'reseau',             // transferSize > 0 : octets transférés mesurés
  CACHE: 'cache',               // transferSize = 0 ET deliveryType = 'cache' : cache confirmé par le navigateur
  INDETERMINE: 'indetermine',   // transferSize = 0 sans confirmation de cache
  INDISPONIBLE: 'indisponible', // transferSize non exposé, ou ressource opaque (cross-origin sans Timing-Allow-Origin)
};

/**
 * Classe une entrée Resource/Navigation Timing.
 * b   : octets comptés comme mesurés ;
 * est : octets possibles mais non confirmés (jamais additionnés au poids mesuré) ;
 * reval : revalidation détectée (corps servi par le cache, seul le forfait d'en-têtes est transféré, ex. 304).
 */
export function classer(e) {
  const ts = e.transferSize;
  const enc = e.encodedBodySize || 0;
  if (typeof ts !== 'number') return { c: ST.INDISPONIBLE, b: 0, est: enc, reval: false };
  // transferSize ≤ forfait : seuls les en-têtes ont été transférés (304, corps servi par le cache). Une réponse 200
  // vaut au moins corps + 300 o. Chromium ne donne pas toujours la taille du corps (encodedBodySize = 0) : la taille
  // complète vient alors d'une autre mesure du même fichier, jamais du forfait seul.
  if (ts > 0) return { c: ST.RESEAU, b: ts, est: 0, reval: ts <= FORFAIT_ENTETES };
  if (e.deliveryType === 'cache') return { c: ST.CACHE, b: 0, est: 0, reval: false };
  if (!enc && !e.decodedBodySize && !e.responseStart) return { c: ST.INDISPONIBLE, b: 0, est: 0, reval: false };
  return { c: ST.INDETERMINE, b: 0, est: enc + FORFAIT_ENTETES, reval: false };
}

/**
 * Statut HTTP affichable, ou null s'il n'est pas déterminable.
 * Chromium rapporte responseStatus = 200 pour une revalidation 304 : on ne l'affiche donc pas dans ce cas,
 * ni pour une réponse issue du cache (statut de la réponse mise en cache, pas d'un échange réseau).
 */
export function statutHttp(e, k) {
  if (k.c !== ST.RESEAU || k.reval) return null;
  return e.responseStatus > 0 ? e.responseStatus : null;
}

/** Visite d'origine d'une requête : dernière visite du même document ayant commencé avant elle. */
export function visiteOrigine(visites, doc, startTime) {
  for (let i = visites.length - 1; i >= 0; i--) {
    const v = visites[i];
    if (v.doc === doc && v.t0 <= startTime) return v;
  }
  return null;
}

/**
 * Taille complète d'une ressource, comme si elle était téléchargée sans cache : c'est la valeur que le
 * navigateur expose en transferSize pour un échange réseau complet (corps encodé + 300 o forfaitaires).
 * - réponse réseau complète : transferSize mesuré ;
 * - cache ou revalidation (304) : corps encodé mesuré par le navigateur + forfait (même formule que transferSize) ;
 * - corps inconnu (ressource opaque, API absente) : null — la page n'est alors pas entièrement mesurée.
 */
export function tailleComplete(r, connues) {
  return tailleMesuree(r) ?? ((r.u && connues?.get(r.u)) || null); // jamais le forfait seul : inconnue plutôt que fausse
}

/**
 * Taille complète mesurée directement par une entrée (réponse réseau complète ou corps encodé connu), sinon null.
 * Une réponse réseau de 300 o au plus ne porte aucun corps mesuré : jamais retenue comme taille, y compris pour une
 * entrée enregistrée par une version antérieure qui la classait ainsi (elle compte seulement dans le transféré).
 */
function tailleMesuree(r) {
  if (r.c === ST.RESEAU && !r.reval && r.b > FORFAIT_ENTETES) return r.b;
  return r.enc > 0 ? r.enc + FORFAIT_ENTETES : null;
}

/**
 * Tailles complètes connues par URL : mesures de la session, complétées par un catalogue externe (fichiers hachés
 * déjà mesurés dans cet onglet ; un nom haché désigne toujours le même contenu). Sert quand une revalidation
 * ne rapporte pas la taille du corps.
 */
export function taillesConnues(visites, externe) {
  const m = new Map(externe ? Object.entries(externe).filter(([, o]) => o > FORFAIT_ENTETES) : []);
  for (const v of visites) for (const r of v.ressources) { const o = r.u ? tailleMesuree(r) : null; if (o != null) m.set(r.u, o); }
  return m;
}

/** Changements de page dans la SPA (même document) : la page peut réutiliser des modules déjà exécutés. */
const SPA = new Set(['navigation', 'retour', 'avance', 'bfcache']);

/**
 * Ressources qui composent la page affichée par la visite v.
 * Chargement de document : toutes ses requêtes (document, socle commun, salle).
 * Changement de page dans la SPA : ses requêtes, plus les ressources propres à la même salle déjà chargées
 * dans le même document (module déjà exécuté, image en mémoire : le navigateur ne refait alors aucune requête,
 * mais la page les affiche bien). Le document et le socle commun n'en font pas partie : marqués « socle » à
 * l'enregistrement dans leur propre document (les noms hachés changent d'une version déployée à l'autre).
 */
export function ressourcesPage(visites, v, commun = new Set()) {
  const page = [...v.ressources];
  if (!SPA.has(v.type) || v.route == null) return page;
  const vues = new Set(page.map((r) => r.u));
  for (const x of visites) {
    if (x === v) break;
    if (x.route !== v.route || x.doc !== v.doc) continue;
    for (const r of x.ressources) {
      if (r.socle || r.t === 'document' || commun.has(r.u) || vues.has(r.u)) continue;
      vues.add(r.u);
      page.push(r);
    }
  }
  return page;
}

/**
 * Recalcule poids, limites et verdicts de toutes les visites (en place).
 * - poids     : poids complet de la page affichée (somme des tailles complètes de ses ressources), qu'elles viennent
 *               du réseau ou du cache. C'est lui que la règle compare et que « Cette page » affiche.
 * - transfert : octets réellement transférés pendant la visite (somme des transferSize), affichés à côté.
 * Règle de l'énoncé : visite n ≥ 2 conforme si poids ≤ max(seuil, ⌊⅔ × poids(n−1)⌋).
 * Limite appliquée, plus stricte (engagement du projet) : le seuil fixe, pour toute page après la première. Une page
 * sous le seuil respecte toujours la règle de l'énoncé. Les deux tiers de la page précédente (deuxTiers) sont gardés
 * pour l'affichage.
 * Un rechargement ou un nouveau chargement du document n'est pas un changement de page du parcours : il est compté
 * dans la session, affiché, mais exclu de la comparaison ; la visite suivante est comparée à la dernière visite
 * qui n'en est pas un.
 */
export function calculer(visites, seuil, commun = new Set(), externe = null) {
  const connues = taillesConnues(visites, externe);
  let prec = null;
  for (const v of visites) {
    let transfert = 0, estime = 0;
    for (const r of v.ressources) { transfert += r.b; estime += r.est; }
    let poids = 0, inconnues = 0;
    for (const r of v.ressources) r.tc = tailleComplete(r, connues); // affichée dans le journal
    for (const r of ressourcesPage(visites, v, commun)) {
      const o = tailleComplete(r, connues);
      if (o == null) inconnues++; else poids += o;
    }
    v.poids = poids;
    v.transfert = transfert;
    v.estimation = estime;
    v.inconnues = inconnues;
    if (prec && HORS_COMPARAISON.has(v.type)) {
      v.limite = v.deuxTiers = v.reduction = null;
      v.verdict = 'rechargement';
      continue; // prec inchangé
    }
    if (!prec) {
      v.limite = v.deuxTiers = v.reduction = null;
      v.verdict = 'reference';
    } else {
      v.deuxTiers = Math.floor((2 * prec.poids) / 3);
      v.limite = seuil; // même quand les deux tiers de la précédente dépassent le seuil
      if (v.poids > v.limite) v.verdict = 'non-conforme';  // même sans les ressources inconnues : violation certaine
      else if (inconnues > 0) v.verdict = 'non-concluant'; // taille d'une ressource inconnue : on ne conclut pas
      else v.verdict = 'conforme';
      // Réduction par rapport à la visite précédente : seulement si les deux poids sont entièrement mesurés et non nuls.
      v.reduction = prec.poids > 0 && !inconnues && !prec.inconnues
        ? Math.round((1 - v.poids / prec.poids) * 1000) / 10
        : null;
    }
    prec = v;
  }
  return visites;
}

/** Types de visite exclus de la comparaison des transitions (octets toujours comptés dans la session). */
export const HORS_COMPARAISON = new Set(['rechargement', 'nouveau-document', 'historique-document']);

/** Poids total de la session : somme des poids des pages vues, rechargements compris (cohérent avec « Cette page »). */
export const totalSession = (visites) => visites.reduce((s, v) => s + (v.poids || 0), 0);
/** Octets réellement transférés depuis le début de la session (le cache ne coûte rien). */
export const totalTransfert = (visites) => visites.reduce((s, v) => s + (v.transfert || 0), 0);
