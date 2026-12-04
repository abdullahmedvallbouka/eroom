// Salle 4 — Pourquoi célébrer ? Quatre vitrines illustrées et une citation.
import css from './p4-pourquoi.css?inline';
import epaules from './img/epaules.svg';
import vie from './img/vie.svg';
import savoir from './img/savoir.svg';
import memoire from './img/memoire.svg';
import cooperation from './img/cooperation.svg';

export { css };
export const titre = 'Pourquoi célébrer ?';
const img = (src, alt) => `<img src="${src}" width="600" height="360" decoding="async" alt="${alt}">`;

export const html = `
<header class="hero">
  <div>
    <!--num-->
    <h1 tabindex="-1">Pourquoi célébrer ?</h1>
    <p class="chapo">Parce que le progrès n'a rien d'automatique. Se souvenir de ce qui a fonctionné, et de qui l'a rendu possible, donne des raisons et des moyens d'agir.</p>
  </div>
  <figure class="hero-img"><img src="${epaules}" width="1200" height="640" decoding="async"
    alt="Illustration : sous un ciel étoilé, un petit personnage debout sur les épaules d'un géant de pierre observe les étoiles à la lunette. Des livres sont empilés à ses pieds."></figure>
</header>

<ul class="grille vitrines">
  <li class="carte">${img(vie, "Courbe montante de l'espérance de vie, de 32 ans en 1900 à 73 ans en 2023")}<div class="carte-corps">
    <h3>Le progrès humain</h3>
    <p class="chiffre">32 ans en 1900 → 73 ans en 2023</p>
    <p>L'espérance de vie moyenne à la naissance dans le monde a plus que doublé en un peu plus d'un siècle, notamment grâce aux progrès de la santé publique. <span class="source">Source : Our World in Data (Riley 2005 ; ONU, World Population Prospects 2024).</span></p>
  </div></li>
  <li class="carte">${img(savoir, 'Un livre ouvert d’où s’envolent des lettres de plusieurs alphabets')}<div class="carte-corps">
    <h3>La transmission des connaissances</h3>
    <p class="chiffre">≈ 12 % en 1820 → plus de 8 adultes sur 10</p>
    <p>Vers 1820, environ 12 % de la population mondiale savait lire et écrire. Aujourd'hui, c'est le cas de plus de huit adultes sur dix, même si 739 millions de jeunes et d'adultes n'ont pas encore les compétences de base. L'imprimerie de Gutenberg, au milieu du XV<sup>e</sup> siècle, puis l'école pour tous ont démultiplié l'accès au savoir. <span class="source">Sources : Our World in Data ; UNESCO (2024).</span></p>
  </div></li>
  <li class="carte">${img(memoire, 'Des étagères d’archives, rouleaux et volumes, sous une loupe')}<div class="carte-corps">
    <h3>La mémoire collective</h3>
    <p class="chiffre">Depuis 1992</p>
    <p>Le programme Mémoire du monde de l'UNESCO protège les archives, manuscrits et enregistrements qui racontent notre histoire commune, pour qu'ils restent accessibles à tous. <span class="source">Source : UNESCO.</span></p>
  </div></li>
  <li class="carte">${img(cooperation, 'Trois générations se transmettent une lumière')}<div class="carte-corps">
    <h3>La coopération entre générations</h3>
    <p class="chiffre">Chaque découverte en prolonge une autre</p>
    <p>Les vaccins d'aujourd'hui prolongent les travaux de Jenner et de Pasteur ; le Web repose sur des décennies de recherche sur les réseaux. Célébrer une réussite, c'est aussi reconnaître tous ceux qui l'ont préparée.</p>
  </div></li>
</ul>

<blockquote class="citation">
  <p>« Nous sommes comme des nains assis sur des épaules de géants. »</p>
  <footer>Bernard de Chartres (XII<sup>e</sup> siècle), rapporté par Jean de Salisbury, <cite>Metalogicon</cite> (1159), livre III, chapitre 4. Traduit du latin.</footer>
</blockquote>`;
