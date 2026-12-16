import test from 'node:test';
import assert from 'node:assert/strict';
import { MOTIFS, motifValide, texteConfirmationBlocage, messageErreurModeration, MESSAGE_NON_ACTIVE } from './index.js';

test('motifs : liste fermée', () => {
  assert.ok(MOTIFS.length >= 3);
  for (const m of MOTIFS) assert.ok(motifValide(m));
  assert.equal(motifValide('n’importe quoi'), false);
  assert.equal(motifValide(''), false);
});

test('confirmation de blocage : pseudo cité, débloquer possible', () => {
  const t = texteConfirmationBlocage('Léo');
  assert.match(t, /Léo ne pourra plus t’écrire/);
  assert.match(t, /débloquer/);
  assert.match(texteConfirmationBlocage(''), /cette personne/);
});

test('erreurs : SQL absent, réseau, autre', () => {
  assert.equal(messageErreurModeration(null), '');
  assert.equal(messageErreurModeration({ code: 'PGRST202', message: 'Could not find the function' }), MESSAGE_NON_ACTIVE);
  assert.equal(messageErreurModeration({ code: 'PGRST205', message: 'table' }), MESSAGE_NON_ACTIVE);
  assert.match(messageErreurModeration({ message: 'TypeError: Failed to fetch' }), /connexion/);
  assert.match(messageErreurModeration({ message: 'boom' }), /Réessaie/);
});

import { contientGrossierete, masquerGrossieretes } from './index.js';

test('filtre : insultes repérées (majuscules, accents, lettres répétées, expressions)', () => {
  for (const t of ['T’es un CONNARD', 'espèce de connnnnard !', 'quel batard', 'Ta gueule toi', 'fils  de pute', 'va te faire voir', 'what the fuck', 'enculé']) {
    assert.ok(contientGrossierete(t), t);
  }
});

test('filtre : aucun faux positif sur des messages normaux', () => {
  for (const t of [
    'Je connais la réponse', 'C’est contre la règle', 'Le conseil de classe', 'On se retrouve à la console',
    'La conjugaison du verbe', 'Les constantes', 'Une putelle', 'Le conducteur', 'Tu as compris les contes ?',
    'merci beaucoup', 'Je suis débordé', 'Le putois est un animal', 'Mon chien Dickens', 'la shitake', 'Sa maman',
    'Bravo, 20/20 !', 'On révise les fractions ?', 'Je concède', 'Le connétable',
  ]) {
    assert.equal(contientGrossierete(t), false, JSON.stringify(t));
  }
});

test('masquage : seul le mot grossier est remplacé', () => {
  assert.equal(masquerGrossieretes('Salut connard !'), 'Salut ******* !');
  assert.equal(masquerGrossieretes('Bonjour à toi'), 'Bonjour à toi');
  assert.equal(masquerGrossieretes('ferme ta gueule'), '***** ** ******');
  assert.equal(contientGrossierete(masquerGrossieretes('espèce de connnnnard')), false);
});
