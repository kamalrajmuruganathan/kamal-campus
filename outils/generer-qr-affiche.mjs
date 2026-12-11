#!/usr/bin/env node
/**
 * QR code de l'affiche à imprimer (web-vitrine/affiche.html), calculé ICI, sans aucun service externe :
 * le paquet npm « qrcode » (déjà installé avec l'appli, via react-native-qrcode-svg) produit un SVG
 * qui est écrit dans la page entre <!-- qr:debut --> et <!-- qr:fin -->.
 *
 *   node outils/generer-qr-affiche.mjs            (réécrit le QR code de web-vitrine/affiche.html)
 *   node outils/generer-qr-affiche.mjs --verifier (échoue si le QR code de la page n'est pas à jour)
 *
 * Il faut app/node_modules (cd app && npm ci). Le résultat est versionné : le CI n'a rien à faire.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const AFFICHE = join(RACINE, 'web-vitrine', 'affiche.html');
export const URL_QR = 'https://kamalrajmuruganathan.github.io/kamal-campus/';

const require = createRequire(join(RACINE, 'app', 'package.json'));
const QRCode = require('qrcode');

/** SVG du QR code (correction d'erreur Q : lisible même un peu abîmé ou mal imprimé). */
export async function svgQr(texte = URL_QR) {
  const brut = await QRCode.toString(texte, { type: 'svg', errorCorrectionLevel: 'Q', margin: 2, color: { dark: '#000000', light: '#ffffff' } });
  return brut
    .trim()
    .replace('<svg ', `<svg class="qr" role="img" aria-label="QR code vers ${texte}" `);
}

async function principal() {
  const verifier = process.argv.includes('--verifier');
  const page = readFileSync(AFFICHE, 'utf8');
  const motif = /(<!-- qr:debut -->)[\s\S]*?(<!-- qr:fin -->)/;
  if (!motif.test(page)) throw new Error('Repères <!-- qr:debut --> / <!-- qr:fin --> absents de web-vitrine/affiche.html');
  const nouvelle = page.replace(motif, `$1${await svgQr()}$2`);
  if (verifier) {
    if (nouvelle !== page) {
      console.error('QR code de web-vitrine/affiche.html pas à jour : lancer node outils/generer-qr-affiche.mjs');
      process.exit(1);
    }
    console.log('QR code de l’affiche à jour.');
    return;
  }
  writeFileSync(AFFICHE, nouvelle);
  console.log(`QR code écrit dans web-vitrine/affiche.html (${URL_QR}).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principal();
