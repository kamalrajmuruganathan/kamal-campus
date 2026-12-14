#!/usr/bin/env node
/**
 * Vérificateur du module « Vocabulaire » : vocabulaire/<langue>/<theme>.json.
 *
 *   node app/scripts/verifier-vocabulaire.mjs                    (tout)
 *   node app/scripts/verifier-vocabulaire.mjs anglais            (une langue)
 *   node app/scripts/verifier-vocabulaire.mjs espagnol/famille   (un thème)
 *
 * Contrôles (lib/vocabulaire, verifierTheme) : structure, identifiants (<code>-<thème>-<nnn>, uniques),
 * niveau et type connus, pas d'espace en trop, variantes non vides et sans doublon, genre cohérent avec
 * l'article (espagnol, allemand, italien), majuscule des noms allemands, anglais britannique en forme
 * principale (l'américain dans `accepte`), « to » devant un verbe anglais, exemple avec un seul mot entre
 * astérisques, pas deux fois le même mot ou le même français dans un thème, bonne réponse et variantes
 * acceptées par le correcteur.
 * En plus, sur l'ensemble : mêmes thèmes (titre, classe) dans toutes les langues, même français pour un même
 * identifiant d'une langue à l'autre, pas le même français dans deux thèmes d'une langue, au moins
 * MIN_PAR_LANGUE mots par langue et des mots aux trois niveaux dans chaque thème.
 * Code de sortie 1 s'il y a un problème.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifierTheme, LANGUES, DIFFICULTES, normaliser } from '../lib/vocabulaire/index.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'vocabulaire');
export const MIN_PAR_LANGUE = 1400;

const filtre = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const problemes = [];
const sig = (lieu, msg) => problemes.push(`${lieu} — ${msg}`);
const garder = (langue, theme) => !filtre.length || filtre.some((f) => f === langue || f === `${langue}/${theme}`);

const themesParLangue = {};
const frParConcept = new Map(); // « <thème>-<nnn> » → { langue, fr }
let total = 0;
for (const langue of LANGUES) {
  const dossier = join(RACINE, langue);
  if (!existsSync(dossier)) { sig(langue, 'dossier absent'); continue; }
  themesParLangue[langue] = {};
  const frVus = new Map();
  let nbLangue = 0;
  for (const f of readdirSync(dossier).filter((x) => x.endsWith('.json')).sort()) {
    const theme = f.replace(/\.json$/, '');
    const lieu = `${langue}/${f}`;
    let data;
    try { data = JSON.parse(readFileSync(join(dossier, f), 'utf8')); } catch (e) { sig(lieu, `JSON illisible (${e.message})`); continue; }
    themesParLangue[langue][theme] = { titre: data.titre, classe: data.classe };
    nbLangue += (data.mots ?? []).length;
    if (!garder(langue, theme)) continue;
    for (const p of verifierTheme(data, { langue, theme })) sig(lieu, p);
    for (const d of DIFFICULTES) if (!(data.mots ?? []).some((m) => m.niveau === d)) sig(lieu, `aucun mot au niveau ${d}`);
    for (const m of data.mots ?? []) {
      const concept = String(m.id).slice(3);
      const deja = frParConcept.get(concept);
      if (deja && deja.fr !== m.fr) sig(lieu, `${m.id} : français « ${m.fr} » ≠ « ${deja.fr} » (${deja.langue})`);
      if (!deja) frParConcept.set(concept, { langue, fr: m.fr });
      const k = m.fr;
      if (frVus.has(k) && frVus.get(k) !== theme) sig(lieu, `${m.id} : « ${m.fr} » est aussi dans le thème ${frVus.get(k)}`);
      frVus.set(k, theme);
    }
  }
  if (!filtre.length && nbLangue < MIN_PAR_LANGUE) sig(langue, `${nbLangue} mots (au moins ${MIN_PAR_LANGUE} attendus)`);
  total += nbLangue;
}

// Mêmes thèmes partout.
const reference = themesParLangue.anglais ?? {};
for (const langue of LANGUES) {
  const t = themesParLangue[langue] ?? {};
  for (const [id, r] of Object.entries(reference)) {
    if (!t[id]) { sig(langue, `thème ${id} absent`); continue; }
    if (t[id].titre !== r.titre || t[id].classe !== r.classe) sig(`${langue}/${id}.json`, 'titre ou classe différents de l’anglais');
  }
  for (const id of Object.keys(t)) if (!reference[id]) sig(langue, `thème ${id} absent en anglais`);
}

if (problemes.length) {
  console.log(problemes.join('\n'));
  console.log(`\n✗ ${problemes.length} problème(s)`);
  process.exit(1);
}
console.log(`✓ vocabulaire : ${total} mots, ${Object.keys(reference).length} thèmes, ${LANGUES.length} langues — 0 problème`);
void normaliser;
