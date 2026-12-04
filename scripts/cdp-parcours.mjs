// Vérification indépendante EROOM : rejoue des parcours dans Edge/Chrome (profil vierge à chaque série),
// relève les octets vus par DevTools (Network.loadingFinished.encodedDataLength = colonne « Transféré »)
// et les compare au journal de l'application (window.__EROOM).
//
// Usage : node scripts/cdp-parcours.mjs [baseUrl] [--scenario=<nom>|tous]
//   tous        : tous les scénarios sauf « tardif »
//   validation  : 1 → 2 → 3 → retour 2 → 3 → F5 → Ctrl+F5
//   rechargements: transitions après F5 et Ctrl+F5 (rechargement hors comparaison)
//   lineaire    : 1 → 2 → 3 → 4 → 5 → 6 (ordre du musée : poids strictement décroissant exigé)
//   libres      : P4 (entrée) → P1  ;  P1 → P3 → P1 → P2
//   entrees     : entrée directe à froid sur chacune des 6 salles, puis une transition
//   tardif      : requête terminée après changement de page (serveur lancé avec --delai=800)
//   reinitialisation : P1 → P2 → P3 → « Recommencer à zéro » → P2 (cache vidé, session neuve)
//   indisponible: requête vers une autre origine sans Timing-Allow-Origin (local uniquement)
// Variable optionnelle : NAVIGATEUR=chemin\vers\msedge.exe|chrome.exe
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ARGS = process.argv.slice(2);
const NOM = (ARGS.find((a) => a.startsWith('--scenario=')) || '').slice(11) || (ARGS.includes('--tardif') ? 'tardif' : 'validation');
const BASE = ARGS.find((a) => !a.startsWith('--')) || 'http://localhost:4173/';
const CONFIG = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'eroom.config.json'), 'utf8'));
const ROUTES = CONFIG.budgets.pages.map((p) => p.route);
const MODULES = Object.fromEntries(CONFIG.budgets.pages.map((p) => [p.route, p.src.match(/(p\d-[a-z]+)\.js$/)[1]]));
const EXE = [process.env.NAVIGATEUR,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find((p) => existsSync(p));
if (!EXE) { console.error('Aucun navigateur Chromium trouvé (définir NAVIGATEUR).'); process.exit(1); }
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Actions de parcours ----
const froid = (route) => [`Entrée directe à froid sur ${route}`, async (c) => { c.chargee = false; await c.cdp('Page.navigate', { url: BASE + '#' + route }); await c.attendreChargement(); }];
const clic = (lib) => [lib || 'Clic « salle suivante »', (c) => c.evaluer("document.querySelector('.suite-salles a.suite').click()")];
const aller = (route) => [`Navigation vers ${route}`, (c) => c.evaluer(`location.hash = '#${route}'`)];
const retour = ['Retour arrière', (c) => c.evaluer('history.back()')];
const f5 = ['Rechargement normal (F5)', async (c) => { c.chargee = false; await c.cdp('Page.reload', { ignoreCache: false }); await c.attendreChargement(); }];
const ctrlF5 = ['Rechargement forcé (Ctrl+F5)', async (c) => { c.chargee = false; await c.cdp('Page.reload', { ignoreCache: true }); await c.attendreChargement(); }];
const reinit = ['« Recommencer à zéro »', async (c) => { c.chargee = false; c.reinit = true; await c.evaluer("document.getElementById('m-reset').click()"); await pause(300); await c.attendreChargement(); }];
const autreOrigine = BASE.replace('//localhost', '//127.0.0.1');

const SCENARIOS = {
  validation: [[froid('/'), clic('Accueil → P2'), clic('P2 → P3'), retour, clic('P2 → P3 (2e visite)'), f5, ctrlF5]],
  rechargements: [[froid('/'), clic('P1 → P2'), f5, clic('P2 → P3 après F5'), ctrlF5, clic('P3 → P4 après Ctrl+F5')]],
  lineaire: [[froid('/'), clic('P1 → P2'), clic('P2 → P3'), clic('P3 → P4'), clic('P4 → P5'), clic('P5 → P6')]],
  libres: [[froid('/collectif'), aller('/')], [froid('/'), aller('/reussites'), aller('/'), aller('/pourquoi')]],
  entrees: ROUTES.map((r) => [froid(r), aller(r === '/' ? '/pourquoi' : '/')]),
  reinitialisation: [[froid('/'), clic('P1 → P2'), clic('P2 → P3'), reinit, clic('P1 → P2 après remise à zéro')]],
  tardif: [[froid('/'), ['P2 puis P3 après 100 ms (module P2 encore en vol)', (c) => c.evaluer("location.hash = '#/pourquoi'; new Promise((r) => setTimeout(() => { location.hash = '#/reussites'; r(); }, 100))")]]],
  indisponible: [[froid('/'), ['P2 + requête vers une autre origine (opaque)', (c) => c.evaluer(`location.hash = '#/pourquoi'; new Promise((r) => setTimeout(() => fetch('${autreOrigine}index.html', { mode: 'no-cors', cache: 'no-store' }).finally(r), 600))`)]]],
};

// ---- Exécution d'une série dans un navigateur neuf ----
async function serie(etapes, port) {
  const profil = mkdtempSync(join(tmpdir(), 'eroom-cdp-'));
  const nav = spawn(EXE, [`--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, '--headless=new',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
  let url;
  for (let i = 0; i < 60 && !url; i++) {
    try { url = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch { /* pas prêt */ }
    if (!url) await pause(200);
  }
  if (!url) throw new Error('Navigateur injoignable');
  const ws = new WebSocket(url);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const attente = new Map();
  const c = { chargee: false, enVol: 0, dernier: Date.now(), etape: null, requetes: new Map() };
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.id && attente.has(d.id)) { attente.get(d.id)(d); attente.delete(d.id); return; }
    const p = d.params; c.dernier = Date.now();
    const r = p?.requestId && c.requetes.get(p.requestId);
    if (d.method === 'Network.requestWillBeSent') { if (!r) c.enVol++; c.requetes.set(p.requestId, { etape: c.etape, url: p.request.url }); }
    else if (d.method === 'Network.responseReceived' && r) Object.assign(r, { status: p.response.status, entetes: p.response.encodedDataLength, disque: !!p.response.fromDiskCache });
    else if (d.method === 'Network.requestServedFromCache' && r) r.memoire = true;
    else if ((d.method === 'Network.loadingFinished' || d.method === 'Network.loadingFailed') && r && !r.fini) {
      r.fini = true; r.transfere = p.encodedDataLength || 0; if (p.errorText) r.echec = p.errorText; c.enVol--;
    } else if (d.method === 'Page.loadEventFired') c.chargee = true;
  });
  c.cdp = (method, params = {}) => new Promise((r) => { const i = ++id; attente.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  c.evaluer = async (expr) => (await c.cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
  c.attendreChargement = async () => { const t = Date.now(); while (!c.chargee && Date.now() - t < 15000) await pause(50); };
  const calme = async () => { const t = Date.now(); while (Date.now() - t < 15000 && !(c.enVol <= 0 && Date.now() - c.dernier > 1500)) await pause(100); };

  await c.cdp('Network.enable'); await c.cdp('Page.enable'); await c.cdp('Runtime.enable');
  const bornes = [];
  const journaux = []; // un journal par session (la remise à zéro en ouvre une nouvelle)
  for (const [nom, action] of etapes) {
    c.etape = nom;
    if (action === reinit[1]) journaux.push(JSON.parse(await c.evaluer('JSON.stringify(window.__EROOM.exporter())')));
    await action(c);
    await calme();
    await pause(600); // entrée Navigation Timing (émise après load) + fin de la fenêtre « mesure en cours »
    bornes.push({ nom, seg: journaux.length, reinit: !!c.reinit, nbVisites: (await c.evaluer('window.__EROOM.session.visites.length')) || 0 });
    c.reinit = false;
  }
  journaux.push(JSON.parse(await c.evaluer('JSON.stringify(window.__EROOM.exporter())')));
  const journal = journaux[journaux.length - 1];
  const ua = await c.evaluer('navigator.userAgent');
  ws.close(); nav.kill(); await pause(500);
  try { rmSync(profil, { recursive: true, force: true }); } catch { /* verrou Windows */ }
  return { bornes, journal, journaux, ua, requetes: [...c.requetes.values()] };
}

// ---- Analyse ----
const chemin = (u) => { try { const x = new URL(u); return x.origin === new URL(BASE).origin ? x.pathname : u; } catch { return u; } };
const ko = (o) => (o == null ? '—' : (o / 1000).toFixed(2).replace('.', ',') + ' ko');

function analyser(nomScenario, iSerie, { bornes, journaux, requetes }) {
  const lignes = [], anomalies = [];
  let debut = 0, cumul = 0, cumulTransfert = 0;
  for (const { nom, nbVisites, reinit: rz, seg } of bornes) {
    const visites = journaux[seg].session.visites;
    if (rz) { debut = 0; cumul = 0; cumulTransfert = 0; } // nouvelle session : le journal repart de la visite 1
    const vs = visites.slice(debut, nbVisites);
    debut = nbVisites;
    const reqs = requetes.filter((r) => r.etape === nom && !r.url.startsWith('data:') && !chemin(r.url).startsWith('/reinitialiser/'));
    const dt = reqs.reduce((s, r) => s + (r.transfere || 0), 0);
    // app_o : octets transférés selon l'application (comparés à DevTools) ; page_o : poids complet de la page (règle).
    const app = vs.reduce((s, v) => s + (v.transfert ?? 0), 0);
    cumulTransfert += app;
    cumul += vs.reduce((s, v) => s + (v.poids ?? 0), 0); // total de session = somme des poids des pages
    const v = vs[vs.length - 1];
    lignes.push({ etape: nom, visites: vs.map((x) => `#${x.n} ${x.type} ${x.route}`).join(' + ') || '(aucune)',
      devtools_o: dt, app_o: app, ecart_o: app - dt, cumul_o: cumul, transfert_cumul_o: cumulTransfert, page_o: v?.poids ?? null, limite_o: v?.limite ?? null,
      reduction: v?.reduction == null ? '' : `${v.reduction > 0 ? '−' : '+'}${Math.abs(v.reduction)} %`, verdict: vs.map((x) => x.verdict).join(' + ') });
    if (!vs.length) { anomalies.push(`${nom} : aucune visite enregistrée`); continue; }
    const res = vs.flatMap((x) => x.ressources.map((r) => ({ ...r, route: x.route })));
    const vuesApp = new Set(res.map((r) => r.u)), vuesDt = new Set(reqs.map((r) => chemin(r.url)));
    for (const r of reqs) if (!vuesApp.has(chemin(r.url))) anomalies.push(`${nom} : ${chemin(r.url)} vue par DevTools, absente du journal`);
    for (const r of res) if (!vuesDt.has(r.u)) anomalies.push(`${nom} : ${r.u} dans le journal, absente de DevTools`);
    for (const r of reqs) {
      const a = res.find((x) => x.u === chemin(r.url)); if (!a) continue;
      if (a.c === 'reseau' && a.ts !== a.enc + 300 && a.ts !== 300) anomalies.push(`${nom} : ${a.u} transferSize ${a.ts} ≠ corps + 300 et ≠ 300 (304)`);
      if (a.c === 'cache' && r.transfere !== 0) anomalies.push(`${nom} : ${a.u} cache selon l'app mais ${r.transfere} o selon DevTools`);
      if (a.c === 'reseau' && !r.transfere) anomalies.push(`${nom} : ${a.u} réseau selon l'app mais 0 o selon DevTools`);
    }
    for (const r of res) {
      const m = r.u.match(/\/assets\/(p\d-[a-z]+)-/);
      if (m && m[1] !== MODULES[r.route]) anomalies.push(`${nom} : module ${m[1]} demandé pendant la visite de ${r.route} (préchargement ?)`);
    }
    // Information (pas une erreur) : Clear-Site-Data vide le cache HTTP, mais Chromium peut garder JS et CSS
    // dans le cache mémoire de l'onglet. Ces fichiers sont alors comptés à 0 o, comme le navigateur le rapporte.
    if (rz) { const c = vs.flatMap((x) => x.ressources).filter((r) => r.c !== 'reseau' || r.reval).map((r) => r.u);
      if (c.length) anomalies.push(`${nom} : (information) servis par le cache mémoire de l'onglet après la remise à zéro : ${c.join(', ')}`); }
    if (rz && (vs.length !== 1 || vs[0].type !== 'chargement')) anomalies.push(`${nom} : la remise à zéro devait produire une seule visite « chargement » (obtenu : ${vs.map((x) => x.type).join(', ') || 'aucune'})`);
    for (const x of vs) {
      if (x.inconnues) anomalies.push(`${nom} : visite #${x.n} — ${x.inconnues} ressource(s) non mesurée(s) → verdict ${x.verdict}`);
      if (x.verdict === 'non-conforme') anomalies.push(`${nom} : visite #${x.n} NON CONFORME (${x.poids} o > limite ${x.limite} o)`);
      for (const r of x.ressources) if (r.tardive) anomalies.push(`${nom} : ${r.u} terminée après changement de page, rattachée à la visite #${x.n} (attendu en scénario tardif)`);
    }
  }
  console.log(`\n### ${nomScenario}${SCENARIOS[nomScenario].length > 1 ? ` — série ${iSerie + 1}` : ''}`);
  console.table(lignes.map((l) => ({ ...l, devtools_o: ko(l.devtools_o), app_o: ko(l.app_o), cumul_o: ko(l.cumul_o), transfert_cumul_o: ko(l.transfert_cumul_o), page_o: ko(l.page_o), limite_o: ko(l.limite_o) })));
  console.log(anomalies.length ? 'Observations :\n - ' + anomalies.join('\n - ') : 'Contrôles (cohérence DevTools, préchargement, inconnues, conformité) : aucune anomalie.');
  // Parcours linéaire (ordre du musée) : chaque page doit peser moins que la précédente.
  if (nomScenario === 'lineaire') for (let k = 1; k < lignes.length; k++)
    if (!(lignes[k].page_o < lignes[k - 1].page_o)) anomalies.push(`ordre de visite : ${lignes[k].etape} (${lignes[k].page_o} o) ne pèse pas moins que la page précédente (${lignes[k - 1].page_o} o)`);
  return { lignes, anomalies };
}

// « tous » exclut « tardif », qui exige un serveur ralenti (node scripts/serve.mjs 4174 --delai=800).
const noms = NOM === 'tous' ? ['validation', 'rechargements', 'lineaire', 'libres', 'entrees', 'reinitialisation', 'indisponible'] : [NOM];
for (const n of noms) if (!SCENARIOS[n]) { console.error('Scénario inconnu : ' + n); process.exit(1); }
// « indisponible » exige une seconde origine locale (localhost ↔ 127.0.0.1) : jamais de requête vers un tiers.
const local = new URL(BASE).hostname === 'localhost';
if (!local && noms.includes('indisponible')) { console.log('Scénario « indisponible » ignoré : uniquement en local.'); noms.splice(noms.indexOf('indisponible'), 1); }
if (!existsSync('reports')) mkdirSync('reports');
const rapport = { base: BASE, date: new Date().toISOString(), seuil: CONFIG.seuil, scenarios: {} };
let port = 9333;
for (const n of noms) {
  rapport.scenarios[n] = [];
  for (const [i, etapes] of SCENARIOS[n].entries()) {
    const r = await serie(etapes, port++);
    rapport.navigateur = r.ua;
    rapport.scenarios[n].push({ ...analyser(n, i, r), devtools: r.requetes, journal: r.journal });
  }
}
console.log(`\nNavigateur : ${rapport.navigateur} · Seuil S = ${CONFIG.seuil} o · Base ${BASE}`);
const fichier = `reports/parcours-${NOM}-${rapport.date.replace(/[:.]/g, '-')}.json`;
writeFileSync(fichier, JSON.stringify(rapport, null, 2));
console.log(`Rapport complet : ${fichier}`);
