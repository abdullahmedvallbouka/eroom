// Routeur SPA par hash. Chaque salle est un module chargé à la demande (aucun préchargement des salles futures).
// Contrat d'un module de salle : export titre, html, css (chaîne, optionnelle), init(main) → nettoyage (optionnel).
import { demarrerVisite, prochainIndex, pageAffichee, SEUIL } from './meter/meter.js';

export const SALLES = [
  { route: '/', titre: 'Le Musée', charger: () => import('./pages/p1-musee.js') },
  // Ordre de visite : salles 2 à 6 classées par poids décroissant (mesuré), pour que chaque page pèse moins que la précédente.
  { route: '/reussites', titre: 'Les grandes réussites', charger: () => import('./pages/p2-reussites.js') },
  { route: '/collectif', titre: 'La force du collectif', charger: () => import('./pages/p3-collectif.js') },
  { route: '/pourquoi', titre: 'Pourquoi célébrer ?', charger: () => import('./pages/p4-pourquoi.js') },
  { route: '/espoir', titre: "Transmettre l'espoir", charger: () => import('./pages/p5-espoir.js') },
  { route: '/vision', titre: 'Notre vision du musée', charger: () => import('./pages/p6-vision.js') },
];

export const routeCourante = () => (location.hash.replace(/^#/, '') || '/');

let idxCourant = 0;
let jeton = 0;
let nettoyer = null;
const stylesInjectes = new Set();

// Repère la position dans l'historique pour qualifier la visite (navigation, retour, avance).
function positionHistorique() {
  const idx = history.state?.idx;
  if (typeof idx === 'number') return idx;
  const n = prochainIndex();
  history.replaceState({ ...(history.state || {}), idx: n }, '');
  return n;
}

function piedDeSalle(i) {
  const prec = SALLES[i - 1], suiv = SALLES[i + 1];
  return `<nav class="suite-salles" aria-label="Salles voisines">
    ${prec ? `<a class="precedente" href="#${prec.route}"><small>← Salle ${i}</small>${prec.titre}</a>` : '<span></span>'}
    ${suiv ? `<a class="suite" href="#${suiv.route}"><small>Salle ${i + 2} →</small>${suiv.titre}</a>` : `<a class="precedente" href="#/"><small>↺ Retour</small>Entrée du musée</a>`}
  </nav>`;
}

async function afficher(route, focus) {
  const main = document.getElementById('contenu');
  const t = ++jeton;
  const i = SALLES.findIndex((s) => s.route === route);
  let page = null;
  if (i >= 0) {
    try { page = await SALLES[i].charger(); } catch { page = null; }
  }
  if (t !== jeton) return; // une navigation plus récente a eu lieu entre-temps

  if (nettoyer) { try { nettoyer(); } catch { /* ignoré */ } nettoyer = null; }
  if (page?.css && !stylesInjectes.has(route)) {
    const st = document.createElement('style');
    st.textContent = page.css;
    document.head.append(st);
    stylesInjectes.add(route);
  }
  if (page) {
    const num = `<p class="salle-num">Salle ${i + 1} / ${SALLES.length}</p>`;
    // <!--seuil--> : valeur de S issue de eroom.config.json (via meter.js), jamais recopiée dans les pages.
    const seuil = (SEUIL / 1000).toLocaleString('fr-FR') + ' ko';
    main.innerHTML = (page.html.includes('<!--num-->') ? page.html.replace('<!--num-->', num) : num + page.html).replaceAll('<!--seuil-->', seuil) + piedDeSalle(i);
  } else {
    main.innerHTML = `<p class="salle-num">Erreur 404</p><h1 tabindex="-1">Salle introuvable</h1>
      <p>Cette salle n'existe pas — même l'équipe 404 ne l'a pas encore construite.</p><p><a href="#/">Retour à l'entrée du musée</a></p>`;
  }
  document.title = `${page?.titre || 'Salle introuvable'} — Musée des réussites de l'Humanité`;
  for (const a of document.querySelectorAll('.salles a')) {
    if (a.getAttribute('href') === '#' + route) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  // Petits écrans : le menu défile à l'horizontale ; on y centre la salle courante.
  const menu = document.querySelector('.salles'), cur = menu?.querySelector('[aria-current]');
  if (cur && menu.scrollWidth > menu.clientWidth) {
    const m = menu.getBoundingClientRect(), c = cur.getBoundingClientRect();
    menu.scrollLeft += c.left - m.left - (m.width - c.width) / 2;
  }
  if (page?.init) nettoyer = page.init(main) || null;
  if (focus) {
    (main.querySelector('h1') || main).focus({ preventScroll: true });
    scrollTo({ top: 0 });
    document.getElementById('annonce').textContent = page?.titre || 'Salle introuvable';
  }
  pageAffichee();
}

export function initRouter() {
  idxCourant = positionHistorique();
  afficher(routeCourante(), false);

  addEventListener('hashchange', () => {
    const idx = positionHistorique();
    const type = idx < idxCourant ? 'retour' : idx > idxCourant && history.state?.vu ? 'avance' : 'navigation';
    idxCourant = idx;
    history.replaceState({ ...history.state, vu: true }, '');
    // La visite démarre AVANT la demande du module : ses requêtes lui sont attribuées.
    demarrerVisite(routeCourante(), type);
    afficher(routeCourante(), true);
  });
  history.replaceState({ ...history.state, vu: true }, '');
}
