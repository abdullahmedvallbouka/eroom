// Salle 5 — Transmettre l'espoir. Le bilan de visite lit les mesures réelles du moteur EROOM.
import { projetPrincipal as P } from '../../eroom.config.json';
import aube from './img/aube.svg';

export const titre = "Transmettre l'espoir";

const invitation = P.url
  ? `<a href="${P.url}" rel="noopener">Découvrez ${P.nom || "l'application principale de l'équipe 404"}</a>, qui prolonge ce musée.`
  : "L'application principale de l'équipe 404 prolongera bientôt ce musée.";

export const html = `
<header class="hero">
  <div>
    <!--num-->
    <h1 tabindex="-1">Transmettre l'espoir</h1>
    <p class="chapo">Les réussites de ce musée ont un point commun : elles semblaient impossibles avant d'être accomplies.</p>
  </div>
  <figure class="hero-img"><img src="${aube}" width="1200" height="600" decoding="async"
    alt="Illustration : un lever de soleil sur des collines ; au premier plan, un jeune arbre pousse d'un livre ouvert et des oiseaux s'envolent."></figure>
</header>
<p>Nous avons appris à écrire, à soigner, à comprendre le vivant, à quitter la Terre et à coopérer à l'échelle du monde. Les défis d'aujourd'hui, climat, santé, accès au savoir, appellent les mêmes ingrédients : la connaissance partagée et l'effort collectif.</p>
<p>${invitation}</p>

<h2>Votre visite, en chiffres réels</h2>
<div class="encart" id="bilan" aria-live="polite">Mesure en cours…</div>
<p>En octobre 2024, une page web médiane pesait 2,3 Mo sur mobile et 2,7 Mo sur ordinateur (HTTP Archive, Web Almanac 2024). La sobriété numérique n'est pas un renoncement : c'est faire mieux avec moins, pour que le Web reste accessible à tous et sur tous les appareils.</p>`;

export function init(main) {
  const el = main.querySelector('#bilan');
  const ko = (o) => (o / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' ko';
  const maj = () => {
    const s = window.__EROOM?.session;
    if (!s) return;
    const vs = s.visites, v = vs[vs.length - 1];
    const total = vs.reduce((a, x) => a + (x.poids ?? 0), 0), transfere = vs.reduce((a, x) => a + (x.transfert ?? 0), 0);
    const nc = vs.filter((x) => x.verdict === 'non-conforme').length;
    el.innerHTML = `<p><strong>${vs.length} visite${vs.length > 1 ? 's' : ''}</strong>, <strong>${ko(total)}</strong> au total (dont ${ko(transfere)} réellement transférés, le reste depuis le cache) ; cette salle pèse <strong>${ko(v.poids)}</strong>${v.enCours ? ' (mesure en cours)' : ''}.</p>
      <p>${nc ? `${nc} visite${nc > 1 ? 's' : ''} non conforme${nc > 1 ? 's' : ''} : le détail est dans le journal EROOM.` : 'Aucune visite non conforme dans cette session.'}</p>`;
  };
  maj();
  addEventListener('eroom:maj', maj);
  return () => removeEventListener('eroom:maj', maj);
}
