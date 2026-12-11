#!/usr/bin/env node
/**
 * Vérificateur de la « Conjugaison éclair » : conjugaison/verbes.json.
 *
 *   node app/scripts/verifier-conjugaison.mjs
 *
 * Contrôles (lib/conjugaison, verifierTables) : structure ; 1er et 2e groupes entièrement recalculés (ç, ge, è, ll / tt,
 * y → i, rectifications de 1990) et comparés aux tables ; pour tous les verbes, conditionnel = futur, imparfait = « nous »
 * du présent, passé simple cohérent, impératif = présent, subjonctif cohérent ; graphies de 1990 sans « î ».
 * Code de sortie 1 s'il y a un problème.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifierTables } from '../lib/conjugaison/index.js';

const FICHIER = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'conjugaison', 'verbes.json');
const tables = JSON.parse(readFileSync(FICHIER, 'utf8'));
const pb = verifierTables(tables);
for (const m of pb) console.log(`✗ ${m}`);
const n = tables.verbes.length;
const formes = tables.verbes.reduce((s, v) => s + Object.values(v.formes).flat().filter((x) => x != null).length, 0);
console.log(pb.length ? `${pb.length} problème(s)` : `✓ ${n} verbes, ${formes} formes simples : 0 problème`);
process.exit(pb.length ? 1 : 0);
