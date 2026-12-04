// Salle 1 — Le Musée : hall d'entrée, illustration principale et plan des salles.
import css from './p1-musee.css?inline';
import hall from './img/hall.svg';

export { css };
export const titre = 'Le Musée';
export const html = `
<header class="hero">
  <div>
    <!--num-->
    <h1 tabindex="-1">Le musée des réussites de l'Humanité</h1>
    <p class="chapo">Bienvenue. Ce musée numérique rassemble quelques-unes des avancées qui ont changé la vie de milliards de personnes : écrire, soigner, comprendre, explorer, coopérer.</p>
    <p>Six salles, un fil conducteur : aucune de ces réussites n'est l'œuvre d'une seule personne. Chacune s'appuie sur des générations de savoirs partagés.</p>
    <p><a class="bouton" href="#/reussites">Commencer la visite</a></p>
  </div>
  <figure class="hero-img"><img src="${hall}" width="1200" height="700" decoding="async"
    alt="Illustration : le hall d'un musée à colonnes. Sous une verrière, une vitrine présente un globe ; dans les niches, une double hélice d'ADN et un atome ; par l'arche centrale, un ciel étoilé et une fusée. Des visiteurs observent."></figure>
</header>

<h2>Une visite qui s'allège</h2>
<div class="allegement">
  <div>
    <p>Ce musée relève le défi <strong>EROOM</strong> : l'inverse de la loi de Moore. Plutôt que d'exiger des machines toujours plus puissantes, nous rendons le logiciel plus efficace.</p>
    <p>La règle : chaque page pèse <strong>au plus les deux tiers de la précédente</strong>. Quand les deux tiers tomberaient sous le <strong>seuil</strong> que nous avons fixé, c'est le seuil qui s'applique.</p>
    <p><strong>Notre engagement : un seuil fixe de <!--seuil-->, le même pour toutes les pages.</strong> Chaque salle, chargée seule et illustrations comprises, pèse moins que ce seuil. Ainsi, quel que soit l'ordre de votre visite, chaque changement de page respecte la règle. La page par laquelle vous entrez sert de point haut de référence : elle ne charge que ce qu'elle affiche, rien n'est ajouté pour la gonfler.</p>
    <p>L'ordre de visite suit cette règle : les salles 2 à 6 sont rangées de la plus lourde à la plus légère, si bien que chaque salle pèse moins que la précédente.</p>
    <p>Le tableau de bord EROOM affiche en permanence le seuil fixe, le poids complet de la page, sa limite (les deux tiers de la précédente, ou le seuil), le total de votre visite et le poids de chaque page visitée.</p>
  </div>
  <svg class="barres" viewBox="0 0 260 140" role="img" aria-labelledby="barres-t">
    <title id="barres-t">Schéma de principe : chaque barre fait au plus les deux tiers de la précédente, jusqu'à la ligne du seuil, sous laquelle les pages restent ensuite.</title>
    <rect x="10" y="10" width="30" height="100"/><rect x="52" y="44" width="30" height="66"/><rect x="94" y="66" width="30" height="44"/>
    <rect x="136" y="78" width="30" height="32"/><rect x="178" y="80" width="30" height="30"/><rect x="220" y="82" width="30" height="28"/>
    <line class="ligne-s" x1="4" y1="78" x2="256" y2="78"/>
    <text x="10" y="132">Schéma de principe</text><text x="214" y="72">seuil</text>
  </svg>
</div>

<h2>Plan du musée</h2>
<ol class="grille plan">
  <li class="carte"><a href="#/reussites"><span class="etiquette">Salle 2</span><h3>Les grandes réussites</h3><p>Onze jalons des sciences, de la médecine, de l'éducation et de l'exploration.</p></a></li>
  <li class="carte"><a href="#/collectif"><span class="etiquette">Salle 3</span><h3>La force du collectif</h3><p>Ce que la coopération rend possible.</p></a></li>
  <li class="carte"><a href="#/pourquoi"><span class="etiquette">Salle 4</span><h3>Pourquoi célébrer ?</h3><p>Le progrès, la transmission, la mémoire collective.</p></a></li>
  <li class="carte"><a href="#/espoir"><span class="etiquette">Salle 5</span><h3>Transmettre l'espoir</h3><p>Ce que nous emportons, et ce que nous transmettrons.</p></a></li>
  <li class="carte"><a href="#/vision"><span class="etiquette">Salle 6</span><h3>Notre vision du musée</h3><p>Le projet de l'équipe 404 et ses principes.</p></a></li>
</ol>`;
