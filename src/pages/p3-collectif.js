// Salle 3 — La force du collectif : illustration d'ouverture et quatre cartes illustrées.
import css from './p3-collectif.css?inline';
import reseau from './img/reseau.svg';
import secours from './img/secours.svg';
import savoirs from './img/savoirs.svg';
import recherche from './img/recherche.svg';
import zero from './img/zero.svg';

export { css };
export const titre = 'La force du collectif';
const img = (src, alt) => `<img src="${src}" width="600" height="360" decoding="async" alt="${alt}">`;

export const html = `
<header class="hero">
  <div>
    <!--num-->
    <h1 tabindex="-1">La force du collectif</h1>
    <p class="chapo">Derrière chaque réussite, il y a un réseau : des chercheurs, des bénévoles, des peuples et des générations qui se transmettent ce qu'ils savent.</p>
  </div>
  <figure class="hero-img"><img src="${reseau}" width="1200" height="600" decoding="async"
    alt="Illustration : une ronde de personnes se tenant la main sur l'horizon de la Terre, sous un ciel où des points lumineux sont reliés en réseau."></figure>
</header>

<ul class="grille collectif">
  <li class="carte">${img(secours, 'Deux mains qui recueillent un cœur')}<div class="carte-corps"><span class="date">Solidarité · 1863</span><h3>La Croix-Rouge</h3>
    <p>Fondé à Genève, notamment à l'initiative d'Henry Dunant, le Comité international de la Croix-Rouge porte secours aux victimes des conflits, quel que soit leur camp.</p></div></li>
  <li class="carte">${img(savoirs, 'Des livres qui volent comme des oiseaux autour du globe')}<div class="carte-corps"><span class="date">Transmission · 2001</span><h3>Wikipédia</h3>
    <p>Une encyclopédie libre, écrite et relue par des bénévoles du monde entier, aujourd'hui disponible dans plus de 300 langues.</p></div></li>
  <li class="carte">${img(recherche, "Trajectoires de particules dans l'anneau d'un accélérateur, et une double hélice")}<div class="carte-corps"><span class="date">Recherche collective · 1954 et 2003</span><h3>Le CERN et le génome humain</h3>
    <p>Signée par douze États européens, la convention du CERN entre en vigueur en 1954. En 2003, vingt centres de séquençage de six pays (Chine, France, Allemagne, Royaume-Uni, Japon, États-Unis) achèvent le Projet génome humain.</p></div></li>
  <li class="carte">${img(zero, 'Le chiffre zéro écrit en devanagari, en arabe oriental puis en chiffres occidentaux, de l’Inde à Pise')}<div class="carte-corps"><span class="date">Sociétés et générations · VII<sup>e</sup>–XIII<sup>e</sup> siècle</span><h3>Le zéro voyage</h3>
    <p>Au VII<sup>e</sup> siècle, l'Indien Brahmagupta énonce des règles de calcul avec le zéro. Les savants de langue arabe, dont al-Khwârizmî au IX<sup>e</sup> siècle, transmettent la numération décimale, que Fibonacci diffuse en Europe en 1202. Notre façon de compter est une œuvre commune.</p></div></li>
</ul>
<p class="source">Sources : CICR, Fondation Wikimédia, CERN, NHGRI (genome.gov).</p>

<h2>Ce que le collectif rend possible</h2>
<p>Aucune personne ne peut, seule, éradiquer une maladie, cartographier un génome ou bâtir une station spatiale. Ces réussites sont nées de la confiance, du partage des résultats et d'institutions capables de durer plus longtemps qu'une vie humaine.</p>`;
