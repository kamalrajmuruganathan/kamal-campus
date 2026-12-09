#!/usr/bin/env node
/**
 * Vérificateur de la « Chasse aux fautes » : orthographe/regles.json et orthographe/phrases/<règle>/<lot>.json.
 *
 *   node app/scripts/verifier-orthographe.mjs                 (tout)
 *   node app/scripts/verifier-orthographe.mjs a-a et-est      (certaines règles)
 *   node app/scripts/verifier-orthographe.mjs --complet       (exige aussi le nombre final de phrases par niveau)
 *
 * Contrôles : structure, identifiants uniques, phrases uniques (et pas quasi identiques dans une règle),
 * fautes bien placées, difficulté indiquée, lots 02 / 03 / 04 = débutant / intermédiaire / expert,
 * proportions de phrases avec faute par niveau, ponctuation finale, explication présente.
 * Code de sortie 1 s'il y a un problème.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifierPhrase, normaliser, NIVEAUX, DIFFICULTES, fautesDe } from '../lib/orthographe/index.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'orthographe');
export const LOTS = { '02': 'debutant', '03': 'intermediaire', '04': 'expert' };
/** Nombre de phrases visé par règle et par niveau (vérifié avec --complet). */
export const CIBLE_PAR_NIVEAU = 150;

const args = process.argv.slice(2);
const complet = args.includes('--complet');
const filtre = args.filter((a) => !a.startsWith('--'));
const problemes = [];
const sig = (lieu, msg) => problemes.push(`${lieu} — ${msg}`);

const { regles } = JSON.parse(readFileSync(join(RACINE, 'regles.json'), 'utf8'));
const ids = new Set();
for (const r of regles) {
  if (ids.has(r.id)) sig('regles.json', `règle en double : ${r.id}`);
  ids.add(r.id);
  if (!/^[a-z][a-z0-9-]*[a-z0-9]$/.test(r.id) || /-\d+$/.test(r.id)) sig('regles.json', `${r.id} : identifiant invalide`);
  if (!NIVEAUX.includes(r.niveau)) sig('regles.json', `${r.id} : niveau inconnu « ${r.niveau} »`);
  for (const ch of ['titre', 'regle', 'astuce', 'theme']) if (!String(r[ch] ?? '').trim()) sig('regles.json', `${r.id} : ${ch} vide`);
}

/** Mots d'une phrase pour repérer les quasi-doublons. */
const motsDe = (t) => normaliser(t).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}' -]/gu, ' ').split(/\s+/).filter(Boolean);
function quasiDoublon(a, b) {
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 2) return false;
  const sa = new Set(a);
  const sb = new Set(b);
  let commun = 0;
  for (const m of sa) if (sb.has(m)) commun++;
  return commun / (sa.size + sb.size - commun) >= 0.85;
}

const dossier = join(RACINE, 'phrases');
const idsPhrases = new Map();
const textes = new Map();
let total = 0;
let avecFaute = 0;
let multiples = 0;
const parNiveau = Object.fromEntries(DIFFICULTES.map((d) => [d, 0]));
for (const r of regles) {
  if (filtre.length && !filtre.includes(r.id)) continue;
  const d = join(dossier, r.id);
  if (!existsSync(d) || !statSync(d).isDirectory()) { sig(`phrases/${r.id}/`, 'dossier absent'); continue; }
  const phrasesRegle = [];
  for (const f of readdirSync(d).filter((x) => x.endsWith('.json')).sort()) {
    const lieu = `phrases/${r.id}/${f}`;
    const lot = f.replace(/\.json$/, '');
    if (!/^\d{2}$/.test(lot)) { sig(lieu, 'nom de fichier attendu : 01.json, 02.json…'); continue; }
    let data;
    try { data = JSON.parse(readFileSync(join(d, f), 'utf8')); } catch (e) { sig(lieu, `JSON invalide : ${e.message}`); continue; }
    if (data.regle !== r.id) sig(lieu, `champ regle = « ${data.regle} »`);
    for (const p of data.phrases ?? []) {
      total++;
      if (fautesDe(p).length) avecFaute++;
      if (fautesDe(p).length > 1) multiples++;
      if (DIFFICULTES.includes(p.difficulte)) parNiveau[p.difficulte]++;
      for (const pb of verifierPhrase(p, r.id)) sig(`${lieu} ${p.id ?? '?'}`, pb);
      const fs = fautesDe(p);
      for (const f of fs) if (f?.regle !== undefined && !ids.has(f.regle)) sig(`${lieu} ${p.id}`, `faute « ${f.mot} » : règle inconnue « ${f.regle} »`);
      if (fs.length && !fs.some((f) => !f?.regle || f.regle === r.id)) sig(`${lieu} ${p.id}`, `au moins une faute doit relever de la règle ${r.id}`);
      if (LOTS[lot] && p.difficulte !== LOTS[lot]) sig(`${lieu} ${p.id}`, `le lot ${lot} est le niveau « ${LOTS[lot]} »`);
      if (lot !== '01' && !String(p.id ?? '').startsWith(`${r.id}-${lot}`)) sig(`${lieu} ${p.id}`, `identifiant attendu : ${r.id}-${lot}001, ${r.id}-${lot}002…`);
      if (idsPhrases.has(p.id)) sig(lieu, `identifiant en double : ${p.id} (aussi dans ${idsPhrases.get(p.id)})`);
      idsPhrases.set(p.id, `${r.id}/${f}`);
      const k = normaliser(p.texte).toLowerCase();
      if (textes.has(k)) sig(`${lieu} ${p.id}`, `phrase en double (aussi ${textes.get(k)})`);
      textes.set(k, p.id);
      phrasesRegle.push(p);
    }
  }
  // Proportions par niveau.
  for (const niv of DIFFICULTES) {
    const l = phrasesRegle.filter((p) => p.difficulte === niv);
    if (complet && l.length < CIBLE_PAR_NIVEAU) sig(`phrases/${r.id}/`, `${niv} : ${l.length} phrases (${CIBLE_PAR_NIVEAU} attendues)`);
    if (l.length < 10) continue;
    const une = l.filter((p) => fautesDe(p).length === 1).length;
    const plus = l.filter((p) => fautesDe(p).length > 1).length;
    const justes = l.length - une - plus;
    const pc = (x) => Math.round((100 * x) / l.length);
    if (niv !== 'expert') {
      if (pc(une) < 40 || pc(une) > 75) sig(`phrases/${r.id}/`, `${niv} : ${pc(une)} % de phrases avec une faute (40 à 75 % attendu)`);
    } else {
      if (pc(justes) < 15 || pc(justes) > 40) sig(`phrases/${r.id}/`, `expert : ${pc(justes)} % de phrases justes (15 à 40 % attendu)`);
      if (pc(plus) < 25) sig(`phrases/${r.id}/`, `expert : ${pc(plus)} % de phrases à plusieurs fautes (25 % au moins)`);
    }
  }
  // Quasi-doublons dans la règle.
  const sacs = phrasesRegle.map((p) => [p, motsDe(p.texte)]);
  for (let i = 0; i < sacs.length; i++) {
    for (let j = i + 1; j < sacs.length; j++) {
      if (quasiDoublon(sacs[i][1], sacs[j][1])) sig(`phrases/${r.id}/ ${sacs[j][0].id}`, `presque identique à ${sacs[i][0].id} : « ${sacs[i][0].texte} »`);
    }
  }
}
if (!filtre.length && existsSync(dossier)) {
  for (const f of readdirSync(dossier)) if (!ids.has(f)) sig(`phrases/${f}`, 'aucune règle de ce nom dans regles.json');
}

console.log(`Chasse aux fautes : ${regles.length} règles, ${total} phrases (${avecFaute} avec faute dont ${multiples} à plusieurs fautes, ${total - avecFaute} justes).`);
console.log(`  Débutant ${parNiveau.debutant} · Intermédiaire ${parNiveau.intermediaire} · Expert ${parNiveau.expert}`);
if (problemes.length) {
  console.log(`✗ ${problemes.length} problème(s) :`);
  for (const p of problemes.slice(0, 120)) console.log(`  - ${p}`);
  if (problemes.length > 120) console.log(`  … et ${problemes.length - 120} de plus`);
  process.exit(1);
}
console.log('✅ 0 problème');
