#!/usr/bin/env node
/**
 * Vérificateur de la « Chasse aux fautes » : orthographe/regles.json et orthographe/phrases/*.json.
 *
 *   node app/scripts/verifier-orthographe.mjs            (tout)
 *   node app/scripts/verifier-orthographe.mjs a-a et-est (certaines règles)
 *
 * Contrôles : structure, identifiants uniques, phrases uniques, faute bien placée (le mot fautif est
 * dans la phrase, la correction change la phrase), 40 à 75 % de phrases avec une faute par règle,
 * au moins 18 phrases par règle, ponctuation finale, explication présente.
 * Code de sortie 1 s'il y a un problème.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifierPhrase, normaliser, NIVEAUX } from '../lib/orthographe/index.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'orthographe');
const MIN_PAR_REGLE = 18;

const problemes = [];
const sig = (lieu, msg) => problemes.push(`${lieu} — ${msg}`);

const { regles } = JSON.parse(readFileSync(join(RACINE, 'regles.json'), 'utf8'));
const ids = new Set();
for (const r of regles) {
  if (ids.has(r.id)) sig('regles.json', `règle en double : ${r.id}`);
  ids.add(r.id);
  if (!NIVEAUX.includes(r.niveau)) sig('regles.json', `${r.id} : niveau inconnu « ${r.niveau} »`);
  for (const ch of ['titre', 'regle', 'astuce', 'theme']) if (!String(r[ch] ?? '').trim()) sig('regles.json', `${r.id} : ${ch} vide`);
}

const filtre = process.argv.slice(2);
const dossier = join(RACINE, 'phrases');
const idsPhrases = new Map();
const textes = new Map();
let total = 0;
let avecFaute = 0;
for (const r of regles) {
  if (filtre.length && !filtre.includes(r.id)) continue;
  const f = join(dossier, `${r.id}.json`);
  if (!existsSync(f)) { sig(`phrases/${r.id}.json`, 'fichier absent'); continue; }
  let data;
  try { data = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { sig(`phrases/${r.id}.json`, `JSON invalide : ${e.message}`); continue; }
  if (data.regle !== r.id) sig(`phrases/${r.id}.json`, `champ regle = « ${data.regle} »`);
  const phrases = data.phrases ?? [];
  if (phrases.length < MIN_PAR_REGLE) sig(`phrases/${r.id}.json`, `${phrases.length} phrases (au moins ${MIN_PAR_REGLE})`);
  const n = phrases.filter((p) => p.faute).length;
  const part = phrases.length ? n / phrases.length : 0;
  if (phrases.length && (part < 0.4 || part > 0.75)) sig(`phrases/${r.id}.json`, `${n}/${phrases.length} phrases avec une faute (40 à 75 % attendu)`);
  for (const p of phrases) {
    total++;
    if (p.faute) avecFaute++;
    for (const pb of verifierPhrase(p, r.id)) sig(`phrases/${r.id}.json ${p.id ?? '?'}`, pb);
    if (idsPhrases.has(p.id)) sig(`phrases/${r.id}.json`, `identifiant en double : ${p.id} (aussi dans ${idsPhrases.get(p.id)})`);
    idsPhrases.set(p.id, r.id);
    const k = normaliser(p.texte).toLowerCase();
    if (textes.has(k)) sig(`phrases/${r.id}.json ${p.id}`, `phrase en double (aussi ${textes.get(k)})`);
    textes.set(k, p.id);
  }
}
if (!filtre.length && existsSync(dossier)) {
  for (const f of readdirSync(dossier)) if (f.endsWith('.json') && !ids.has(f.replace(/\.json$/, ''))) sig(`phrases/${f}`, 'aucune règle de ce nom dans regles.json');
}

console.log(`Chasse aux fautes : ${regles.length} règles, ${total} phrases (${avecFaute} avec une faute, ${total - avecFaute} justes).`);
if (problemes.length) {
  console.log(`✗ ${problemes.length} problème(s) :`);
  for (const p of problemes.slice(0, 80)) console.log(`  - ${p}`);
  if (problemes.length > 80) console.log(`  … et ${problemes.length - 80} de plus`);
  process.exit(1);
}
console.log('✅ 0 problème');
