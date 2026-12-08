import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  nettoyerCode, codeValide, emailPlausible, verifierNouveauMotDePasse, traduireErreurRecuperation,
  analyserLienAuth,
} from './index.js';

test('lien de l’e-mail : récupération, lien expiré, adresse ordinaire', () => {
  assert.deepEqual(
    analyserLienAuth('#access_token=abc&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery'),
    { recuperation: true, erreur: '' },
  );
  // Lien de confirmation d'inscription : pas une récupération.
  assert.equal(analyserLienAuth('#access_token=abc&type=signup').recuperation, false);
  assert.equal(analyserLienAuth('#type=recovery').recuperation, false);
  const expire = analyserLienAuth('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  assert.equal(expire.recuperation, false);
  assert.match(expire.erreur, /expiré ou a déjà servi/);
  assert.match(analyserLienAuth('?error=server_error&error_description=Oups').erreur, /ne fonctionne pas/);
  assert.deepEqual(analyserLienAuth(''), { recuperation: false, erreur: '' });
  assert.deepEqual(analyserLienAuth('#/chapitre/abc'), { recuperation: false, erreur: '' });
  assert.equal(analyserLienAuth('#access_token=a%20b&type=recovery').recuperation, true);
});

test('le code collé avec espaces ou tirets est nettoyé', () => {
  assert.equal(nettoyerCode(' 1234 5678 '), '12345678');
  assert.equal(nettoyerCode('123-456'), '123456');
  assert.equal(nettoyerCode('12345678901234'), '1234567890');
  assert.equal(nettoyerCode(null), '');
});

test('un code fait 6 à 10 chiffres', () => {
  assert.ok(codeValide('123456'));
  assert.ok(codeValide('12345678'));
  assert.ok(!codeValide('12345'));
  assert.ok(!codeValide('12a456'));
  assert.ok(!codeValide(''));
});

test('adresse e-mail plausible', () => {
  assert.ok(emailPlausible('eleve@exemple.fr'));
  assert.ok(emailPlausible('  eleve@exemple.fr '));
  assert.ok(!emailPlausible('eleve@exemple'));
  assert.ok(!emailPlausible('eleve exemple.fr'));
});

test('nouveau mot de passe : longueur et confirmation', () => {
  assert.match(verifierNouveauMotDePasse('', ''), /Choisis/);
  assert.match(verifierNouveauMotDePasse('abc', 'abc'), /au moins 6/);
  assert.match(verifierNouveauMotDePasse('abcdef', 'abcdeg'), /pas identiques/);
  assert.equal(verifierNouveauMotDePasse('abcdef', 'abcdef'), '');
});

test('erreurs de Supabase traduites en français', () => {
  assert.match(traduireErreurRecuperation('Token has expired or is invalid'), /Code incorrect ou expiré/);
  assert.match(traduireErreurRecuperation('New password should be different from the old password.'), /différent/);
  assert.match(traduireErreurRecuperation('For security purposes, you can only request this after 42 seconds.'), /attends 42 secondes/);
  assert.match(traduireErreurRecuperation('Email rate limit exceeded'), /Trop de demandes/);
  assert.match(traduireErreurRecuperation('Password should be at least 6 characters.'), /trop faible/);
  assert.match(traduireErreurRecuperation('Failed to fetch'), /réseau/);
  assert.equal(traduireErreurRecuperation('Something unexpected'), '');
  assert.equal(traduireErreurRecuperation(''), '');
});
