// Salle 6 — Notre vision du musée. Le lien vers l'application principale vient de eroom.config.json :
// tant que l'URL n'est pas communiquée, aucun lien n'est affiché (pas de lien mort, rien d'inventé).
import { projetPrincipal as P } from '../../eroom.config.json';
import plan from './img/plan.svg';

export const titre = 'Notre vision du musée';

const encart = P.url
  ? `<p><strong>${P.nom || "L'application principale de l'équipe 404"}</strong>${P.description ? ` — ${P.description}` : ''}</p>
     <p><a class="bouton" href="${P.url}" rel="noopener">Découvrir l'application</a></p>`
  : `<p>L'application principale de l'équipe 404, consacrée au même sujet, sera présentée ici dès sa publication.</p>`;

export const html = `
<header class="hero">
  <div>
    <!--num-->
    <h1 tabindex="-1">Notre vision du musée</h1>
    <p class="chapo">Pour La Nuit de l'Info 2026, l'équipe 404 répond au sujet national « Le musée des réussites de l'Humanité ». Ce mini-site en est une présentation complémentaire, et notre réponse au défi EROOM.</p>
  </div>
  <figure class="hero-img"><img src="${plan}" width="1200" height="520" decoding="async"
    alt="Illustration : plan de principe du musée sur fond de papier bleu. Six salles en enfilade rétrécissent chacune aux deux tiers de la précédente jusqu'à une ligne pointillée marquée S, le seuil."></figure>
</header>

<h2>Nos principes</h2>
<ul class="grille principes">
  <li class="carte"><div class="carte-corps"><h3>Raconter avec des faits</h3><p>Des dates vérifiées, des sources citées, des réussites présentées avec leurs limites.</p></div></li>
  <li class="carte"><div class="carte-corps"><h3>Ouvert à tous</h3><p>Navigation au clavier, structure lisible par les lecteurs d'écran, contrastes suffisants, mouvements réduits sur demande.</p></div></li>
  <li class="carte"><div class="carte-corps"><h3>Sobre par conception</h3><p>Aucun framework ni police téléchargée, des illustrations originales en SVG, chaque salle et ses images chargées seulement quand vous y entrez.</p></div></li>
  <li class="carte"><div class="carte-corps"><h3>Transparent</h3><p>Les poids affichés sont mesurés par votre navigateur. Le détail de chaque requête est consultable dans le journal EROOM.</p></div></li>
</ul>

<h2>Le projet principal</h2>
<div class="encart">${encart}</div>`;
