/**
 * Avant les tests : construit le site web exactement comme la publication
 * (scripts/assembler-site.sh, et pour Cloudflare outils/adapter-adresse.mjs), voir e2e/cible.mjs.
 *   GitHub Pages : e2e-site/kamal-campus/       ← vitrine ; …/app/ ← appli (baseUrl /kamal-campus/app)
 *   Cloudflare   : e2e-site-cloudflare/         ← vitrine ; …/app/ ← appli (baseUrl /app)
 * L'export Expo (lent) n'est refait que s'il manque (E2E_RECONSTRUIRE=1 pour forcer) ;
 * le site est réassemblé à chaque lancement (quelques secondes).
 * Site en ligne (E2E_URL) : rien à construire.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CIBLE, DIST, RACINE_SERVEUR, ADRESSE, EN_LIGNE } from './cible.mjs';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const depot = join(app, '..');

export default function construireSite() {
  if (EN_LIGNE) return;
  const lancer = (cmd, cwd = app, env = {}) => execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  if (!existsSync(join(DIST, 'index.html')) || process.env.E2E_RECONSTRUIRE) {
    rmSync(DIST, { recursive: true, force: true });
    lancer('npm run preparer');
    lancer(`npx expo export --platform web --output-dir ${JSON.stringify(DIST)}`, app,
      CIBLE === 'cloudflare' ? { KC_BASE_URL: '/app' } : {});
  }
  rmSync(RACINE_SERVEUR, { recursive: true, force: true });
  mkdirSync(RACINE_SERVEUR, { recursive: true });
  const site = CIBLE === 'cloudflare' ? RACINE_SERVEUR : join(RACINE_SERVEUR, 'kamal-campus');
  lancer(`bash scripts/assembler-site.sh ${JSON.stringify(site)}`, depot, { KC_DIST: DIST });
  if (CIBLE === 'cloudflare') lancer(`node outils/adapter-adresse.mjs ${JSON.stringify(site)} ${ADRESSE}`, depot);
}
