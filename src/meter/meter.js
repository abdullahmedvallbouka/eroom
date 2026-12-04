// Moteur de mesure EROOM — aucune valeur simulée : tout provient de Resource Timing / Navigation Timing.
//
// Définitions
//  - Visite : intervalle entre deux changements de page (navigation SPA, chargement ou rechargement du document).
//  - Une requête appartient à la visite pendant laquelle elle a COMMENCÉ (entry.startTime), même si elle se
//    termine après un changement de page ; les verdicts sont alors recalculés.
//  - transferSize (spec Resource Timing) = taille encodée du corps + forfait de 300 octets pour les en-têtes.
//    Ce n'est PAS la taille exacte des en-têtes HTTP ; c'est la valeur que le navigateur expose.
//  - Poids d'une page : taille complète de ses ressources, même servies par le cache (corps encodé mesuré + 300 o).
//    Total de la session : somme des poids des pages vues ; octets réellement transférés affichés à côté.
//    Détail : regles.js (tailleComplete, ressourcesPage, calculer).

import { seuil as SEUIL_CONFIG } from '../../eroom.config.json';
import { ST, classer, statutHttp, visiteOrigine, calculer, totalSession, totalTransfert, taillesConnues } from './regles.js';

export { ST };
export const SEUIL = SEUIL_CONFIG; // octets (1 ko = 1000 o, comme Chrome DevTools) — source : eroom.config.json
const KEY = 'eroom.session.v1';
// Tailles mesurées des fichiers hachés (/assets/…) dans cet onglet. Conservées par « Recommencer à zéro » : ce ne sont
// pas des compteurs, mais la taille déjà mesurée d'un contenu immuable, utile quand une revalidation ne la rapporte pas.
// v2 : un catalogue v1 pouvait contenir 300 o (forfait seul) pour des fichiers revalidés sous une version antérieure.
const KEY_TAILLES = 'eroom.tailles.v2';
let catalogue = {};
// « Mesure en cours » tant que la page n'est pas affichée ou qu'une requête est arrivée il y a moins de CALME_MS.
// Resource Timing ne signale que les requêtes terminées : c'est une fenêtre d'observation, pas une preuve d'absence.
const CALME_MS = 1000;

function chemin(url) {
  try {
    const u = new URL(url, location.href);
    return u.origin === location.origin ? u.pathname + u.search : u.href;
  } catch { return String(url); }
}

const docId = Math.random().toString(36).slice(2, 10);
let session = null;
const vus = new Set();      // anti-doublon des entrées du document courant
const abonnes = new Set();
let sauvegardePrevue = false;
let affichee = false;      // contenu de la visite courante rendu ?
let minuterie = 0;
let gele = false; // vrai pendant une réinitialisation : plus aucune écriture
// Socle commun (JS d'entrée et CSS cités par index.html) : exclu du poids des pages suivantes de la SPA.
let commun = new Set();

function nouvelleSession() {
  return { id: Math.random().toString(36).slice(2, 10), debut: Date.now(), seuil: SEUIL, maxIdx: 0, visites: [] };
}

function charger() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY));
    if (s && Array.isArray(s.visites)) {
      for (const v of s.visites) v.enCours = false;
      s.seuil = SEUIL; // le seuil suit la configuration déployée
      return s;
    }
  } catch { /* stockage indisponible ou corrompu : nouvelle session */ }
  return null;
}

function sauver() {
  if (sauvegardePrevue || gele) return;
  sauvegardePrevue = true;
  queueMicrotask(() => {
    sauvegardePrevue = false;
    try { sessionStorage.setItem(KEY, JSON.stringify(session)); sessionStorage.setItem(KEY_TAILLES, JSON.stringify(catalogue)); } catch { /* quota / mode privé */ }
  });
}

function notifier() {
  calculer(session.visites, session.seuil, commun, catalogue);
  for (const [u, o] of taillesConnues(session.visites)) if (u.startsWith('/assets/')) catalogue[u] = o;
  sauver();
  for (const f of abonnes) f(session);
  dispatchEvent(new CustomEvent('eroom:maj'));
}

function planifierStabilite() {
  clearTimeout(minuterie);
  if (!affichee) return;
  const v = visiteCourante();
  minuterie = setTimeout(() => { if (v === visiteCourante()) { v.enCours = false; notifier(); } }, CALME_MS);
}

function visiteCourante() { return session.visites[session.visites.length - 1]; }

function ajouterVisite(route, type, t0) {
  for (const v of session.visites) v.enCours = false;
  affichee = false;
  clearTimeout(minuterie);
  session.visites.push({
    enCours: true,
    n: session.visites.length + 1,
    route, type,
    doc: docId,
    t0: Math.round(t0 * 10) / 10,   // ms depuis le timeOrigin du document
    date: Date.now(),
    ressources: [],
  });
  notifier();
}

function enregistrer(e) {
  const cle = e.entryType + '|' + e.name + '|' + e.startTime;
  if (vus.has(cle)) return;
  vus.add(cle);

  // Visite d'origine : dernière visite de CE document ayant commencé avant la requête.
  const cible = visiteOrigine(session.visites, docId, e.startTime);
  if (!cible) return; // ne devrait pas arriver : la visite de chargement commence à t0 = 0

  const suivante = session.visites[cible.n]; // visite n+1 (index n)
  const k = classer(e);
  const u = chemin(e.name);
  const t = e.entryType === 'navigation' ? 'document' : e.initiatorType;
  cible.ressources.push({
    u, t,
    // Socle de CE document (HTML, JS d'entrée, CSS) : marqué à l'enregistrement, car les noms hachés changent d'une version à l'autre.
    socle: t === 'document' || commun.has(u),
    debut: Math.round(e.startTime),
    fin: Math.round(e.responseEnd),
    ts: typeof e.transferSize === 'number' ? e.transferSize : null,
    enc: e.encodedBodySize ?? null,
    dec: e.decodedBodySize ?? null,
    dt: e.deliveryType ?? null,
    st: statutHttp(e, k),        // null si non déterminable (revalidation, cache)
    p: e.nextHopProtocol || null,
    c: k.c, b: k.b, est: k.est, reval: k.reval,
    // Terminée après le changement de page suivant : attribuée quand même à sa visite d'origine.
    tardive: !!(suivante && suivante.doc === docId && e.responseEnd > suivante.t0),
  });
  if (cible === visiteCourante()) { cible.enCours = true; planifierStabilite(); }
  notifier();
}

/** Démarre la mesure. Doit être appelé le plus tôt possible. */
export function initMeter(route) {
  commun = new Set([...document.querySelectorAll('script[src], link[rel="stylesheet"][href]')].map((e) => chemin(e.src || e.href)));
  try { catalogue = JSON.parse(sessionStorage.getItem(KEY_TAILLES)) || {}; } catch { catalogue = {}; }
  session = charger();
  const nav = performance.getEntriesByType('navigation')[0];
  const navType = nav?.type || 'navigate';
  let type;
  if (!session) { session = nouvelleSession(); type = 'chargement'; }
  else type = navType === 'reload' ? 'rechargement'
    : navType === 'back_forward' ? 'historique-document'
    : 'nouveau-document';
  ajouterVisite(route, type, 0);

  try { performance.setResourceTimingBufferSize(1000); } catch { /* ignoré */ }
  if ('PerformanceObserver' in window) {
    const po = new PerformanceObserver((liste) => { for (const e of liste.getEntries()) enregistrer(e); });
    // buffered: récupère aussi les entrées antérieures à l'enregistrement (HTML, CSS, JS d'entrée).
    try { po.observe({ type: 'navigation', buffered: true }); } catch { /* ignoré */ }
    try { po.observe({ type: 'resource', buffered: true }); } catch { /* ignoré */ }
  }

  // Restauration depuis le bfcache : la page revient sans rechargement, c'est une nouvelle visite.
  addEventListener('pageshow', (ev) => { if (ev.persisted) ajouterVisite(route, 'bfcache', performance.now()); });
  addEventListener('pagehide', () => { if (gele) return; try { sessionStorage.setItem(KEY, JSON.stringify(session)); } catch {} });

  window.__EROOM = { get session() { return session; }, exporter, SEUIL };
  return { type, navType };
}

/** Nouvelle visite SPA. À appeler AVANT de déclencher le chargement du contenu de la page. */
export function demarrerVisite(route, type) {
  ajouterVisite(route, type, performance.now());
}

/** Le routeur signale que le contenu de la visite courante est affiché. */
export function pageAffichee() { affichee = true; planifierStabilite(); }

export function prochainIndex() { session.maxIdx += 1; sauver(); return session.maxIdx; }
export function observer(f) { abonnes.add(f); f(session); return () => abonnes.delete(f); }
export function getSession() { return session; }
export { visiteCourante };

export function exporter() {
  return {
    genere: new Date().toISOString(),
    userAgent: navigator.userAgent,
    methode: 'Resource Timing / Navigation Timing ; poids de page = taille complète des ressources affichées (transferSize, ou corps encodé + 300 o si servi par le cache) ; total = somme des poids des pages ; transfere = octets transférés ; attribution par startTime',
    session,
    total: totalSession(session.visites),
    transfere: totalTransfert(session.visites),
  };
}

/**
 * « Recommencer à zéro » : efface la session puis passe par /reinitialiser/, servie avec
 * « Clear-Site-Data: "cache" ». Le cache HTTP du site est vidé : la nouvelle première visite (salle 1)
 * est un vrai chargement à froid, mesuré comme celui d'un visiteur qui arrive pour la première fois.
 * Les octets de /reinitialiser/ (hors session, document sans compteur) ne sont attribués à aucune visite.
 */
export function reinitialiser() {
  gele = true;
  try { sessionStorage.removeItem(KEY); } catch {}
  // Paramètre unique : jamais de réponse conditionnelle (304), l'en-tête Clear-Site-Data est toujours reçu.
  location.replace('/reinitialiser/?' + Date.now());
}
