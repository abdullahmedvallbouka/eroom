// Après « vite build » : retire du dossier publié (dist/) le manifeste Vite, utile uniquement à scripts/budget.mjs.
// Il est déplacé dans .eroom/manifest.json (non publié, non versionné).
import { renameSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const racine = join(import.meta.dirname, '..');
const source = join(racine, 'dist', '.vite', 'manifest.json');
if (!existsSync(source)) { console.error('postbuild : dist/.vite/manifest.json introuvable'); process.exit(1); }
mkdirSync(join(racine, '.eroom'), { recursive: true });
renameSync(source, join(racine, '.eroom', 'manifest.json'));
rmSync(join(racine, 'dist', '.vite'), { recursive: true, force: true });
console.log('postbuild : manifeste déplacé vers .eroom/manifest.json (hors du dossier publié)');
