// Tests des règles EROOM (node --test, aucune dépendance).
// Les entrées simulées ici ne servent qu'à tester la logique ; l'application ne lit que Resource Timing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ST, classer, statutHttp, visiteOrigine, calculer, totalSession, totalTransfert, tailleComplete, ressourcesPage, taillesConnues } from '../src/meter/regles.js';

const S = 50_000;
// Ressource déjà classée, comme la stocke meter.js
const res = (b, c = ST.RESEAU, est = 0) => ({ b, c, est });
const visite = (...ressources) => ({ doc: 'd1', t0: 0, ressources });

test('classer : réponse réseau = transferSize (corps encodé + 300 forfaitaires)', () => {
  const k = classer({ transferSize: 1018, encodedBodySize: 718, decodedBodySize: 1977, responseStart: 5 });
  assert.deepEqual(k, { c: ST.RESEAU, b: 1018, est: 0, reval: false });
});

test('classer : revalidation 304 détectée, statut HTTP non affiché', () => {
  const e = { transferSize: 300, encodedBodySize: 718, decodedBodySize: 1977, responseStart: 5, responseStatus: 200 };
  const k = classer(e);
  assert.equal(k.c, ST.RESEAU);
  assert.equal(k.b, 300);
  assert.equal(k.reval, true);
  assert.equal(statutHttp(e, k), null, 'Chromium rapporte 200 pour un 304 : ne pas l\'afficher');
});

test('classer : statut HTTP affiché seulement pour un échange réseau réel', () => {
  const e = { transferSize: 1018, encodedBodySize: 718, responseStatus: 200, responseStart: 5 };
  assert.equal(statutHttp(e, classer(e)), 200);
  const cache = { transferSize: 0, encodedBodySize: 718, decodedBodySize: 1977, deliveryType: 'cache', responseStatus: 200, responseStart: 5 };
  assert.equal(statutHttp(cache, classer(cache)), null);
  const sansStatut = { transferSize: 1018, encodedBodySize: 718, responseStart: 5 };
  assert.equal(statutHttp(sansStatut, classer(sansStatut)), null);
});

test('classer : transferSize = 0 n\'est un cache que si deliveryType le confirme', () => {
  assert.equal(classer({ transferSize: 0, encodedBodySize: 446, decodedBodySize: 885, deliveryType: 'cache', responseStart: 3 }).c, ST.CACHE);
  const k = classer({ transferSize: 0, encodedBodySize: 446, decodedBodySize: 885, deliveryType: '', responseStart: 3 });
  assert.equal(k.c, ST.INDETERMINE);
  assert.equal(k.b, 0, 'jamais compté comme mesuré');
  assert.equal(k.est, 746, 'estimation haute = corps + forfait');
  assert.equal(classer({ transferSize: 0, encodedBodySize: 446, decodedBodySize: 885, responseStart: 3 }).c, ST.INDETERMINE,
    'navigateur sans deliveryType');
});

test('classer : mesures indisponibles (API absente, ressource opaque)', () => {
  const sansApi = classer({ encodedBodySize: 446 });
  assert.equal(sansApi.c, ST.INDISPONIBLE);
  assert.equal(sansApi.b, 0);
  assert.equal(sansApi.est, 446);
  const opaque = classer({ transferSize: 0, encodedBodySize: 0, decodedBodySize: 0, responseStart: 0 });
  assert.equal(opaque.c, ST.INDISPONIBLE);
});

test('règle : première visite = référence, sans limite', () => {
  const [v] = calculer([visite(res(900_000))], S);
  assert.equal(v.verdict, 'reference');
  assert.equal(v.limite, null);
});

test('règle : conforme jusqu\'au seuil, non conforme au-dessus', () => {
  const vs = calculer([visite(res(7_223)), visite(res(50_000)), visite(res(50_001))], S);
  assert.equal(vs[1].verdict, 'conforme', 'égal au seuil');
  assert.equal(vs[2].verdict, 'non-conforme', 'au-dessus du seuil et de ⅔ × 50 000');
});

test('règle : dès la deuxième page, la limite est le seuil fixe, même quand ⅔ de la précédente est plus grand', () => {
  const vs = calculer([visite(res(120_000)), visite(res(50_000)), visite(res(50_001))], S);
  assert.equal(vs[1].deuxTiers, 80_000, '⅔ de la précédente, gardé pour l\'affichage');
  assert.equal(vs[1].limite, S, 'le seuil, plus strict que ⅔ × 120 000');
  assert.equal(vs[1].verdict, 'conforme', 'égal au seuil');
  assert.equal(vs[2].limite, S);
  assert.equal(vs[2].verdict, 'non-conforme');
  const sousDeuxTiers = calculer([visite(res(120_000)), visite(res(80_000))], S);
  assert.equal(sousDeuxTiers[1].verdict, 'non-conforme', 'au-dessus du seuil fixe, même à ⅔ × 120 000 tout juste');
});

test('règle : une page sans aucune ressource (0 o) est conforme ; la suivante reste limitée au seuil', () => {
  // Visite lourde → page sans ressource → page de 60 ko : limite S.
  const vs = calculer([visite(res(150_000)), visite(), visite(res(60_000))], S);
  assert.equal(vs[1].verdict, 'conforme');
  assert.equal(vs[1].poids, 0);
  assert.equal(vs[2].limite, S);
  assert.equal(vs[2].verdict, 'non-conforme');
});

test('visites répétées : 0 requête = 0 o, conforme, total inchangé', () => {
  const vs = calculer([visite(res(7_223)), visite(res(637)), visite(res(607)), visite(), visite()], S);
  assert.deepEqual(vs.map((v) => v.verdict), ['reference', 'conforme', 'conforme', 'conforme', 'conforme']);
  assert.equal(totalSession(vs), 8_467);
});

test('mesures inconnues : verdict non concluant, jamais conforme', () => {
  const vs = calculer([visite(res(7_223)), visite(res(637), res(0, ST.INDETERMINE, 746))], S);
  assert.equal(vs[1].verdict, 'non-concluant');
  assert.equal(vs[1].poids, 637, 'l\'estimation n\'entre pas dans le poids mesuré');
  assert.equal(vs[1].estimation, 746);
  assert.equal(vs[1].inconnues, 1);
  const opaque = calculer([visite(res(7_223)), visite(res(0, ST.INDISPONIBLE))], S);
  assert.equal(opaque[1].verdict, 'non-concluant');
});

test('mesures inconnues : violation certaine si la borne basse dépasse déjà', () => {
  const vs = calculer([visite(res(7_223)), visite(res(60_000), res(0, ST.INDETERMINE, 500))], S);
  assert.equal(vs[1].verdict, 'non-conforme');
});

test('attribution : une requête tardive reste dans sa visite d\'origine et met à jour les verdicts', () => {
  const vs = [
    { doc: 'd1', t0: 0, ressources: [res(7_223)] },
    { doc: 'd1', t0: 3_389, ressources: [] },
    { doc: 'd1', t0: 3_499, ressources: [] },
  ];
  // Requête commencée à 3 390 ms (visite 2), terminée après le début de la visite 3.
  assert.equal(visiteOrigine(vs, 'd1', 3_390), vs[1]);
  vs[1].ressources.push(res(120_000));
  calculer(vs, S);
  assert.equal(vs[1].verdict, 'non-conforme');
  assert.equal(vs[2].deuxTiers, 80_000, 'deux tiers de la visite précédente recalculés');
  assert.equal(vs[2].limite, S);
});

test('attribution : les visites d\'un autre document (avant rechargement) sont ignorées', () => {
  const vs = [
    { doc: 'ancien', t0: 0, ressources: [] },
    { doc: 'ancien', t0: 5_000, ressources: [] },
    { doc: 'nouveau', t0: 0, ressources: [] },
  ];
  assert.equal(visiteOrigine(vs, 'nouveau', 10), vs[2]);
  assert.equal(visiteOrigine(vs, 'nouveau', 6_000), vs[2], 'pas la visite 5 000 ms de l\'ancien document');
});

test('session : cumulative, inclut la première visite, ne diminue jamais', () => {
  const vs = [visite(res(7_223))];
  const totaux = [];
  // Dernier ajout : revalidation (304, 300 o transférés) d'un fichier dont le corps encodé fait 718 o.
  for (const ajout of [res(637), res(607), null, null, { ...res(300), enc: 718, reval: true }]) {
    vs.push(visite(...(ajout ? [ajout] : [])));
    calculer(vs, S);
    totaux.push(totalSession(vs));
  }
  assert.deepEqual(totaux, [7_860, 8_467, 8_467, 8_467, 9_485]);
  assert.equal(totalTransfert(vs), 8_767, 'la revalidation ne transfère que le forfait de 300 o');
  for (let i = 1; i < totaux.length; i++) assert.ok(totaux[i] >= totaux[i - 1]);
});

test('réduction : pourcentage par rapport à la visite précédente, seulement si calculable', () => {
  const vs = calculer([visite(res(12_000)), visite(res(4_000)), visite(), visite(res(3_000)), visite(res(3_600)),
    visite(res(500), res(0, ST.INDETERMINE, 700))], 20_000);
  assert.equal(vs[0].reduction, null, 'référence');
  assert.equal(vs[1].reduction, 66.7);
  assert.equal(vs[2].reduction, 100, 'revisite à 0 o');
  assert.equal(vs[3].reduction, null, 'précédente à 0 o : non calculable');
  assert.equal(vs[4].reduction, -20, 'augmentation affichée en négatif');
  assert.equal(vs[5].reduction, null, 'mesure inconnue : non calculable');
});

test('seuil 20 000 o : parcours linéaire décroissant puis stabilisé', () => {
  const vs = calculer([visite(res(14_000)), visite(res(4_500)), visite(res(3_000)), visite(res(2_900)), visite(res(2_500))], 20_000);
  assert.deepEqual(vs.slice(1).map((v) => v.verdict), ['conforme', 'conforme', 'conforme', 'conforme']);
  const p = calculer([visite(res(14_000)), visite(), visite(res(20_001))], 20_000);
  assert.equal(p[2].verdict, 'non-conforme', 'page > S après une revisite à 0 o');
});

test('rechargement : compté dans la session, hors comparaison, la suite se compare à la dernière page', () => {
  const vs = calculer([
    { type: 'chargement', ressources: [res(10_944)] },
    { type: 'navigation', ressources: [res(2_264)] },
    { type: 'rechargement', ressources: [res(11_102)] },
    { type: 'navigation', ressources: [res(1_559)] },
  ], 3_000);
  assert.equal(vs[2].verdict, 'rechargement');
  assert.equal(vs[2].limite, null);
  assert.equal(vs[2].poids, 11_102, 'octets conservés');
  assert.equal(totalSession(vs), 25_869, 'le rechargement contribue au total');
  assert.equal(vs[3].limite, 3_000, 'le seuil fixe');
  assert.equal(vs[3].deuxTiers, 1_509, 'deux tiers de la visite 2, pas du rechargement');
  assert.equal(vs[3].reduction, 31.1, 'réduction calculée par rapport à la visite 2');
  assert.equal(vs[3].verdict, 'conforme');
});

test('seuil 3 000 o : pas de conformité fictive', () => {
  const vs = calculer([{ type: 'chargement', ressources: [res(10_944)] }, { type: 'navigation', ressources: [res(3_001)] },
    { type: 'navigation', ressources: [res(0, ST.INDETERMINE, 500)] }], 3_000);
  assert.equal(vs[1].limite, 3_000, 'le seuil, même si ⅔ × 10 944 = 7 296 est plus grand');
  assert.equal(vs[1].deuxTiers, 7_296);
  assert.equal(vs[1].verdict, 'non-conforme', 'au-dessus du seuil fixe');
  assert.equal(vs[2].limite, 3_000);
  assert.equal(vs[2].verdict, 'non-concluant', 'mesure inconnue jamais conforme');
  const v = calculer([{ type: 'chargement', ressources: [res(3_500)] }, { type: 'navigation', ressources: [res(3_001)] }], 3_000);
  assert.equal(v[1].verdict, 'non-conforme');
});

// Ressource complète, comme la stocke meter.js
const r = (u, t, c, b, enc, reval = false) => ({ u, t, c, b, enc, reval, est: 0 });
const COMMUN = new Set(['/assets/index.js', '/assets/index.css']);
const entree = () => ({ n: 1, doc: 'd1', route: '/', type: 'chargement', ressources: [r('/', 'document', ST.RESEAU, 1_375, 1_075),
  r('/assets/index.js', 'script', ST.RESEAU, 5_213, 4_913), r('/assets/index.css', 'link', ST.RESEAU, 2_343, 2_043),
  r('/assets/p1.js', 'script', ST.RESEAU, 2_106, 1_806), r('/assets/hall.svg', 'img', ST.RESEAU, 3_906, 3_606)] });

test('taille complète : réseau = transferSize, cache et 304 = corps encodé + 300, opaque = inconnue', () => {
  assert.equal(tailleComplete(r('/a.js', 'script', ST.RESEAU, 2_106, 1_806)), 2_106);
  assert.equal(tailleComplete(r('/a.js', 'script', ST.CACHE, 0, 1_806)), 2_106, 'même formule que transferSize');
  assert.equal(tailleComplete(r('/a.js', 'script', ST.RESEAU, 300, 1_806, true)), 2_106, 'revalidation : le corps vient du cache');
  assert.equal(tailleComplete(r('/a.js', 'script', ST.INDETERMINE, 0, 1_806)), 2_106, 'transfert incertain, taille connue');
  assert.equal(tailleComplete(r('https://x.example/a.js', 'script', ST.INDISPONIBLE, 0, 0)), null);
});

test('poids de page : une revisite sans requête affiche le poids complet de la salle ; total = somme des poids, transféré à part', () => {
  const vs = calculer([entree(),
    { n: 2, doc: 'd1', route: '/pourquoi', type: 'navigation', ressources: [r('/assets/p2.js', 'script', ST.RESEAU, 7_940, 7_640)] },
    { n: 3, doc: 'd1', route: '/', type: 'retour', ressources: [] }], 12_000, COMMUN);
  assert.equal(vs[0].poids, 14_943, '1re page : document + socle commun + salle');
  assert.equal(vs[2].poids, 6_012, 'salle 1 seule : module + illustration, sans document ni socle commun');
  assert.equal(vs[2].transfert, 0, 'rien n\'a été transféré');
  assert.equal(vs[2].limite, 12_000);
  assert.equal(vs[2].verdict, 'conforme');
  assert.equal(vs[2].reduction, 24.3, 'réduction calculée sur les poids complets');
  assert.equal(totalSession(vs), 14_943 + 7_940 + 6_012, 'total de session = somme des poids affichés');
  assert.equal(totalTransfert(vs), 14_943 + 7_940, 'transféré : seulement ce qui a circulé');
  assert.deepEqual(ressourcesPage(vs, vs[2], COMMUN).map((x) => x.u), ['/assets/p1.js', '/assets/hall.svg']);
});

test('poids de page : ressources servies par le cache HTTP comptées à leur taille complète', () => {
  const vs = calculer([entree(), { n: 2, doc: 'd2', route: '/pourquoi', type: 'navigation', ressources: [
    r('/assets/p2.js', 'script', ST.CACHE, 0, 1_553), r('/assets/epaules.svg', 'img', ST.RESEAU, 2_172, 1_872)] }], 12_000, COMMUN);
  assert.equal(vs[1].poids, 1_853 + 2_172);
  assert.equal(vs[1].transfert, 2_172);
});

test('poids de page : jamais de ressource empruntée à un autre document ni à une autre salle', () => {
  const vs = calculer([entree(),
    { n: 2, doc: 'd2', route: '/', type: 'navigation', ressources: [] },
    { n: 3, doc: 'd2', route: '/pourquoi', type: 'navigation', ressources: [] }], 12_000, COMMUN);
  assert.equal(vs[1].poids, 0, 'autre document : la salle 1 n\'y a jamais été chargée');
  assert.equal(vs[2].poids, 0);
});

test('poids de page : un chargement de document compte toutes ses ressources, même en cache', () => {
  const f5 = { n: 2, doc: 'd2', route: '/', type: 'rechargement', ressources: [r('/', 'document', ST.RESEAU, 300, 1_075, true),
    r('/assets/index.js', 'script', ST.CACHE, 0, 4_913), r('/assets/index.css', 'link', ST.CACHE, 0, 2_043), r('/assets/p1.js', 'script', ST.CACHE, 0, 1_806)] };
  const vs = calculer([entree(), f5], 12_000, COMMUN);
  assert.equal(vs[1].poids, 1_375 + 5_213 + 2_343 + 2_106);
  assert.equal(vs[1].transfert, 300);
  assert.equal(vs[1].verdict, 'rechargement');
});

test('nouveau chargement du document en cours de session : compté, hors comparaison', () => {
  const vs = calculer([entree(),
    { n: 2, doc: 'd1', route: '/vision', type: 'navigation', ressources: [r('/assets/p5.js', 'script', ST.RESEAU, 2_322, 2_022)] },
    { n: 3, doc: 'd2', route: '/', type: 'nouveau-document', ressources: entree().ressources },
    { n: 4, doc: 'd2', route: '/pourquoi', type: 'navigation', ressources: [r('/assets/p2.js', 'script', ST.RESEAU, 7_940, 7_640)] }], 12_000, COMMUN);
  assert.equal(vs[2].verdict, 'rechargement');
  assert.equal(vs[3].limite, 12_000, 'le seuil fixe');
  assert.equal(vs[3].deuxTiers, 1_548, 'comparée à la visite 2 (⅔ × 2 322), pas au nouveau chargement');
  assert.equal(vs[3].verdict, 'conforme');
});

test('poids de page : ressource opaque = non concluant ; transfert incertain mais taille connue = conclusif', () => {
  const opaque = calculer([entree(), { n: 2, doc: 'd1', route: '/pourquoi', type: 'navigation', ressources: [
    r('/assets/p2.js', 'script', ST.RESEAU, 1_853, 1_553), r('https://x.example/f.woff2', 'css', ST.INDISPONIBLE, 0, 0)] }], 12_000, COMMUN);
  assert.equal(opaque[1].verdict, 'non-concluant');
  assert.equal(opaque[1].inconnues, 1);
  const k = classer({ transferSize: 0, encodedBodySize: 1_553, decodedBodySize: 3_000, deliveryType: '', responseStart: 3 });
  const indet = calculer([entree(), { n: 2, doc: 'd1', route: '/pourquoi', type: 'navigation', ressources: [
    { u: '/assets/p2.js', t: 'script', enc: 1_553, ...k }] }], 12_000, COMMUN);
  assert.equal(indet[1].poids, 1_853);
  assert.equal(indet[1].verdict, 'conforme');
  assert.equal(indet[1].transfert, 0);
  assert.equal(indet[1].estimation, 1_853, 'transfert possible signalé, jamais additionné au total');
});

test("poids de page : le socle d'une ancienne version (autres noms hachés) n'est jamais compté dans une salle", () => {
  // Visite 1 chargée avec l'ancienne version ; le document courant connaît d'autres noms pour le socle.
  const ancien = entree();
  for (const x of ancien.ressources) x.socle = x.t === 'document' || x.u.startsWith('/assets/index');
  const vs = calculer([ancien,
    { n: 2, doc: 'd1', route: '/pourquoi', type: 'navigation', ressources: [r('/assets/p2.js', 'script', ST.RESEAU, 7_940, 7_640)] },
    { n: 3, doc: 'd1', route: '/', type: 'retour', ressources: [] }], 12_000, new Set(['/assets/index-NOUVEAU.js']));
  assert.equal(vs[2].poids, 6_012, 'module + illustration de la salle 1 seulement');
  assert.equal(vs[2].verdict, 'conforme');
});

test('classer : 304 sans taille de corps (encodedBodySize = 0, deliveryType « cache ») = revalidation, jamais 300 o', () => {
  const k = classer({ transferSize: 300, encodedBodySize: 0, decodedBodySize: 0, deliveryType: 'cache', responseStart: 5 });
  assert.equal(k.c, ST.RESEAU);
  assert.equal(k.reval, true);
  assert.equal(tailleComplete({ u: '/assets/a.js', enc: 0, ...k }), null, 'taille inconnue plutôt que le forfait seul');
  assert.equal(tailleComplete({ u: '/assets/a.js', enc: 0, ...k }, new Map([['/assets/a.js', 2_106]])), 2_106,
    'taille déjà mesurée pour ce même fichier');
  const sansType = classer({ transferSize: 300, encodedBodySize: 0, deliveryType: '', responseStart: 5 });
  assert.equal(sansType.reval, true, 'en-têtes seuls, même sans deliveryType : aucun corps mesuré');
  assert.equal(sansType.b, 300, 'les 300 o comptent dans le transféré');
  assert.equal(tailleComplete({ u: '/assets/a.js', enc: 0, ...sansType }), null);
});

test('poids de page : 304 sans taille → taille mesurée ailleurs dans la session ou catalogue, sinon non concluant', () => {
  const sansTaille = (u, t) => r(u, t, ST.RESEAU, 300, 0, true);
  const vs = calculer([entree(), { n: 2, doc: 'd2', route: '/', type: 'nouveau-document', ressources: [
    r('/', 'document', ST.RESEAU, 1_375, 1_075), sansTaille('/assets/index.js', 'script'), sansTaille('/assets/index.css', 'link'),
    sansTaille('/assets/p1.js', 'script'), sansTaille('/assets/hall.svg', 'img')] }], 12_000, COMMUN);
  assert.equal(vs[1].poids, vs[0].poids, 'même page, même poids complet (et non 1 375 + 4 × 300)');
  assert.equal(vs[1].inconnues, 0);

  // Nouvelle session (« Recommencer à zéro ») : seules les tailles du catalogue des fichiers hachés sont connues.
  const seule = { n: 1, doc: 'd3', route: '/', type: 'chargement', ressources: [r('/', 'document', ST.RESEAU, 1_375, 1_075),
    sansTaille('/assets/index.js', 'script'), sansTaille('/assets/index.css', 'link'),
    sansTaille('/assets/p1.js', 'script'), sansTaille('/assets/hall.svg', 'img')] };
  const cat = { '/assets/index.js': 5_213, '/assets/index.css': 2_343, '/assets/p1.js': 2_106, '/assets/hall.svg': 3_906 };
  assert.equal(calculer([structuredClone(seule)], 12_000, COMMUN, cat)[0].poids, 14_943);
  const [inconnu] = calculer([structuredClone(seule)], 12_000, COMMUN, { '/assets/index.js': 5_213 });
  assert.equal(inconnu.inconnues, 3, 'tailles inconnues signalées : verdict non concluant, jamais un poids sous-estimé');
});

test('taille complète : une entrée enregistrée par une ancienne version (réseau, 300 o, sans corps) ne vaut jamais 300 o', () => {
  const ancienne = { u: '/assets/p5.js', t: 'script', c: ST.RESEAU, b: 300, enc: 0, reval: false, est: 0 };
  assert.equal(tailleComplete(ancienne), null, 'taille inconnue plutôt que le forfait seul');
  assert.equal(tailleComplete(ancienne, new Map([['/assets/p5.js', 1_663]])), 1_663);
  const connues = taillesConnues([{ ressources: [ancienne] }], { '/assets/p6.js': 300, '/assets/plan.svg': 1_332 });
  assert.equal(connues.has('/assets/p5.js'), false, 'une entrée sans corps mesuré ne nourrit pas le catalogue');
  assert.equal(connues.has('/assets/p6.js'), false, 'un catalogue à 300 o (forfait seul) est ignoré');
  assert.equal(connues.get('/assets/plan.svg'), 1_332);
});

test('poids de page : module servi sans taille et catalogue pollué à 300 o → non concluant, jamais sous-estimé', () => {
  // Cas constaté en production : salle 5 affichée à 2,2 ko au lieu de 3,6 ko (module compté 300 o).
  const vs = calculer([entree(), { n: 2, doc: 'd1', route: '/espoir', type: 'navigation', ressources: [
    r('/assets/p5.js', 'script', ST.CACHE, 0, 0), r('/assets/aube.svg', 'img', ST.RESEAU, 1_900, 1_600)] }],
  12_000, COMMUN, { '/assets/p5.js': 300 });
  assert.equal(vs[1].poids, 1_900, 'seule la taille mesurée est additionnée');
  assert.equal(vs[1].inconnues, 1, 'le module sans taille est signalé');
  assert.equal(vs[1].verdict, 'non-concluant');
  const ok = calculer([entree(), { n: 2, doc: 'd1', route: '/espoir', type: 'navigation', ressources: [
    r('/assets/p5.js', 'script', ST.CACHE, 0, 0), r('/assets/aube.svg', 'img', ST.RESEAU, 1_900, 1_600)] }],
  12_000, COMMUN, { '/assets/p5.js': 1_663 });
  assert.equal(ok[1].poids, 3_563, 'taille correcte du catalogue');
  assert.equal(ok[1].verdict, 'conforme');
});
