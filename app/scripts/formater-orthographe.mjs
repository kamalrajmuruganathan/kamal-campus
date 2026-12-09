#!/usr/bin/env node
/**
 * Met les fichiers orthographe/phrases/<règle>/<lot>.json au format commun : une phrase par ligne,
 * clés dans l'ordre id, difficulte, texte, faute | fautes, explication. Ne change aucun contenu.
 *
 *   node app/scripts/formater-orthographe.mjs            (tous les fichiers)
 *   node app/scripts/formater-orthographe.mjs a-a et-est (certaines règles)
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOSSIER = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'orthographe', 'phrases');
const ORDRE = ['id', 'difficulte', 'texte', 'faute', 'fautes', 'explication'];
const ORDRE_FAUTE = ['mot', 'correction', 'rang', 'regle'];

const trier = (o, ordre) => Object.fromEntries([
  ...ordre.filter((k) => k in o).map((k) => [k, o[k]]),
  ...Object.keys(o).filter((k) => !ordre.includes(k)).map((k) => [k, o[k]]),
]);

export function formater(data) {
  const phrases = (data.phrases ?? []).map((p) => {
    const q = trier(p, ORDRE);
    if (q.faute && typeof q.faute === 'object') q.faute = trier(q.faute, ORDRE_FAUTE);
    if (Array.isArray(q.fautes)) q.fautes = q.fautes.map((f) => (f && typeof f === 'object' ? trier(f, ORDRE_FAUTE) : f));
    return q;
  });
  const lignes = phrases.map((p) => `    ${JSON.stringify(p)}`);
  return `{\n  "regle": ${JSON.stringify(data.regle)},\n  "phrases": [\n${lignes.join(',\n')}\n  ]\n}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const filtre = process.argv.slice(2);
  let n = 0;
  for (const r of readdirSync(DOSSIER)) {
    const d = join(DOSSIER, r);
    if (!statSync(d).isDirectory() || (filtre.length && !filtre.includes(r))) continue;
    for (const f of readdirSync(d).filter((x) => x.endsWith('.json'))) {
      const chemin = join(d, f);
      const avant = readFileSync(chemin, 'utf8');
      const apres = formater(JSON.parse(avant));
      if (apres !== avant) { writeFileSync(chemin, apres); n++; }
    }
  }
  console.log(`${n} fichier(s) mis au format.`);
}
