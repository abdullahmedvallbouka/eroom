// Indicateur permanent + journal inspectable. N'affiche que ce que le moteur a mesuré.
import { observer, exporter, reinitialiser, ST } from './meter.js';
import { totalSession, totalTransfert } from './regles.js';

const nf = new Intl.NumberFormat('fr-FR');
const ko = (o) => (o / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' ko';
// Deux décimales pour la limite : 12 017 o doit se distinguer du seuil de 12 000 o.
const ko2 = (o) => (o / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' ko';
const oct = (o) => (o == null ? '—' : nf.format(o) + ' o');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const VERDICT = {
  reference: ['Référence', 'ref'],
  conforme: ['Conforme', 'ok'],
  'non-conforme': ['Non conforme', 'ko'],
  'non-concluant': ['Non concluant', 'nc'],
  rechargement: ['Rechargement — hors comparaison des transitions', 'rel'],
};
const STATUT = {
  [ST.RESEAU]: 'réseau',
  [ST.CACHE]: 'cache confirmé',
  [ST.INDETERMINE]: 'indéterminé (0 o non confirmé)',
  [ST.INDISPONIBLE]: 'mesure indisponible',
};

const pc = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const reduc = (v) => (v.reduction == null ? '' : v.reduction >= 0 ? `−${pc.format(v.reduction)} %` : `+${pc.format(-v.reduction)} %`);

/** Poids complet de la page (réseau + cache). */
function poidsTexte(v) {
  return ko(v.poids) + (v.inconnues ? ` + ${v.inconnues} non mesurée${v.inconnues > 1 ? 's' : ''}` : '');
}
/** Octets réellement transférés pendant la visite. */
const transfertTexte = (v) => ko(v.transfert) + (v.estimation ? ` (+${ko(v.estimation)} non confirmés)` : '');
const viaCache = (v) => !v.enCours && v.transfert < v.poids;
const pageTitre = (v) => `Poids complet de la page : ${oct(v.poids)} (toutes ses ressources, qu'elles viennent du réseau ou du cache). `
  + `Réellement transférés pendant cette visite : ${oct(v.transfert)}${viaCache(v) ? ', le reste était déjà dans le cache du navigateur' : ''}.`;
const libVerdict = (v) => v.verdict === 'rechargement' && v.type !== 'rechargement'
  ? ['Nouveau chargement — hors comparaison des transitions', 'rel'] : VERDICT[v.verdict];

const NOMS = { '/': 'Salle 1 · Le Musée', '/reussites': 'Salle 2 · Les réussites', '/collectif': 'Salle 3 · Le collectif',
  '/pourquoi': 'Salle 4 · Pourquoi célébrer ?', '/espoir': "Salle 5 · L'espoir", '/vision': 'Salle 6 · Notre vision' };
const TYPES = { chargement: 'entrée directe', rechargement: 'rechargement', navigation: 'navigation', retour: 'retour', avance: 'avance',
  'nouveau-document': 'nouveau chargement', 'historique-document': 'retour (document)', bfcache: 'retour (cache de page)' };
const nomSalle = (r) => NOMS[r] || r;

/**
 * Limite d'une visite : [valeur, ce qu'elle est (toujours affiché), calcul détaillé (grands écrans)].
 * Dès la deuxième page, la limite est le seuil fixe (regles.js) ; les deux tiers de la précédente sont donnés pour information.
 */
function limiteTexte(v, prec) {
  if (v.verdict === 'reference') return ['Aucune', 'première page : référence', ''];
  if (v.verdict === 'rechargement') return ['Hors comparaison', v.type === 'rechargement' ? 'rechargement de la même page' : 'nouveau chargement du site', ''];
  if (v.limite == null || v.deuxTiers == null || !prec) return ['–', '', ''];
  const calcul = `⅔ × ${ko2(prec.poids)} = ${ko2(v.deuxTiers)}`;
  return ['≤ ' + ko2(v.limite), '= le seuil fixe', v.deuxTiers > v.limite
    ? `${calcul} : le seuil fixe, plus strict, s'applique`
    : `${calcul}, sous le seuil fixe : le seuil s'applique`];
}
/** Visite de comparaison : la précédente qui n'est pas un rechargement (même convention que regles.js). */
function precedente(s, i) {
  for (let j = i - 1; j >= 0; j--) if (s.visites[j].verdict !== 'rechargement') return s.visites[j];
  return null;
}

export function initIndicator() {
  const $ = (id) => document.getElementById(id);
  const el = Object.fromEntries(['m-page', 'm-page-d', 'm-limite', 'm-limite-b', 'm-limite-d', 'm-session', 'm-session-d', 'm-verdict', 'm-reduc', 'm-seuil', 'm-visites']
    .map((id) => [id, $(id)]));
  const dlg = $('journal'), body = $('j-body');
  let nbAffiche = -1;

  const majBarre = (s) => {
    const i = s.visites.length - 1, v = s.visites[i], prec = precedente(s, i);
    const total = totalSession(s.visites), transfere = totalTransfert(s.visites);
    const totalEst = s.visites.reduce((a, x) => a + x.estimation, 0);
    el['m-seuil'].textContent = ko(s.seuil);
    el['m-page'].textContent = poidsTexte(v);
    el['m-page'].title = pageTitre(v);
    el['m-page-d'].textContent = v.enCours ? `${nomSalle(v.route)} · mesure en cours…` : viaCache(v) ? `${nomSalle(v.route)} · ${ko(v.transfert)} transféré (cache)` : `${nomSalle(v.route)} · ${TYPES[v.type] || v.type}`;
    el['m-page-d'].title = pageTitre(v);
    const [lim, limB, limD] = limiteTexte(v, prec);
    el['m-limite'].textContent = lim;
    el['m-limite-b'].textContent = limB || ' ';
    el['m-limite-d'].textContent = limD || ' ';
    el['m-session'].textContent = ko(total);
    el['m-session'].title = `${oct(total)} : somme des poids des ${s.visites.length} pages vues. ${oct(transfere)} réellement transférés sur le réseau, le reste venait du cache du navigateur.`;
    el['m-session-d'].textContent = `${s.visites.length} page${s.visites.length > 1 ? 's' : ''} · dont ${ko(transfere)}${totalEst ? ` (+${ko(totalEst)} ?)` : ''} transféré${transfere < total ? 's, le reste en cache' : 's'}`;
    el['m-session-d'].title = el['m-session'].title;
    const [lib, cls] = v.enCours ? ['Mesure en cours', 'cours'] : libVerdict(v);
    el['m-verdict'].textContent = lib;
    el['m-verdict'].className = 'verdict ' + cls;
    // Pas de réduction tant que la mesure n'est pas stable : une valeur partielle donnerait un pourcentage faux.
    el['m-reduc'].textContent = v.enCours || v.reduction == null ? ' ' : `${reduc(v)} par rapport à la page précédente`;

    // Une case par page visitée : poids réel, limite, verdict.
    const items = s.visites.map((x, k) => {
      const [l, c] = x.enCours ? ['en cours', 'cours'] : VERDICT[x.verdict];
      const detail = x.verdict === 'reference' ? 'référence' : x.verdict === 'rechargement' ? `${x.type === 'rechargement' ? 'rechargement' : 'nouveau chargement'} · hors comparaison`
        : x.limite != null ? `limite ${ko2(x.limite)} · ${l}${!x.enCours && x.reduction != null ? ' · ' + reduc(x) : ''}` : l;
      return `<li class="v ${c}${k === i ? ' courante' : ''}"${k === i ? ' aria-current="true"' : ''}><span class="v-n">#${x.n}</span><span class="v-s">${esc(nomSalle(x.route))}</span>`
        + `<b class="v-p" title="${esc(pageTitre(x))}">${poidsTexte(x)}${viaCache(x) ? ` <small>(transféré ${ko(x.transfert)})</small>` : ''}</b><span class="v-l">${esc(detail)}</span></li>`;
    });
    el['m-visites'].innerHTML = items.join('');
    if (nbAffiche !== s.visites.length) { nbAffiche = s.visites.length; const ol = el['m-visites']; ol.scrollTop = ol.scrollHeight; ol.scrollLeft = ol.scrollWidth; }
  };

  const majJournal = (s) => {
    let h = `<p>Session <code>${esc(s.id)}</code> · seuil S = ${oct(s.seuil)} · poids total ${oct(totalSession(s.visites))} · réellement transféré ${oct(totalTransfert(s.visites))}.
      <b>Poids de la page</b> = taille complète de toutes les ressources qu'elle affiche, même servies par le cache :
      <code>transferSize</code> pour une réponse réseau (corps encodé + 300 o forfaitaires, selon la spec), corps encodé + 300 o pour une ressource en cache.
      Après un premier chargement, le socle commun (HTML, JS, CSS de l'interface) n'est plus compté dans les pages suivantes.
      C'est ce poids que la règle compare. <b>Limite</b> = seuil fixe S pour toute page après la première : c'est notre engagement,
      plus strict que la règle de l'énoncé (⅔ de la précédente, ou S si c'est plus grand). <b>Total de la session</b> = somme des poids des pages vues ; les octets réellement transférés sont indiqués à côté.
      Une requête est rattachée à la visite pendant laquelle elle a commencé.</p>
      <table class="visites"><thead><tr><th>#</th><th>Page</th><th>Type</th><th>Poids de la page</th><th>Transféré</th><th>Limite</th><th>Réduction</th><th>Verdict</th><th>Req.</th></tr></thead><tbody>`;
    for (const v of s.visites) {
      const [lib, cls] = libVerdict(v);
      h += `<tr><td>${v.n}</td><td>${esc(v.route)}</td><td>${esc(v.type)}</td><td>${oct(v.poids)}${v.inconnues ? `<br><small>+ ${v.inconnues} non mesurée(s)</small>` : ''}</td>
        <td>${oct(v.transfert)}${v.estimation ? `<br><small>+${oct(v.estimation)} non confirmés</small>` : ''}</td>`;
      h += `
        <td>${v.limite ? `${oct(v.limite)} (seuil)<br><small>⅔ de la précédente : ${oct(v.deuxTiers)}</small>` : '—'}</td><td>${reduc(v) || '—'}</td><td><span class="verdict ${cls}">${lib}${v.enCours ? ' (provisoire)' : ''}</span></td><td>${v.ressources.length}</td></tr>`;
    }
    h += '</tbody></table>';
    for (const v of [...s.visites].reverse()) {
      h += `<details${v === s.visites[s.visites.length - 1] ? ' open' : ''}><summary>Visite ${v.n} — ${esc(v.route)} (${esc(v.type)}) · ${v.ressources.length} requête(s) · document ${esc(v.doc)} · t0 ${v.t0} ms</summary>`;
      if (!v.ressources.length) h += '<p>Aucune requête émise pendant cette visite : les ressources de la salle étaient déjà chargées dans cette page.</p>';
      else {
        h += `<table><thead><tr><th>Ressource</th><th>Type</th><th>Statut</th><th>transferSize</th><th>Corps encodé</th><th>Décodé</th><th>Taille complète</th><th>Transfert compté</th><th>Début→fin (ms)</th></tr></thead><tbody>`;
        for (const r of v.ressources) {
          h += `<tr><td class="url">${esc(r.u)}${r.tardive ? ' <em>(terminée après changement de page)</em>' : ''}</td><td>${esc(r.t)}</td>
            <td>${STATUT[r.c]}${r.reval ? ' · revalidation : corps servi par le cache, statut HTTP non exposé' : r.st ? ` · HTTP ${r.st}` : ''}${r.dt ? ` · deliveryType « ${esc(r.dt)} »` : ''}</td><td>${oct(r.ts)}</td><td>${oct(r.enc)}</td><td>${oct(r.dec)}</td>
            <td>${oct(r.tc)}</td><td>${oct(r.b)}${r.est ? ` <small>(+${oct(r.est)} non confirmés)</small>` : ''}</td><td>${r.debut}→${r.fin}</td></tr>`;
        }
        h += '</tbody></table>';
      }
      h += '</details>';
    }
    body.innerHTML = h;
  };

  let prevu = false;
  observer((s) => {
    if (prevu) return;
    prevu = true;
    // setTimeout plutôt que requestAnimationFrame : rAF peut être suspendu (onglet ou fenêtre masqués).
    setTimeout(() => {
      prevu = false;
      majBarre(s);
      if (dlg.open) majJournal(s);
    }, 50);
  });

  $('m-open').addEventListener('click', () => { majJournal(window.__EROOM.session); dlg.showModal(); });
  $('j-close').addEventListener('click', () => dlg.close());
  $('m-reset').addEventListener('click', () => reinitialiser());
  const deplier = $('m-deplier');
  deplier.addEventListener('click', () => deplier.setAttribute('aria-expanded', String(deplier.getAttribute('aria-expanded') !== 'true')));
  $('j-export').addEventListener('click', () => {
    // Blob local : aucun octet réseau.
    const url = URL.createObjectURL(new Blob([JSON.stringify(exporter(), null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `eroom-journal-${Date.now()}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}
