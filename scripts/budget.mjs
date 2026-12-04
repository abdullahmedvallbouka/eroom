// Budget statique EROOM : contrôle les ressources RÉELLEMENT générées par le build de production (dist/).
// Ne remplace jamais la mesure réseau (scripts/cdp-parcours.mjs + indicateur) : c'est un garde-fou avant déploiement.
//
// Répartition sans double comptage :
//  - commun  : index.html + entrée JS + ses imports statiques + CSS/assets associés (payés à la 1re visite) ;
//  - page    : module de la page + ses imports statiques + CSS/assets + fichiers de dist/ référencés dans son code,
//              hors commun. Un fichier partagé par plusieurs pages est compté dans chacune (pire cas d'une visite à
//              froid) mais une seule fois dans le total unique.
// Taille estimée d'une réponse = Brotli q11 (fichiers texte) ou taille brute (binaires) + 300 o forfaitaires.
//
// Usage : npm run build && node scripts/budget.mjs [--markdown] [--config=autre.json]
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

const RACINE = join(import.meta.dirname, '..');
const DIST = join(RACINE, 'dist');
const FORFAIT = 300;
const TEXTE = new Set(['.html', '.js', '.css', '.svg', '.json', '.txt', '.xml']);
const optConfig = process.argv.find((a) => a.startsWith('--config='));
const config = JSON.parse(readFileSync(optConfig ? optConfig.slice(9) : join(RACINE, 'eroom.config.json'), 'utf8'));
// Manifeste Vite déplacé hors de dist/ par scripts/postbuild.mjs (non publié).
const manifestPath = join(RACINE, '.eroom', 'manifest.json');
if (!existsSync(manifestPath)) { console.error(".eroom/manifest.json absent : lancer « npm run build » d'abord."); process.exit(2); }
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

// Tous les fichiers servis (hors manifeste et _headers)
const servis = [];
(function parcourir(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) parcourir(p);
    else if (n !== '_headers') servis.push(relative(DIST, p).replaceAll('\\', '/'));
  }
})(DIST);
// Page de remise à zéro : hors session (elle vide le cache puis renvoie vers la salle 1, sans compteur).
const HORS_SESSION = ['reinitialiser/index.html'];
for (const h of HORS_SESSION) { const i = servis.indexOf(h); if (i >= 0) servis.splice(i, 1); }

const tailles = new Map();
function taille(f) {
  if (!tailles.has(f)) {
    const brut = readFileSync(join(DIST, f));
    const corps = TEXTE.has(extname(f)) ? brotliCompressSync(brut, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length : brut.length;
    tailles.set(f, { brut: brut.length, corps, total: corps + FORFAIT });
  }
  return tailles.get(f);
}

// Fichiers d'une entrée du manifeste (imports statiques récursifs, pas les import() dynamiques)
function fichiersDe(cle, acc = new Set()) {
  const m = manifest[cle];
  if (!m || acc.has(m.file)) return acc;
  acc.add(m.file);
  for (const c of m.css || []) acc.add(c);
  for (const a of m.assets || []) acc.add(a);
  for (const i of m.imports || []) fichiersDe(i, acc);
  return acc;
}
// Fichiers de dist/ cités dans le code (ex. images de public/ référencées en chaîne)
function referencesDans(fichiers) {
  const trouves = new Set();
  for (const f of fichiers) {
    if (!TEXTE.has(extname(f))) continue;
    const code = readFileSync(join(DIST, f), 'utf8');
    for (const s of servis) if (s !== f && s !== 'index.html' && code.includes(s.split('/').pop())) trouves.add(s);
  }
  return trouves;
}

const entree = Object.keys(manifest).find((k) => manifest[k].isEntry);
const commun = new Set(['index.html', ...fichiersDe(entree)]);
// Fichiers cités par la coquille (HTML, CSS commun), hors modules de page chargés dynamiquement
const modulesPages = new Set(Object.keys(manifest).filter((k) => manifest[k].isDynamicEntry).flatMap((k) => [...fichiersDe(k)]));
for (const r of referencesDans([...commun].filter((f) => !f.endsWith('.js')))) if (!modulesPages.has(r)) commun.add(r);
const somme = (set) => [...set].reduce((s, f) => s + taille(f).total, 0);

const pages = config.budgets.pages.map((p) => {
  if (!manifest[p.src]) return { ...p, absente: true };
  const propres = fichiersDe(p.src);
  for (const r of referencesDans(propres)) propres.add(r);
  for (const c of commun) propres.delete(c);
  return { ...p, fichiers: propres, poids: somme(propres) };
});

// Partages entre pages
const occurrences = new Map();
for (const p of pages) for (const f of p.fichiers || []) occurrences.set(f, (occurrences.get(f) || 0) + 1);

const erreurs = [], avertissements = [];
const S = config.seuil;
const poidsCommun = somme(commun);
if (poidsCommun > config.budgets.commun) erreurs.push(`commun : ${poidsCommun} o > budget ${config.budgets.commun} o`);
for (const p of pages) {
  if (p.budget > S) avertissements.push(`${p.route} : budget ${p.budget} o > seuil ${S} o (une visite à froid pourrait violer la règle)`);
  if (p.absente) continue;
  if (p.poids > p.budget) erreurs.push(`${p.route} : ${p.poids} o > budget ${p.budget} o`);
  if (p.poids > S) erreurs.push(`${p.route} : ${p.poids} o > seuil ${S} o — visite à froid non conforme si la précédente pèse 0 o`);
}
const budgetees = new Set(config.budgets.pages.map((p) => p.src));
for (const [k, m] of Object.entries(manifest)) if (m.isDynamicEntry && !budgetees.has(k)) erreurs.push(`module dynamique sans budget : ${k}`);
const attribues = new Set([...commun, ...pages.flatMap((p) => [...(p.fichiers || [])])]);
for (const f of servis) if (!attribues.has(f)) avertissements.push(`fichier servi mais rattaché à aucune page : ${f}`);
const totalUnique = somme(attribues);

// ---- Sortie ----
const ko = (o) => (o / 1000).toFixed(1).replace('.', ',') + ' ko';
console.log(`Budget statique EROOM — seuil S = ${S} o (${config.seuilStatut})`);
console.log('Estimation = Brotli q11 + 300 o par fichier. Ne remplace pas la mesure réseau.\n');
console.log(`COMMUN  ${ko(poidsCommun)} / budget ${ko(config.budgets.commun)}`);
for (const f of commun) console.log(`   ${f.padEnd(36)} ${String(taille(f).brut).padStart(7)} o brut  → ${String(taille(f).total).padStart(6)} o`);
console.log('');
for (const p of pages) {
  if (p.absente) { console.log(`${p.route.padEnd(11)} ${p.titre} — module ${p.src} absent du build (page prévue, budget ${ko(p.budget)})`); continue; }
  const ok = p.poids <= p.budget && p.poids <= S;
  console.log(`${p.route.padEnd(11)} ${p.titre} — ${ko(p.poids)} / budget ${ko(p.budget)} ${ok ? '✔' : '✖'} · atterrissage direct (commun + page) ${ko(poidsCommun + p.poids)}`);
  for (const f of p.fichiers) {
    const n = occurrences.get(f);
    console.log(`   ${f.padEnd(36)} ${String(taille(f).brut).padStart(7)} o brut  → ${String(taille(f).total).padStart(6)} o${n > 1 ? `  (partagé par ${n} pages)` : ''}`);
  }
}
console.log(`\nTotal unique (chaque fichier compté une fois) : ${ko(totalUnique)}`);
for (const h of HORS_SESSION) if (existsSync(join(DIST, h))) console.log(`Hors session : ${h} — remise à zéro, ${taille(h).total} o, servie avant le début de la nouvelle session`);
if (process.argv.includes('--markdown')) {
  console.log('\n| Page | Budget | Statique (Brotli + 300 o) |');
  console.log('|---|---|---|');
  console.log(`| Commun | ${config.budgets.commun} | ${poidsCommun} |`);
  for (const p of pages) console.log(`| ${p.titre} | ${p.budget} | ${p.absente ? '—' : p.poids} |`);
}
for (const a of avertissements) console.log('⚠ ' + a);
for (const e of erreurs) console.log('✖ ' + e);
console.log(erreurs.length ? `\nÉCHEC : ${erreurs.length} dépassement(s).` : '\nBudgets respectés.');
process.exit(erreurs.length ? 1 : 0);
