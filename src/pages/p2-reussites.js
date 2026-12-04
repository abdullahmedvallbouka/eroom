// Salle 2 — Les grandes réussites : frise illustrée, filtrable par thème (boutons à bascule accessibles).
import css from './p2-reussites.css?inline';
import frise from './img/frise.svg';
import ecriture from './img/ecriture.svg';
import adn from './img/adn.svg';
import lune from './img/lune.svg';

export { css };
export const titre = 'Les grandes réussites';

const OEUVRES = [
  ['education', 'Vers 3300-3200 av. J.-C.', "L'écriture", "À Uruk, en Mésopotamie, les premiers signes tracés sur l'argile servent d'abord à tenir des comptes, puis à noter la langue : lois, récits, savoirs.", ecriture, "Tablette d'argile couverte de signes cunéiformes"],
  ['sciences', '1687', 'Les Principia de Newton', 'Isaac Newton décrit mathématiquement les lois du mouvement et la gravitation universelle : le même calcul explique la chute d\'une pomme et l\'orbite de la Lune.'],
  ['medecine', '1796', 'La première vaccination', 'Edward Jenner protège un enfant contre la variole en lui inoculant la vaccine, une maladie bénigne de la vache. Le mot « vaccin » vient du latin vacca, la vache.'],
  ['medecine', '1928', 'La pénicilline', 'Alexander Fleming découvre le premier antibiotique. Produit en masse à partir des années 1940, il sauve depuis des millions de vies.'],
  ['education', '1948', "Le droit à l'éducation", "L'article 26 de la Déclaration universelle des droits de l'homme affirme que « toute personne a droit à l'éducation »."],
  ['sciences', '1953', "La double hélice de l'ADN", "James Watson et Francis Crick, s'appuyant notamment sur les clichés de Rosalind Franklin, décrivent la structure de la molécule de l'hérédité.", adn, "Double hélice d'ADN"],
  ['innovation', '1969', 'Premiers pas sur la Lune', 'En juillet 1969, la mission Apollo 11 dépose Neil Armstrong et Buzz Aldrin sur la Lune, fruit du travail de centaines de milliers de personnes.', lune, 'Module lunaire posé sur la Lune, la Terre dans le ciel'],
  ['medecine', '1980', 'La variole éradiquée', "L'Assemblée mondiale de la santé déclare la variole éradiquée : c'est la première maladie humaine vaincue, après une campagne mondiale de vaccination."],
  ['cooperation', '1987', 'Le protocole de Montréal', "Ce traité organise la fin des gaz qui détruisent la couche d'ozone. En 2009, avec la convention de Vienne, il devient le premier traité du système des Nations unies ratifié par tous les pays."],
  ['innovation', '1989', 'Le World Wide Web', 'Tim Berners-Lee propose le Web au CERN. En 1993, le CERN place la technologie dans le domaine public : chacun peut l\'utiliser librement.'],
  ['cooperation', '2000', 'Une station habitée en permanence', "Depuis le 2 novembre 2000, la Station spatiale internationale, exploitée par les agences des États-Unis, de Russie, d'Europe, du Japon et du Canada, est occupée sans interruption."],
];
const THEMES = { sciences: 'Sciences', medecine: 'Médecine', education: 'Éducation', innovation: 'Innovation', cooperation: 'Coopération' };

export const html = `
<header class="hero">
  <div>
    <!--num-->
    <h1 tabindex="-1">Les grandes réussites</h1>
    <p class="chapo">Onze jalons, de l'écriture à l'espace. Chacun a ouvert des possibilités que ses auteurs n'imaginaient pas.</p>
  </div>
  <figure class="hero-img"><img src="${frise}" width="1200" height="560" decoding="async"
    alt="Illustration : un chemin traverse les époques, jalonné de médaillons datés de −3300 à 2000 : tablette d'argile, gravitation, vaccin, ADN, fusée, station spatiale."></figure>
</header>
<ul class="filtres" aria-label="Filtrer par thème">
  <li><button type="button" data-filtre="" aria-pressed="true">Toutes</button></li>
  ${Object.entries(THEMES).map(([k, t]) => `<li><button type="button" data-filtre="${k}" aria-pressed="false">${t}</button></li>`).join('')}
</ul>
<p class="sr-only" aria-live="polite" id="filtre-etat"></p>
<ol class="frise">
  ${OEUVRES.map(([th, date, nom, texte, src, alt]) => `<li class="carte${src ? ' illustree' : ''}" data-theme="${th}">${src ? `<img src="${src}" width="600" height="360" decoding="async" alt="${alt}">` : ''}<div class="carte-corps"><span class="theme">${THEMES[th]}</span><span class="date">${date}</span><h3>${nom}</h3><p>${texte}</p></div></li>`).join('')}
</ol>
<p class="source">Sources : OMS, PNUE, Nations unies, NASA, ESA, CERN, Our World in Data.</p>`;

export function init(main) {
  const boutons = main.querySelectorAll('[data-filtre]');
  const oeuvres = main.querySelectorAll('.frise li');
  const etat = main.querySelector('#filtre-etat');
  main.querySelector('.filtres').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filtre]');
    if (!b) return;
    const f = b.dataset.filtre;
    for (const x of boutons) x.setAttribute('aria-pressed', String(x === b));
    let n = 0;
    for (const o of oeuvres) { o.hidden = !!f && o.dataset.theme !== f; if (!o.hidden) n++; }
    etat.textContent = `${n} réussite${n > 1 ? 's' : ''} affichée${n > 1 ? 's' : ''}`;
  });
}
