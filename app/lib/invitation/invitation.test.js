import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  URL_SITE, messageInvitation, lienWhatsApp, lienSms, estIos, retourPartage,
} from './index.js';

test('le message est court, se termine par le lien du site et ne contient aucune donnée personnelle', () => {
  const m = messageInvitation();
  assert.equal(URL_SITE, 'https://kamalrajmuruganathan.github.io/kamal-campus/');
  assert.ok(m.endsWith(` ${URL_SITE}`), 'le lien est à la fin, précédé d’une espace');
  assert.equal(m.split(URL_SITE).length, 2, 'le lien n’apparaît qu’une fois');
  assert.ok(m.length <= 200, `message trop long pour un SMS confortable : ${m.length} caractères`);
  assert.match(m, /Kamal Campus/);
  assert.match(m, /gratuit/);
  assert.doesNotMatch(m, /undefined|null|\$\{/);
});

test('le message est en français correct (accents, apostrophe, ponctuation)', () => {
  const m = messageInvitation();
  assert.equal(
    m,
    'Je révise avec Kamal Campus : cours, QCM et exercices corrigés, du CP à la Terminale. '
      + 'C’est gratuit et sans pub. Viens réviser avec moi : '
      + URL_SITE,
  );
  assert.doesNotMatch(m, / {2}/, 'pas de double espace');
  assert.doesNotMatch(m, /\s[,.]/, 'pas d’espace avant une virgule ou un point');
  assert.doesNotMatch(m.replace(URL_SITE, ''), /[^\s]:/, 'une espace avant les deux-points');
  assert.doesNotMatch(m, /\bpromo|offert|meilleure appli/i, 'aucune promesse commerciale');
});

test('un autre lien peut remplacer celui du site', () => {
  assert.ok(messageInvitation('https://exemple.test/').endsWith(' https://exemple.test/'));
});

test('lien WhatsApp : wa.me avec le message encodé, et décodable à l’identique', () => {
  const m = messageInvitation();
  const l = lienWhatsApp(m);
  assert.ok(l.startsWith('https://wa.me/?text='));
  assert.doesNotMatch(l.slice('https://wa.me/?text='.length), /[\s:/?&’]/, 'tout est encodé');
  assert.equal(decodeURIComponent(new URL(l).searchParams.get('text')), m);
  assert.equal(new URL(l).searchParams.get('text'), m);
  assert.equal(lienWhatsApp(), l, 'message par défaut');
});

test('lien SMS : « sms:?body= » (Android) et « sms:&body= » (iPhone)', () => {
  const m = messageInvitation();
  assert.ok(lienSms(m).startsWith('sms:?body='));
  assert.ok(lienSms(m, { ios: true }).startsWith('sms:&body='));
  assert.equal(decodeURIComponent(lienSms(m).slice('sms:?body='.length)), m);
  assert.equal(decodeURIComponent(lienSms(m, { ios: true }).slice('sms:&body='.length)), m);
  assert.doesNotMatch(lienSms(m).slice('sms:?body='.length), /[\s&?#]/);
});

test('détection de l’iPhone', () => {
  assert.ok(estIos('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'));
  assert.ok(estIos('Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)'));
  assert.ok(!estIos('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'));
  assert.ok(!estIos('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'));
  assert.ok(!estIos());
});

test('messages après le partage', () => {
  assert.match(retourPartage('partage'), /^✅ Merci/);
  assert.match(retourPartage('copie'), /^✅ Message copié/);
  assert.equal(retourPartage('annule'), '');
  assert.match(retourPartage(null), /sélectionne le message/);
});
