// Génère les illustrations originales des six salles (SVG, aucune image externe ni téléchargement).
// Usage : node scripts/illustrations.mjs   → src/pages/img/*.svg (fichiers versionnés, servis comme ressources mesurées)
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join(import.meta.dirname, '..', 'src', 'pages', 'img');
mkdirSync(OUT, { recursive: true });

const C = {
  nuit: '#13213a', nuit2: '#1d3557', nuit3: '#0c1626', sarc: '#2a7f86', sarcC: '#7cc6c0', or: '#e9b44c', orF: '#c98b1c',
  corail: '#e76f51', rose: '#f4a39a', creme: '#f8f1e3', pierre: '#e7dcc8', pierreO: '#cdbd9f', pierreF: '#a8946f',
  encre: '#1b1f2a', blanc: '#fffdf8', vert: '#5a9e6f', vertF: '#3d7a52', ciel: '#bfe3e0', bleu: '#3d6fb6',
};
const SERIF = 'Georgia, \'Times New Roman\', serif';
const SANS = 'system-ui, \'Segoe UI\', Arial, sans-serif';

// ---------- outils ----------
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const r = (n) => Math.round(n * 10) / 10;
const svg = (w, h, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>\n`;
const stops = (s) => s.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('');
const lin = (id, s, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`;
const rad = (id, s, cx = 0.5, cy = 0.5, rr = 0.5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${rr}">${stops(s)}</radialGradient>`;

function etoiles(n, x, y, w, h, seed, couleur = '#fff') {
  const R = rng(seed);
  let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${r(x + R() * w)}" cy="${r(y + R() * h)}" r="${r(0.6 + R() * 1.7)}" opacity="${r(0.35 + R() * 0.65)}"/>`;
  return `<g fill="${couleur}">${s}</g>`;
}

// Silhouette debout, pieds en (x, y), hauteur 100·s
function personne(x, y, s, c) {
  const h = 100 * s;
  return `<g fill="${c}"><circle cx="${r(x)}" cy="${r(y - h + 11 * s)}" r="${r(11 * s)}"/>`
    + `<path d="M${r(x - 16 * s)} ${r(y)}V${r(y - h + 50 * s)}q0 ${r(-22 * s)} ${r(16 * s)} ${r(-22 * s)}t${r(16 * s)} ${r(22 * s)}V${r(y)}z"/></g>`;
}
const ombre = (x, y, rx) => `<ellipse cx="${r(x)}" cy="${r(y)}" rx="${r(rx)}" ry="${r(rx * 0.22)}" fill="#000" opacity=".12"/>`;

function blob(cx, cy, rr, seed, k = 8, ecrase = 0.8) {
  const R = rng(seed);
  const pts = [];
  for (let i = 0; i < k; i++) { const a = (i / k) * 2 * Math.PI, d = rr * (0.6 + R() * 0.5); pts.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * ecrase]); }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m = mid(pts[k - 1], pts[0]);
  let d = `M${r(m[0])} ${r(m[1])}`;
  for (let i = 0; i < k; i++) { const p = pts[i], n = mid(p, pts[(i + 1) % k]); d += `Q${r(p[0])} ${r(p[1])} ${r(n[0])} ${r(n[1])}`; }
  return d + 'Z';
}

function helice(x, y, w, a, tours, c1, c2, cr, ep = 5) {
  const N = 72;
  let p1 = '', p2 = '', bar = '';
  for (let i = 0; i <= N; i++) {
    const t = i / N, X = r(x + t * w), ph = t * tours * 2 * Math.PI;
    const y1 = r(y + Math.sin(ph) * a), y2 = r(y - Math.sin(ph) * a);
    p1 += (i ? 'L' : 'M') + X + ' ' + y1; p2 += (i ? 'L' : 'M') + X + ' ' + y2;
    if (i % 4 === 2) bar += `M${X} ${y1}V${y2}`;
  }
  return `<path d="${bar}" stroke="${cr}" stroke-width="${r(ep * 0.6)}" stroke-linecap="round"/>`
    + `<path d="${p1}" stroke="${c1}" stroke-width="${ep}" fill="none" stroke-linecap="round"/><path d="${p2}" stroke="${c2}" stroke-width="${ep}" fill="none" stroke-linecap="round"/>`;
}

let nGlobe = 0;
function globe(cx, cy, rr, ocean, terre, trait, seed = 3) {
  const id = 'gc' + nGlobe++;
  let m = '';
  for (const k of [0.35, 0.7]) m += `<ellipse cx="${cx}" cy="${cy}" rx="${r(rr * k)}" ry="${rr}"/>`;
  for (const k of [-0.5, 0, 0.5]) m += `<path d="M${r(cx - rr)} ${r(cy + rr * k)}H${r(cx + rr)}"/>`;
  const R = rng(seed);
  let t = '';
  for (let i = 0; i < 5; i++) t += `<path d="${blob(cx + (R() - 0.5) * rr * 1.4, cy + (R() - 0.5) * rr * 1.3, rr * (0.22 + R() * 0.2), seed * 7 + i)}"/>`;
  return `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${rr}"/></clipPath>`
    + `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="${ocean}"/><g clip-path="url(#${id})"><g fill="${terre}">${t}</g>`
    + `<g fill="none" stroke="${trait}" stroke-width="${r(rr / 60 + 0.6)}" opacity=".55">${m}</g></g>`;
}

function livre(cx, y, w, page, ligne, couv) {
  const hw = w / 2, h = w * 0.36;
  let l = '';
  for (let i = 1; i <= 5; i++) {
    const yy = y - h + 14 + i * (h - 26) / 6;
    l += `<path d="M${r(cx - hw * 0.85)} ${r(yy)}Q${r(cx - hw * 0.45)} ${r(yy - 8)} ${r(cx - hw * 0.12)} ${r(yy + 2)}M${r(cx + hw * 0.12)} ${r(yy + 2)}Q${r(cx + hw * 0.45)} ${r(yy - 8)} ${r(cx + hw * 0.85)} ${r(yy)}"/>`;
  }
  return `<path d="M${r(cx - hw - 8)} ${r(y + 10)}L${r(cx - hw - 8)} ${r(y - h + 8)}L${r(cx)} ${r(y - h + 22)}L${r(cx + hw + 8)} ${r(y - h + 8)}L${r(cx + hw + 8)} ${r(y + 10)}Q${r(cx)} ${r(y - 2)} ${r(cx - hw - 8)} ${r(y + 10)}Z" fill="${couv}"/>`
    + `<path d="M${r(cx)} ${r(y - h + 16)}Q${r(cx - hw * 0.5)} ${r(y - h - 12)} ${r(cx - hw)} ${r(y - h)}V${r(y)}Q${r(cx - hw * 0.5)} ${r(y - 14)} ${r(cx)} ${r(y)}Z" fill="${page}"/>`
    + `<path d="M${r(cx)} ${r(y - h + 16)}Q${r(cx + hw * 0.5)} ${r(y - h - 12)} ${r(cx + hw)} ${r(y - h)}V${r(y)}Q${r(cx + hw * 0.5)} ${r(y - 14)} ${r(cx)} ${r(y)}Z" fill="${page}" opacity=".92"/>`
    + `<g fill="none" stroke="${ligne}" stroke-width="2.5" stroke-linecap="round" opacity=".6">${l}</g>`
    + `<path d="M${r(cx)} ${r(y - h + 16)}V${r(y)}" stroke="${ligne}" stroke-width="2" opacity=".5"/>`;
}

function fusee(x, y, s, corps, accent, hublot) {
  // nez en (x, y - 100s), base en y
  const p = (dx, dy) => `${r(x + dx * s)} ${r(y + dy * s)}`;
  return `<path d="M${p(0, -100)}C${p(22, -78)} ${p(22, -40)} ${p(16, -10)}H${p(-16)}C${p(-22, -40)} ${p(-22, -78)} ${p(0, -100)}Z" fill="${corps}"/>`
    + `<path d="M${p(-16, -30)}L${p(-32, -2)}L${p(-14, -8)}ZM${p(16, -30)}L${p(32, -2)}L${p(14, -8)}Z" fill="${accent}"/>`
    + `<circle cx="${r(x)}" cy="${r(y - 58 * s)}" r="${r(9 * s)}" fill="${hublot}" stroke="${accent}" stroke-width="${r(3 * s)}"/>`
    + `<path d="M${p(-10, -10)}Q${p(0, 30)} ${p(10, -10)}Z" fill="${C.or}"/><path d="M${p(-5, -10)}Q${p(0, 14)} ${p(5, -10)}Z" fill="${C.blanc}"/>`;
}

function atome(cx, cy, rr, c, noyau) {
  let e = '';
  for (const a of [0, 60, 120]) e += `<ellipse cx="${cx}" cy="${cy}" rx="${rr}" ry="${r(rr * 0.36)}" transform="rotate(${a} ${cx} ${cy})"/>`;
  return `<g fill="none" stroke="${c}" stroke-width="${r(rr / 16 + 1)}">${e}</g><circle cx="${cx}" cy="${cy}" r="${r(rr * 0.16)}" fill="${noyau}"/>`;
}

function cadre(x, y, w, h, fond, contenu) {
  return `<rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" rx="3" fill="${C.orF}"/>`
    + `<rect x="${x - 4}" y="${y - 4}" width="${w + 8}" height="${h + 8}" fill="${C.or}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fond}"/>${contenu}`;
}

function croissant(cx, cy, rr, couleur, id) {
  return `<mask id="${id}"><circle cx="${cx}" cy="${cy}" r="${rr}" fill="#fff"/><circle cx="${r(cx + rr * 0.45)}" cy="${r(cy - rr * 0.25)}" r="${r(rr * 0.85)}" fill="#000"/></mask>`
    + `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="${couleur}" mask="url(#${id})"/>`;
}

function collines(w, base, amp, couleur, seed, n = 5) {
  const R = rng(seed);
  let d = `M0 ${base}`;
  const pas = w / n;
  for (let i = 0; i < n; i++) d += `Q${r(pas * i + pas / 2)} ${r(base - amp * (0.4 + R()))} ${r(pas * (i + 1))} ${r(base + (R() - 0.5) * amp * 0.3)}`;
  return `<path d="${d}V2000H0Z" fill="${couleur}"/>`;
}

const ecrire = (nom, contenu) => { writeFileSync(join(OUT, nom), contenu); console.log(nom.padEnd(18), contenu.length, 'o'); };

// ---------- Salle 1 : le hall ----------
{
  const W = 1200, H = 700;
  const defs = lin('mur', [[0, C.creme], [1, C.pierre]]) + lin('sol', [[0, C.pierreO], [1, C.pierreF]])
    + lin('ciel', [[0, C.nuit3], [0.7, C.nuit2], [1, C.sarc]]) + lin('rayon', [[0, '#fff', 0.55], [1, '#fff', 0]])
    + rad('halo', [[0, C.or, 0.75], [1, C.or, 0]]);
  let b = `<rect width="${W}" height="${H}" fill="url(#mur)"/>`;
  b += `<rect width="${W}" height="96" fill="${C.pierreO}"/><path d="M430 0H770L730 74H470Z" fill="#fff" opacity=".7"/>`;
  b += `<g fill="url(#rayon)"><path d="M470 74H730L900 600H300Z" opacity=".55"/><path d="M520 74H680L760 600H440Z" opacity=".5"/></g>`;
  // entablement et denticules
  b += `<rect y="96" width="${W}" height="30" fill="${C.pierre}"/><g fill="${C.pierreO}">`;
  for (let x = 6; x < W; x += 22) b += `<rect x="${x}" y="104" width="12" height="14"/>`;
  b += '</g>';
  // arcades
  const arc = (x, w, top) => `M${x - w / 2} 560V${top + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${top + w / 2}V560Z`;
  b += `<path d="${arc(600, 250, 160)}" fill="url(#ciel)"/>`;
  b += `<clipPath id="arcC"><path d="${arc(600, 250, 160)}"/></clipPath><g clip-path="url(#arcC)">${etoiles(70, 475, 160, 250, 300, 11)}`
    + `${croissant(540, 250, 26, C.creme, 'lune1')}`
    + `<path d="M480 420Q560 300 690 330" fill="none" stroke="${C.or}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>${fusee(694, 332, 0.38, C.blanc, C.corail, C.sarcC)}</g>`;
  for (const x of [300, 900]) b += `<path d="${arc(x, 230, 180)}" fill="${C.pierreO}"/><path d="${arc(x, 200, 196)}" fill="#d8c9ab"/>`;
  b += cadre(240, 300, 120, 150, C.nuit2, helice(250, 375, 100, 34, 1.5, C.sarcC, C.or, C.blanc, 6));
  b += cadre(840, 300, 120, 150, C.ciel, globe(900, 375, 46, C.sarc, C.vert, '#fff', 9) + atome(900, 375, 58, C.corail, C.corail));
  // colonnes
  for (const x of [150, 450, 750, 1050]) {
    b += `<rect x="${x - 26}" y="126" width="52" height="16" fill="${C.blanc}"/><rect x="${x - 20}" y="142" width="40" height="410" fill="${C.blanc}"/>`;
    b += `<g stroke="${C.pierreO}" stroke-width="2">`;
    for (const dx of [-12, -4, 4, 12]) b += `<path d="M${x + dx} 148V546"/>`;
    b += `</g><rect x="${x - 28}" y="548" width="56" height="16" fill="${C.blanc}"/>`;
  }
  // sol en perspective
  b += `<path d="M0 560H${W}V${H}H0Z" fill="url(#sol)"/><clipPath id="solC"><path d="M0 560H${W}V${H}H0Z"/></clipPath><g clip-path="url(#solC)" stroke="${C.pierreF}" stroke-width="1.5" opacity=".6">`;
  for (let x = -900; x <= 2100; x += 150) b += `<path d="M600 430L${x} ${H}"/>`;
  b += `</g><g clip-path="url(#solC)" stroke="${C.pierreF}" stroke-width="1.5" opacity=".6">`;
  for (const y of [580, 612, 655]) b += `<path d="M0 ${y}H${W}"/>`;
  b += '</g>';
  // vitrine centrale
  b += `<circle cx="600" cy="430" r="120" fill="url(#halo)"/>${ombre(600, 612, 90)}`;
  b += `<rect x="540" y="500" width="120" height="110" fill="${C.blanc}"/><rect x="530" y="490" width="140" height="14" fill="${C.pierre}"/>`;
  b += `<rect x="548" y="370" width="104" height="120" rx="4" fill="#fff" opacity=".25" stroke="#fff" stroke-width="2"/>${globe(600, 430, 40, C.bleu, C.vert, '#fff', 13)}`;
  // visiteurs
  for (const [x, s, c] of [[230, 1.55, C.nuit2], [310, 1.4, C.corail], [880, 1.62, C.sarc], [965, 1.25, C.orF], [1015, 0.92, C.rose]]) b += ombre(x, 652, 26 * s) + personne(x, 652, s, c);
  b += `<rect x="1060" y="600" width="120" height="12" rx="3" fill="${C.nuit2}"/><path d="M1072 612v30M1168 612v30" stroke="${C.nuit2}" stroke-width="7"/>`;
  ecrire('hall.svg', svg(W, H, defs, b));
}

// ---------- Salle 2 ----------
{
  const W = 1200, H = 640;
  const defs = lin('aube', [[0, C.nuit3], [0.45, C.nuit2], [0.8, C.sarc], [1, C.or]]) + rad('eclat', [[0, '#fff', 0.9], [1, '#fff', 0]]);
  let b = `<rect width="${W}" height="${H}" fill="url(#aube)"/>${etoiles(110, 0, 0, W, 330, 21)}`;
  const cst = [[820, 90], [880, 140], [960, 110], [1030, 170], [1090, 120]];
  b += `<path d="M${cst.map((p) => p.join(' ')).join('L')}" fill="none" stroke="${C.sarcC}" stroke-width="1.5" opacity=".7"/>`;
  for (const [x, y] of cst) b += `<circle cx="${x}" cy="${y}" r="4" fill="#fff"/>`;
  b += `<circle cx="1090" cy="120" r="34" fill="url(#eclat)"/>${croissant(200, 110, 40, C.creme, 'lune2')}`;
  b += collines(W, 470, 120, '#24496b', 4) + collines(W, 540, 90, C.nuit2, 8) + collines(W, 600, 60, C.nuit3, 12, 4);
  // géant de pierre
  const g = (d) => `<path d="${d}" fill="${C.pierreO}"/>`;
  b += g('M330 640V430Q330 360 400 352H520Q590 360 590 430V640Z') + `<circle cx="460" cy="290" r="58" fill="${C.pierreO}"/>`;
  b += g('M330 440Q290 520 300 620H340L352 470Z') + g('M590 440Q630 520 620 620H580L568 470Z');
  b += `<g stroke="${C.pierreF}" stroke-width="3" fill="none" opacity=".7"><path d="M345 470H575M340 530H580M338 590H582M420 360V470M500 360V470M380 470V530M460 470V530M540 470V530M420 530V590M500 530V590"/>`
    + `<path d="M430 300h10M480 300h10M445 322q15 8 30 0"/></g>`;
  // petit personnage et lunette
  b += personne(548, 354, 0.62, C.corail);
  b += `<path d="M556 302L640 252" stroke="${C.or}" stroke-width="9" stroke-linecap="round"/><path d="M636 254L652 244" stroke="${C.orF}" stroke-width="13" stroke-linecap="round"/>`;
  b += `<path d="M660 238Q860 140 1080 124" fill="none" stroke="${C.or}" stroke-width="2.5" stroke-dasharray="3 10" stroke-linecap="round"/>`;
  // livres au pied
  const R = rng(5);
  let y = 640;
  for (const c of [C.corail, C.sarc, C.or, C.vert, C.rose, C.bleu]) { const h = 16 + R() * 6, w = 120 + R() * 40; y -= h; b += `<rect x="${r(660 + R() * 20)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="2" fill="${c}"/>`; }
  ecrire('epaules.svg', svg(W, H, defs, b));
}

const VW = 600, VH = 360;
{ // vie
  const defs = lin('aire', [[0, C.sarcC, 0.65], [1, C.sarcC, 0.05]]);
  const pts = [[70, 282], [150, 279], [230, 266], [290, 236], [350, 186], [410, 142], [470, 116], [540, 102]];
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join('');
  let b = `<rect width="${VW}" height="${VH}" fill="${C.creme}"/><g stroke="${C.pierreO}" stroke-width="1.5">`;
  for (const yy of [102, 162, 222, 282]) b += `<path d="M60 ${yy}H560"/>`;
  b += `</g><path d="${d}V300H70Z" fill="url(#aire)"/><path d="${d}" fill="none" stroke="${C.sarc}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
  b += `<circle cx="70" cy="282" r="9" fill="${C.blanc}" stroke="${C.sarc}" stroke-width="5"/><circle cx="540" cy="102" r="11" fill="${C.corail}"/>`;
  b += `<g font-family="${SERIF}" font-weight="700" fill="${C.encre}"><text x="84" y="262" font-size="26">32 ans</text><text x="440" y="82" font-size="30">73 ans</text></g>`;
  b += `<g font-family="${SANS}" font-size="18" fill="${C.pierreF}"><text x="56" y="330">1900</text><text x="510" y="330">2023</text></g>`;
  b += `<path d="M120 70c-14-20-44-8-32 16l32 28 32-28c12-24-18-36-32-16z" fill="${C.corail}"/>`;
  ecrire('vie.svg', svg(VW, VH, defs, b));
}
{ // savoir
  let b = `<rect width="${VW}" height="${VH}" fill="#f6ead6"/>${livre(300, 320, 300, C.blanc, C.pierreF, C.sarc)}`;
  const lettres = [['A', 150, 120, 52, C.corail], ['ب', 236, 70, 58, C.sarc], ['文', 330, 92, 50, C.nuit2], ['Ω', 420, 60, 54, C.orF], ['अ', 470, 150, 50, C.vertF], ['Ж', 112, 200, 40, C.bleu]];
  for (const [l, x, y, s, c] of lettres) b += `<text x="${x}" y="${y}" font-family="${SERIF}" font-size="${s}" font-weight="700" fill="${c}" text-anchor="middle">${l}</text>`;
  b += `<g fill="${C.or}">${[[196, 150], [290, 176], [378, 140], [452, 210], [168, 260]].map(([x, y]) => `<path d="M${x} ${y - 9}L${x + 3} ${y - 3}L${x + 9} ${y}L${x + 3} ${y + 3}L${x} ${y + 9}L${x - 3} ${y + 3}L${x - 9} ${y}L${x - 3} ${y - 3}Z"/>`).join('')}</g>`;
  ecrire('savoir.svg', svg(VW, VH, '', b));
}
{ // mémoire
  let b = `<rect width="${VW}" height="${VH}" fill="#efe4d0"/>`;
  const R = rng(17);
  const pal = [C.sarc, C.corail, C.or, C.nuit2, C.vert, C.rose, C.pierreF];
  for (const y of [120, 220, 320]) {
    let x = 46;
    while (x < 530) {
      if (R() < 0.3) { const rr = 15 + R() * 6; b += `<rect x="${r(x)}" y="${r(y - rr * 2)}" width="${r(rr * 2.6)}" height="${r(rr * 2)}" rx="${r(rr)}" fill="${C.creme}" stroke="${C.pierreF}" stroke-width="2"/>`; x += rr * 2.6 + 6; }
      else { const w = 20 + R() * 22, h = 54 + R() * 30; b += `<rect x="${r(x)}" y="${r(y - h)}" width="${r(w)}" height="${r(h)}" rx="2" fill="${pal[Math.floor(R() * pal.length)]}"/><path d="M${r(x + 4)} ${r(y - h + 12)}h${r(w - 8)}" stroke="#fff" stroke-width="2" opacity=".6"/>`; x += w + 4; }
    }
    b += `<rect x="30" y="${y}" width="540" height="12" fill="${C.pierreF}"/>`;
  }
  b += `<circle cx="430" cy="196" r="62" fill="#fff" opacity=".35" stroke="${C.nuit2}" stroke-width="12"/><path d="M474 240L530 296" stroke="${C.nuit2}" stroke-width="18" stroke-linecap="round"/>`;
  ecrire('memoire.svg', svg(VW, VH, '', b));
}
{ // coopération entre générations
  const defs = lin('chaud', [[0, '#fbe7c6'], [1, '#f3c99a']]) + rad('lum', [[0, '#fff', 1], [0.4, C.or, 0.9], [1, C.or, 0]]);
  let b = `<rect width="${VW}" height="${VH}" fill="url(#chaud)"/><path d="M0 300H600V360H0Z" fill="${C.orF}" opacity=".35"/>`;
  b += `<path d="M150 150Q230 60 300 120Q370 60 450 130" fill="none" stroke="${C.corail}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>`;
  b += personne(150, 300, 1.45, C.nuit2) + personne(300, 300, 1.75, C.sarc) + personne(450, 300, 1.05, C.corail);
  b += `<circle cx="300" cy="108" r="44" fill="url(#lum)"/><circle cx="450" cy="128" r="22" fill="url(#lum)"/><circle cx="150" cy="140" r="18" fill="url(#lum)"/>`;
  ecrire('cooperation.svg', svg(VW, VH, defs, b));
}

// ---------- Salle 3 ----------
{
  const W = 1200, H = 560;
  const defs = lin('papier', [[0, C.creme], [1, '#efdcbc']]);
  let b = `<rect width="${W}" height="${H}" fill="url(#papier)"/>${etoiles(80, 0, 0, W, H, 33, C.pierreF)}`;
  const route = 'M-20 420C180 300 320 520 520 380S860 220 1220 300';
  b += `<path d="${route}" fill="none" stroke="${C.pierreF}" stroke-width="54" stroke-linecap="round" opacity=".35"/><path d="${route}" fill="none" stroke="${C.blanc}" stroke-width="36" stroke-linecap="round"/>`;
  b += `<path d="${route}" fill="none" stroke="${C.or}" stroke-width="3" stroke-dasharray="14 12"/>`;
  const jalons = [[110, 330, '−3300'], [320, 410, '1687'], [520, 380, '1796'], [720, 290, '1953'], [910, 260, '1969'], [1100, 286, '2000']];
  const icones = [
    (x, y) => `<rect x="${x - 26}" y="${y - 32}" width="52" height="64" rx="10" fill="#c9905a"/><g fill="#8b5a2b">${[[-14, -18], [0, -18], [14, -18], [-14, -2], [6, -2], [-6, 14], [12, 14]].map(([dx, dy]) => `<path d="M${x + dx - 5} ${y + dy - 4}L${x + dx + 5} ${y + dy}L${x + dx - 5} ${y + dy + 4}Z"/>`).join('')}</g>`,
    (x, y) => `<ellipse cx="${x}" cy="${y}" rx="34" ry="12" fill="none" stroke="${C.sarc}" stroke-width="3"/><circle cx="${x}" cy="${y + 2}" r="15" fill="${C.corail}"/><path d="M${x} ${y - 13}q4-10 12-10" stroke="${C.vertF}" stroke-width="4" fill="none"/><circle cx="${x + 32}" cy="${y - 4}" r="5" fill="${C.nuit2}"/>`,
    (x, y) => `<g transform="rotate(-35 ${x} ${y})"><rect x="${x - 30}" y="${y - 9}" width="44" height="18" rx="3" fill="${C.sarcC}" stroke="${C.sarc}" stroke-width="3"/><path d="M${x + 14} ${y}H${x + 34}M${x - 30} ${y}H${x - 42}M${x - 42} ${y - 12}V${y + 12}" stroke="${C.sarc}" stroke-width="4"/></g>`,
    (x, y) => helice(x - 34, y, 68, 18, 1.5, C.sarc, C.corail, C.pierreF, 4),
    (x, y) => fusee(x, y + 34, 0.62, C.blanc, C.corail, C.sarcC),
    (x, y) => `<rect x="${x - 10}" y="${y - 10}" width="20" height="20" fill="${C.pierreF}"/><rect x="${x - 44}" y="${y - 7}" width="30" height="14" fill="${C.bleu}"/><rect x="${x + 14}" y="${y - 7}" width="30" height="14" fill="${C.bleu}"/><path d="M${x - 44} ${y}H${x + 44}" stroke="${C.encre}" stroke-width="2"/>`,
  ];
  jalons.forEach(([x, y, d], i) => {
    b += ombre(x, y + 66, 48) + `<circle cx="${x}" cy="${y}" r="56" fill="${C.blanc}" stroke="${C.or}" stroke-width="6"/>${icones[i](x, y)}`;
    b += `<text x="${x}" y="${y + 92}" font-family="${SERIF}" font-size="26" font-weight="700" fill="${C.encre}" text-anchor="middle">${d}</text>`;
  });
  ecrire('frise.svg', svg(W, H, defs, b));
}
{ // écriture
  let b = `<rect width="${VW}" height="${VH}" fill="#f1e2c6"/><rect x="150" y="40" width="300" height="280" rx="40" fill="#c58c55"/><rect x="164" y="54" width="272" height="252" rx="32" fill="#d29a62"/>`;
  const R = rng(41);
  b += '<g fill="#8b5a2b">';
  for (let y = 84; y < 292; y += 30) { b += `<path d="M178 ${y + 14}H422" stroke="#a96f3d" stroke-width="2"/>`; for (let x = 186; x < 410; x += 20 + R() * 16) { const v = R() < 0.5; b += v ? `<path d="M${r(x)} ${y - 6}L${r(x + 10)} ${y - 6}L${r(x + 5)} ${y + 10}Z"/>` : `<path d="M${r(x)} ${y - 2}L${r(x + 14)} ${y + 3}L${r(x)} ${y + 8}Z"/>`; } }
  b += '</g>';
  ecrire('ecriture.svg', svg(VW, VH, '', b));
}
{ // ADN
  const defs = lin('labo', [[0, C.nuit2], [1, C.nuit3]], 1, 1);
  let b = `<rect width="${VW}" height="${VH}" fill="url(#labo)"/>${etoiles(50, 0, 0, VW, VH, 51, C.sarcC)}`;
  b += helice(40, 180, 520, 92, 2.2, C.sarcC, C.corail, '#ffffff55', 9);
  ecrire('adn.svg', svg(VW, VH, defs, b));
}
{ // Lune
  const defs = lin('espace', [[0, C.nuit3], [1, C.nuit2]]);
  let b = `<rect width="${VW}" height="${VH}" fill="url(#espace)"/>${etoiles(90, 0, 0, VW, 240, 61)}${globe(460, 96, 46, C.bleu, C.vert, '#fff', 17)}`;
  b += `<path d="M0 260Q150 220 300 246T600 236V360H0Z" fill="#9aa0a8"/><path d="M0 290Q200 270 360 292T600 284V360H0Z" fill="#b8bdc4"/>`;
  b += `<g fill="#8c929b">${[[90, 300, 34], [230, 330, 22], [470, 316, 30], [380, 262, 14]].map(([x, y, rr]) => `<ellipse cx="${x}" cy="${y}" rx="${rr}" ry="${r(rr * 0.32)}"/>`).join('')}</g>`;
  b += `<path d="M250 244L232 282M290 244L308 282M256 228H284L296 244H244Z" stroke="${C.or}" stroke-width="5" fill="${C.or}"/><rect x="254" y="200" width="32" height="30" fill="${C.pierre}"/><circle cx="270" cy="214" r="6" fill="${C.nuit2}"/>`;
  b += `<g fill="#7d838c">${[[330, 300], [352, 310], [376, 302], [398, 313]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="3"/>`).join('')}</g>`;
  ecrire('lune.svg', svg(VW, VH, defs, b));
}

// ---------- Salle 4 ----------
{
  const W = 1200, H = 600;
  const defs = lin('nuit', [[0, C.nuit3], [1, C.nuit2]]) + rad('noeud', [[0, '#fff', 1], [0.5, C.or, 0.8], [1, C.or, 0]]);
  let b = `<rect width="${W}" height="${H}" fill="url(#nuit)"/>${etoiles(120, 0, 0, W, 380, 71)}`;
  const n = [[120, 220], [300, 120], [520, 80], [760, 100], [980, 140], [1110, 260], [420, 230], [700, 220], [880, 290], [230, 330]];
  const liens = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6], [6, 7], [7, 3], [7, 8], [8, 5], [0, 9], [9, 6], [2, 7], [6, 8]];
  b += `<g fill="none" stroke="${C.sarcC}" stroke-width="2" opacity=".55">${liens.map(([a, c]) => { const [x1, y1] = n[a], [x2, y2] = n[c]; return `<path d="M${x1} ${y1}Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 40} ${x2} ${y2}"/>`; }).join('')}</g>`;
  for (const [x, y] of n) b += `<circle cx="${x}" cy="${y}" r="20" fill="url(#noeud)"/><circle cx="${x}" cy="${y}" r="5" fill="#fff"/>`;
  b += globe(600, 1080, 640, C.sarc, C.vertF, C.sarcC, 23);
  // ronde de personnages sur l'horizon
  const cols = [C.corail, C.or, C.rose, C.blanc, C.sarcC, C.or, C.corail, C.rose, C.blanc];
  let mains = '';
  cols.forEach((c, i) => {
    const a = (-30 + i * 7.5) * Math.PI / 180, x = 600 + Math.sin(a) * 640, y = 1080 - Math.cos(a) * 640;
    b += `<g transform="rotate(${r(a * 180 / Math.PI)} ${r(x)} ${r(y)})">${personne(x, y + 2, 0.82, c)}</g>`;
    if (i) { const a0 = (-30 + (i - 1) * 7.5) * Math.PI / 180, R0 = 590; mains += `M${r(600 + Math.sin(a0) * R0)} ${r(1080 - Math.cos(a0) * R0)}L${r(600 + Math.sin(a) * R0)} ${r(1080 - Math.cos(a) * R0)}`; }
  });
  b += `<path d="${mains}" stroke="${C.or}" stroke-width="5" stroke-linecap="round"/>`;
  ecrire('reseau.svg', svg(W, H, defs, b));
}
{ // secours (sans emblème protégé)
  let b = `<rect width="${VW}" height="${VH}" fill="#fbe9e4"/>`;
  b += `<path d="M300 132c-26-40-96-26-80 28l80 70 80-70c16-54-54-68-80-28z" fill="${C.corail}"/>`;
  b += `<path d="M120 300Q150 210 250 230L300 262L350 230Q450 210 480 300Z" fill="${C.rose}"/><path d="M150 300Q190 250 260 256L300 280L340 256Q410 250 450 300Z" fill="#e8897a"/>`;
  b += `<g fill="none" stroke="${C.corail}" stroke-width="4" stroke-linecap="round" opacity=".6"><path d="M190 120q-20 30 0 60M410 120q20 30 0 60M160 100q-34 50 0 100M440 100q34 50 0 100"/></g>`;
  ecrire('secours.svg', svg(VW, VH, '', b));
}
{ // savoirs partagés : livres envolés autour d'un globe
  const defs = lin('ciel4', [[0, C.ciel], [1, C.creme]]);
  let b = `<rect width="${VW}" height="${VH}" fill="url(#ciel4)"/>${globe(300, 196, 96, C.sarc, C.vert, '#fff', 29)}`;
  const vol = (x, y, s, c) => `<path d="M${x} ${y}q${-22 * s} ${-14 * s} ${-44 * s} ${-4 * s}v${26 * s}q${22 * s} ${-10 * s} ${44 * s} ${4 * s}q${22 * s} ${-14 * s} ${44 * s} ${-4 * s}v${-26 * s}q${-22 * s} ${-10 * s} ${-44 * s} ${4 * s}z" fill="${c}"/>`;
  for (const [x, y, s, c] of [[130, 90, 1.1, C.corail], [470, 80, 1, C.or], [520, 230, 0.8, C.nuit2], [90, 260, 0.9, C.vertF], [300, 46, 0.7, C.bleu]]) b += vol(x, y, s, c);
  b += `<path d="M150 110Q200 160 220 170M450 100Q420 140 390 150M500 230Q440 230 400 220" fill="none" stroke="${C.nuit2}" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>`;
  ecrire('savoirs.svg', svg(VW, VH, defs, b));
}
{ // recherche : anneau d'accélérateur et hélice
  const defs = rad('coll', [[0, '#fff', 1], [0.3, C.or, 0.9], [1, C.or, 0]]);
  let b = `<rect width="${VW}" height="${VH}" fill="${C.nuit2}"/><ellipse cx="300" cy="180" rx="230" ry="130" fill="none" stroke="${C.sarcC}" stroke-width="16" opacity=".5"/>`;
  b += `<ellipse cx="300" cy="180" rx="230" ry="130" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 10"/>`;
  const R = rng(81);
  let t = '';
  for (let i = 0; i < 14; i++) { const a = R() * 2 * Math.PI, l = 60 + R() * 120, cx = 300 + Math.cos(a) * l, cy = 180 + Math.sin(a) * l * 0.7, k = (R() - 0.5) * 120; t += `<path d="M300 180Q${r((300 + cx) / 2 + k)} ${r((180 + cy) / 2 - k * 0.5)} ${r(cx)} ${r(cy)}" stroke="${[C.or, C.corail, C.sarcC, '#fff'][i % 4]}"/>`; }
  b += `<g fill="none" stroke-width="2.5" stroke-linecap="round">${t}</g><circle cx="300" cy="180" r="34" fill="url(#coll)"/>`;
  b += helice(420, 320, 150, 14, 2, C.corail, C.sarcC, '#ffffff66', 4);
  ecrire('recherche.svg', svg(VW, VH, defs, b));
}
{ // le zéro voyage
  let b = `<rect width="${VW}" height="${VH}" fill="#f4ecdc"/><path d="M90 200Q300 90 510 200" fill="none" stroke="${C.orF}" stroke-width="4" stroke-dasharray="4 12" stroke-linecap="round"/><path d="M500 186L514 202L494 208" fill="none" stroke="${C.orF}" stroke-width="4" stroke-linecap="round"/>`;
  for (const [x, y, ch, lieu, c] of [[110, 230, '०', 'Inde · VIIe s.', C.corail], [300, 160, '٠', 'Bagdad · IXe s.', C.sarc], [490, 230, '0', 'Pise · 1202', C.nuit2]]) {
    b += `<circle cx="${x}" cy="${y}" r="62" fill="${C.blanc}" stroke="${c}" stroke-width="6"/><text x="${x}" y="${y + 24}" font-family="${SERIF}" font-size="74" font-weight="700" fill="${c}" text-anchor="middle">${ch}</text>`;
    b += `<text x="${x}" y="${y + 100}" font-family="${SANS}" font-size="19" font-weight="600" fill="${C.encre}" text-anchor="middle">${lieu}</text>`;
  }
  ecrire('zero.svg', svg(VW, VH, '', b));
}

// ---------- Salle 5 : plan du musée ----------
{
  const W = 1200, H = 520;
  let b = `<rect width="${W}" height="${H}" fill="#1c3d6b"/><g stroke="#cfe3ff">`;
  for (let x = 0; x <= W; x += 25) b += `<path d="M${x} 0V${H}" stroke-width="${x % 100 ? 0.5 : 1}" opacity="${x % 100 ? 0.15 : 0.3}"/>`;
  for (let y = 0; y <= H; y += 25) b += `<path d="M0 ${y}H${W}" stroke-width="${y % 100 ? 0.5 : 1}" opacity="${y % 100 ? 0.15 : 0.3}"/>`;
  b += '</g>';
  const tailles = [300, 200, 140, 110, 110, 110];
  let x = 60;
  const yBas = 400;
  b += `<g fill="none" stroke="#fff" stroke-width="4">`;
  const pos = [];
  for (const t of tailles) { b += `<path d="M${x} ${yBas - t}H${x + t * 0.95}V${yBas - 20}M${x + t * 0.95} ${yBas}H${x}V${yBas - t}"/>`; pos.push([x, t]); x += t * 0.95 + 26; }
  b += `</g><g fill="none" stroke="#fff" stroke-width="2" opacity=".55">`;
  for (let i = 0; i < pos.length - 1; i++) { const [x1, t1] = pos[i], [x2] = pos[i + 1]; b += `<path d="M${x1 + t1 * 0.95} ${yBas - 10}H${x2}"/>`; }
  b += '</g>';
  b += `<path d="M40 ${yBas - 110}H${x}" stroke="${C.or}" stroke-width="2.5" stroke-dasharray="10 8"/><text x="${x + 6}" y="${yBas - 104}" font-family="${SANS}" font-size="20" font-weight="700" fill="${C.or}">S</text>`;
  pos.forEach(([px, t], i) => {
    b += `<text x="${r(px + t * 0.475)}" y="${yBas - t / 2 + 14}" font-family="${SERIF}" font-size="${r(26 + t / 10)}" font-weight="700" fill="#fff" text-anchor="middle">${i + 1}</text>`;
    if (i && i < 3) b += `<text x="${r(px - 13)}" y="${yBas - tailles[i - 1] * 0.66 - 10}" font-family="${SANS}" font-size="18" fill="#cfe3ff" text-anchor="middle">⅔</text>`;
  });
  b += `<g stroke="#cfe3ff" stroke-width="1.5" fill="#cfe3ff"><path d="M60 450H345M60 442V458M345 442V458"/></g><text x="200" y="478" font-family="${SANS}" font-size="16" fill="#cfe3ff" text-anchor="middle">entrée : référence</text>`;
  b += `<g transform="translate(1100 90)" fill="none" stroke="#fff" stroke-width="2"><circle r="36"/><path d="M0-48V48M-48 0H48"/><path d="M0-36L8 0L0 36L-8 0Z" fill="#fff"/></g><text x="1100" y="34" font-family="${SANS}" font-size="16" fill="#fff" text-anchor="middle">N</text>`;
  b += `<rect x="860" y="440" width="300" height="56" fill="none" stroke="#fff" stroke-width="2"/><text x="876" y="474" font-family="${SANS}" font-size="17" fill="#fff">Musée des réussites — plan de principe</text>`;
  ecrire('plan.svg', svg(W, H, '', b));
}

// ---------- Salle 6 : aube ----------
{
  const W = 1200, H = 600;
  const defs = lin('lever', [[0, '#8fc9c6'], [0.5, '#f6d2a2'], [0.8, '#f4a77f'], [1, C.or]]) + rad('soleil', [[0, '#fff8e0'], [0.5, C.or], [1, C.or, 0]]);
  let b = `<rect width="${W}" height="${H}" fill="url(#lever)"/>`;
  b += `<g fill="#fff" opacity=".18">`;
  for (let i = 0; i < 12; i++) { const a1 = Math.PI + (i / 12) * Math.PI, a2 = a1 + Math.PI / 30; b += `<path d="M600 400L${r(600 + Math.cos(a1) * 900)} ${r(400 + Math.sin(a1) * 900)}L${r(600 + Math.cos(a2) * 900)} ${r(400 + Math.sin(a2) * 900)}Z"/>`; }
  b += `</g><circle cx="600" cy="400" r="180" fill="url(#soleil)"/><circle cx="600" cy="400" r="74" fill="#fff4d6"/>`;
  b += collines(W, 420, 90, '#7ab8a8', 91, 4) + collines(W, 470, 80, C.sarc, 93, 5) + collines(W, 540, 60, C.vertF, 95, 4);
  b += `<path d="M600 600C560 560 660 520 610 470S600 430 600 420" fill="none" stroke="${C.creme}" stroke-width="16" stroke-linecap="round" opacity=".7"/>`;
  // arbre qui pousse d'un livre
  b += livre(330, 560, 240, C.blanc, C.pierreF, C.corail);
  b += `<path d="M322 528C318 470 300 430 330 380M330 430Q290 410 270 380M332 410Q370 390 390 360" fill="none" stroke="#6b4a2b" stroke-width="12" stroke-linecap="round"/>`;
  for (const [x, y, rr, s, c] of [[330, 330, 70, 1, C.vert], [270, 360, 50, 2, C.vertF], [392, 346, 52, 3, '#6fb27f'], [330, 290, 44, 4, '#82c08f']]) b += `<path d="${blob(x, y, rr, s, 9, 0.85)}" fill="${c}"/>`;
  for (const [x, y, s] of [[760, 180, 1.2], [820, 150, 0.9], [880, 200, 1], [700, 230, 0.7]]) b += `<path d="M${x - 16 * s} ${y}q${8 * s} ${-10 * s} ${16 * s} 0q${8 * s} ${-10 * s} ${16 * s} 0" fill="none" stroke="${C.nuit2}" stroke-width="3" stroke-linecap="round"/>`;
  ecrire('aube.svg', svg(W, H, defs, b));
}
