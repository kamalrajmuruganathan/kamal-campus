import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jourCourt, resumerVisites, texteEvolution, hauteurBarre, depuis, pingRecent, nomEcran } from './index.js';

test('jour court en français', () => {
  assert.equal(jourCourt('2026-12-08'), 'mar. 8');
  assert.equal(jourCourt('2026-12-06T00:00:00'), 'dim. 6');
  assert.equal(jourCourt(''), '');
});

test('résumé des visites et évolution', () => {
  const v = Array.from({ length: 30 }, (_, i) => ({ jour: `j${i}`, nb: i < 16 ? 0 : i < 23 ? 2 : 3 }));
  const r = resumerVisites(v);
  assert.equal(r.sept, 21);
  assert.equal(r.avant, 14);
  assert.equal(r.trente, 35);
  assert.equal(r.evolution, 50);
  assert.equal(r.max, 3);
  assert.equal(resumerVisites([]).evolution, null);
  assert.equal(resumerVisites(null).trente, 0);
  assert.equal(texteEvolution(50), '+50 %');
  assert.equal(texteEvolution(-10), '−10 %');
  assert.equal(texteEvolution(0), '=');
  assert.equal(texteEvolution(null), '');
});

test('barres, durées, ping', () => {
  assert.equal(hauteurBarre(0, 10), 0);
  assert.equal(hauteurBarre(1, 100), 0.06);
  assert.equal(hauteurBarre(10, 10), 1);
  const now = new Date('2026-12-08T12:00:00Z');
  assert.equal(depuis('2026-12-08T11:59:30Z', now), 'à l’instant');
  assert.equal(depuis('2026-12-08T11:30:00Z', now), 'il y a 30 min');
  assert.equal(depuis('2026-12-08T09:00:00Z', now), 'il y a 3 h');
  assert.equal(depuis('2026-12-05T12:00:00Z', now), 'il y a 3 jours');
  assert.equal(depuis(null, now), 'jamais');
  assert.ok(pingRecent({ vu_le: '2026-12-07T06:17:00Z' }, now));
  assert.ok(!pingRecent({ vu_le: '2026-12-05T06:17:00Z' }, now));
  assert.ok(!pingRecent(null, now));
  assert.equal(nomEcran('Qcm'), 'QCM');
  assert.equal(nomEcran('Inconnu'), 'Inconnu');
});
