import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  repartir, composerTest, bilanTest, messageBilan, entreeHistorique, ajouterHistorique,
  NB_QUESTIONS, NE_SAIT_PAS, MAX_HISTORIQUE,
} from './index.js';

const q = (enonce, reponse = 0) => ({ enonce, choix: ['a', 'b', 'c', 'd'], reponse, explication: '' });

test('répartition : 15 chapitres pris sur toute l’année, ou plusieurs questions par chapitre', () => {
  const ids = Array.from({ length: 30 }, (_, i) => `c${i}`);
  const r = repartir(ids);
  assert.equal(r.length, NB_QUESTIONS);
  assert.equal(r[0].id, 'c0');
  assert.equal(r[14].id, 'c28');
  assert.ok(r.every((x) => x.nb === 1));
  const r2 = repartir(['a', 'b', 'c', 'd']);
  assert.deepEqual(r2.map((x) => x.nb), [3, 3, 3, 3]); // 15/4 → 4,4,4,3 plafonné à 3
  assert.deepEqual(repartir(['a', 'b', 'c', 'd', 'e', 'f', 'g']).map((x) => x.nb), [3, 2, 2, 2, 2, 2, 2]);
  assert.deepEqual(repartir([]), []);
  assert.deepEqual(repartir(['a', 'a']).map((x) => x.id), ['a']);
});

test('composition : sans doublon, choix mélangés avec la bonne réponse suivie, reproductible', () => {
  const chapitres = [
    { id: 'c1', questions: [q('Q1', 2), q('Q2'), q('Q3')] },
    { id: 'c2', questions: [q('Q1', 2), q('Q4', 1), { enonce: '', choix: [], reponse: 0 }] },
  ];
  const t1 = composerTest(chapitres, [{ id: 'c1', nb: 2 }, { id: 'c2', nb: 2 }, { id: 'absent', nb: 1 }], 7);
  const t2 = composerTest(chapitres, [{ id: 'c1', nb: 2 }, { id: 'c2', nb: 2 }, { id: 'absent', nb: 1 }], 7);
  assert.deepEqual(t1, t2);
  const enonces = t1.map((x) => x.question.enonce);
  assert.equal(new Set(enonces).size, enonces.length);
  assert.ok(t1.length >= 3 && t1.length <= 4);
  for (const x of t1) {
    const orig = chapitres.flatMap((c) => c.questions).find((o) => o.enonce === x.question.enonce);
    assert.equal(x.question.choix[x.question.reponse], orig.choix[orig.reponse]);
  }
  assert.deepEqual(t1.slice(0, 2).map((x) => x.chapitreId), ['c1', 'c1']);
});

test('bilan : acquis, fragile, à travailler ; priorités dans l’ordre de l’année', () => {
  const questions = [
    { chapitreId: 'c2', question: q('A', 0) },
    { chapitreId: 'c2', question: q('B', 1) },
    { chapitreId: 'c1', question: q('C', 2) },
    { chapitreId: 'c3', question: q('D', 3) },
    { chapitreId: 'c4', question: q('E', 0) },
  ];
  const b = bilanTest(questions, [0, 0, NE_SAIT_PAS, 3, 1], ['c1', 'c2', 'c3', 'c4']);
  assert.equal(b.justes, 2);
  assert.equal(b.total, 5);
  assert.equal(b.pourcentage, 40);
  assert.deepEqual(b.chapitres.map((c) => [c.chapitreId, c.statut]),
    [['c1', 'a_travailler'], ['c2', 'fragile'], ['c3', 'acquis'], ['c4', 'a_travailler']]);
  assert.deepEqual(b.priorites, ['c1', 'c4', 'c2']);
  assert.deepEqual(b.acquis, ['c3']);
  assert.equal(b.chapitres[0].neSaitPas, 1);
  assert.equal(bilanTest([], [], []).pourcentage, 0);
  assert.match(messageBilan(90), /Très bon/);
  assert.match(messageBilan(60), /Bonne base/);
  assert.match(messageBilan(10), /Pas d’inquiétude/);
});

test('historique : plus récent d’abord, sans doublon, limité', () => {
  const bilan = { justes: 3, total: 5, priorites: ['c1'], acquis: ['c2'] };
  let h = [];
  for (let i = 0; i < MAX_HISTORIQUE + 3; i++) {
    h = ajouterHistorique(h, entreeHistorique({ id: `p${i}`, date: `2026-12-${String(i + 1).padStart(2, '0')}`, niveau: 'cinquieme', parcours: 'maths', bilan }));
  }
  assert.equal(h.length, MAX_HISTORIQUE);
  assert.equal(h[0].id, `p${MAX_HISTORIQUE + 2}`);
  h = ajouterHistorique(h, { ...h[3], justes: 5 });
  assert.equal(h.length, MAX_HISTORIQUE);
  assert.equal(h[0].justes, 5);
  assert.equal(h.filter((e) => e.id === h[0].id).length, 1);
});

test('synchronisation entre deux appareils : aucun test de positionnement perdu', async () => {
  const { fusionnerProfils } = await import('../../src/cloud/fusion.js');
  const e = (id, date) => ({ id, date, niveau: 'sixieme', parcours: 'maths', justes: 1, total: 2, priorites: [], acquis: [] });
  const a = { positionnements: [e('p1', '2026-12-01'), e('p3', '2026-12-03')], dernierJourValide: '2026-12-03' };
  const b = { positionnements: [e('p2', '2026-12-02')], dernierJourValide: '2026-12-02' };
  const f = fusionnerProfils(a, b);
  assert.deepEqual(f.positionnements.map((x) => x.id), ['p3', 'p2', 'p1']);
  assert.deepEqual(fusionnerProfils(b, a).positionnements.map((x) => x.id), ['p3', 'p2', 'p1']);
});
