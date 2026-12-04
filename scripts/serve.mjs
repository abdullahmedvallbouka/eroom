// Serveur statique de production locale, sans dépendance.
// Reproduit ce qui influence les mesures EROOM chez Cloudflare Pages : compression Brotli/gzip,
// ETag + 304, et en-têtes Cache-Control lus dans dist/_headers.
// Usage : node scripts/serve.mjs [port] [--delai=ms]   (défaut 4173)
// --delai : retarde les modules de page (/assets/p*) pour tester l'attribution des requêtes tardives.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';
import { join, extname, normalize } from 'node:path';

const RACINE = join(import.meta.dirname, '..', 'dist');
const PORT = Number(process.argv[2]) || 4173;
const DELAI = Number((process.argv.find((a) => a.startsWith('--delai=')) || '').slice(8)) || 0;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.avif': 'image/avif',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
const COMPRESSIBLES = new Set(['.html', '.js', '.css', '.svg', '.json', '.txt']);

// Lecture minimale du format _headers (motifs exacts ou se terminant par *)
async function lireHeaders() {
  const regles = [];
  try {
    let cur = null;
    for (const ligne of (await readFile(join(RACINE, '_headers'), 'utf8')).split(/\r?\n/)) {
      if (!ligne.trim() || ligne.trim().startsWith('#')) continue;
      if (!/^\s/.test(ligne)) { cur = { motif: ligne.trim(), h: {} }; regles.push(cur); }
      else if (cur) { const i = ligne.indexOf(':'); cur.h[ligne.slice(0, i).trim()] = ligne.slice(i + 1).trim(); }
    }
  } catch { /* pas de _headers */ }
  return regles;
}
// Relu à chaque requête : un nouveau build (nouveau _headers) est pris en compte sans redémarrer.
const entetesPour = async (p) => Object.assign({}, ...(await lireHeaders())
  .filter((r) => r.motif.endsWith('*') ? p.startsWith(r.motif.slice(0, -1)) : p === r.motif).map((r) => r.h));

const memo = new Map();
async function fichier(p) {
  // Clé incluant la date de modification : un nouveau build est servi sans redémarrer le serveur.
  const cle = p + '|' + (await stat(p)).mtimeMs;
  if (memo.has(cle)) return memo.get(cle);
  const brut = await readFile(p);
  const ext = extname(p);
  const f = {
    brut, ext,
    etag: '"' + createHash('sha1').update(brut).digest('base64url').slice(0, 16) + '"',
    br: COMPRESSIBLES.has(ext) ? brotliCompressSync(brut, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }) : null,
    gz: COMPRESSIBLES.has(ext) ? gzipSync(brut, { level: 9 }) : null,
  };
  memo.set(cle, f);
  return f;
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let chemin = decodeURIComponent(url.pathname);
  if (chemin.endsWith('/')) chemin += 'index.html';
  const abs = normalize(join(RACINE, chemin));
  if (!abs.startsWith(RACINE) || chemin === '/_headers') { res.writeHead(404).end(); return; }
  try {
    if (!(await stat(abs)).isFile()) throw 0;
  } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('404'); return; }

  if (DELAI && /^\/assets\/p\d/.test(url.pathname)) await new Promise((r) => setTimeout(r, DELAI));
  const f = await fichier(abs);
  const h = {
    'Content-Type': TYPES[f.ext] || 'application/octet-stream',
    ETag: f.etag,
    Vary: 'Accept-Encoding',
    ...(await entetesPour(url.pathname)),
  };
  const noStore = /no-store/.test(h['Cache-Control'] || '');
  if (noStore) delete h.ETag;
  if (!noStore && req.headers['if-none-match'] === f.etag) {
    res.writeHead(304, h).end();
    log(req, 304, 0);
    return;
  }
  const ae = req.headers['accept-encoding'] || '';
  let corps = f.brut;
  if (f.br && /\bbr\b/.test(ae)) { corps = f.br; h['Content-Encoding'] = 'br'; }
  else if (f.gz && /\bgzip\b/.test(ae)) { corps = f.gz; h['Content-Encoding'] = 'gzip'; }
  h['Content-Length'] = corps.length;
  res.writeHead(200, h).end(req.method === 'HEAD' ? undefined : corps);
  log(req, 200, corps.length, h['Content-Encoding']);
}).listen(PORT, () => console.log(`EROOM prod locale : http://localhost:${PORT}/  (racine ${RACINE})${DELAI ? ` — délai modules de page ${DELAI} ms` : ''}`));

function log(req, st, n, enc) {
  console.log(`${new Date().toISOString().slice(11, 23)} ${st} ${req.url} ${n} o${enc ? ' ' + enc : ''}`);
}
