// Ordre important : la mesure démarre avant tout le reste.
import { initMeter } from './meter/meter.js';
import { initIndicator } from './meter/indicator.js';
import { initRouter, routeCourante } from './router.js';
import './styles/base.css';

initMeter(routeCourante());
initIndicator();
initRouter();

// Lien d'évitement : focus sur le contenu sans modifier le hash (qui sert au routage).
document.querySelector('.skip').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('contenu').focus();
});
