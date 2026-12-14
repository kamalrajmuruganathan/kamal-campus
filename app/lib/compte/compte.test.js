import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MOT_CONFIRMATION, MESSAGE_NON_ACTIVE, confirmationValide, fonctionAbsente, messageErreurSuppression,
  cleProgressionLocale,
} from './index.js';

test('la confirmation exige le mot SUPPRIMER (casse et espaces libres)', () => {
  assert.equal(MOT_CONFIRMATION, 'SUPPRIMER');
  assert.equal(confirmationValide('SUPPRIMER'), true);
  assert.equal(confirmationValide('  supprimer '), true);
  assert.equal(confirmationValide('Supprimer'), true);
  assert.equal(confirmationValide('supprime'), false);
  assert.equal(confirmationValide('oui'), false);
  assert.equal(confirmationValide(''), false);
  assert.equal(confirmationValide(null), false);
  assert.equal(confirmationValide(undefined), false);
});

test('fonction absente (SQL pas encore exécuté) : message clair', () => {
  assert.equal(fonctionAbsente({ code: 'PGRST202', message: 'Could not find the function public.supprimer_mon_compte' }), true);
  assert.equal(fonctionAbsente({ code: '42883', message: 'function public.supprimer_mon_compte() does not exist' }), true);
  assert.equal(fonctionAbsente({ code: '', message: 'Could not find the function in the schema cache' }), true);
  assert.equal(fonctionAbsente({ code: '42501', message: 'Connexion nécessaire.' }), false);
  assert.equal(fonctionAbsente(null), false);
  assert.equal(messageErreurSuppression({ code: 'PGRST202', message: 'x' }), MESSAGE_NON_ACTIVE);
});

test('autres erreurs : réseau, session expirée, inconnue', () => {
  assert.match(messageErreurSuppression({ message: 'TypeError: Failed to fetch' }), /Pas de connexion Internet/);
  assert.match(messageErreurSuppression({ message: 'Network request failed' }), /n’a pas été supprimé/);
  assert.match(messageErreurSuppression({ code: '42501', message: 'Connexion nécessaire.' }), /reconnecte-toi/);
  assert.match(messageErreurSuppression({ message: 'JWT expired' }), /session a expiré/);
  assert.match(messageErreurSuppression({ message: 'boum' }), /n’a pas abouti/);
  assert.equal(messageErreurSuppression(null), '');
});

test('la clé locale est celle du stockage de la progression', () => {
  const source = readFileSync(new URL('../../src/progression/stockage.js', import.meta.url), 'utf8');
  const prefixe = /const PREFIXE = '([^']+)'/.exec(source)[1];
  assert.equal(cleProgressionLocale('abc'), `${prefixe}/abc`);
});

test('le SQL efface chaque table liée à un compte, et seulement le compte connecté', () => {
  const sql = readFileSync(new URL('../../../outils/sql/suppression_compte.sql', import.meta.url), 'utf8');
  assert.match(sql, /create or replace function public\.supprimer_mon_compte\(\)/);
  assert.match(sql, /security definer/);
  assert.match(sql, /moi uuid := auth\.uid\(\)/);
  assert.match(sql, /revoke execute on function public\.supprimer_mon_compte\(\) from public, anon/);
  assert.match(sql, /grant execute on function public\.supprimer_mon_compte\(\) to authenticated/);
  // Toutes les tables Kamal Campus qui pointent vers auth.users.
  for (const table of [
    'profils', 'profils_publics', 'amities', 'messages', 'defis', 'defis_participants', 'defis_amis',
    'codes_parents', 'liens_parents', 'essais_codes_parents', 'classes_enseignant', 'membres_classes',
    'devoirs_classes', 'resultats_devoirs', 'essais_codes_classes', 'administrateurs',
  ]) {
    assert.match(sql, new RegExp(`delete from public\\.${table}\\b`), `table oubliée : ${table}`);
  }
  assert.match(sql, /update public\.signalements set user_id = null where user_id = moi/);
  assert.match(sql, /delete from auth\.users where id = moi/);
  // Jamais les tables des autres projets.
  assert.doesNotMatch(sql.replace(/^--.*$/gm, ''), /thaayam_|g304_/);
});
