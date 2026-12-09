/**
 * Chasse aux fautes : découpage, correction, jugement, parcours adaptatif, synchronisation,
 * et vérification de TOUTES les phrases de orthographe/phrases/.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  decouper, coeur, corriger, juger, localiserFaute, verifierPhrase, PAS_DE_FAUTE, rangNiveau, reglesDuNiveau,
  planDuJour, choisirPhrase, noter, etatVide, statutRegle, xpSerie, resume, fusionnerOrthographe, idsRecents,
  SERIE_MAITRISE, RAPPELS, terminerSerie,
} from './index.js';

const ORTHO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'orthographe');

test('découpage : la ponctuation isolée est collée au mot voisin', () => {
  const m = decouper('« Viens ici ! » dit Léa, puis elle part.');
  assert.deepEqual(m.map((x) => x.coeur), ['Viens', 'ici', 'dit', 'Léa', 'puis', 'elle', 'part']);
  assert.equal(m[0].texte, '« Viens');
  assert.equal(m[1].texte, 'ici ! »');
  assert.equal(coeur("l'école,"), "l'école");
  assert.equal(coeur('aujourd’hui.'), "aujourd'hui");
});

test('correction : un mot, plusieurs mots, suppression, ponctuation conservée', () => {
  assert.equal(corriger({ texte: 'Léo à un vélo.', faute: { mot: 'à', correction: 'a' } }), 'Léo a un vélo.');
  assert.equal(corriger({ texte: 'On a rien vu !', faute: { mot: 'On a', correction: "On n'a" } }), "On n'a rien vu !");
  assert.equal(corriger({ texte: 'Il faut pallier à un manque.', faute: { mot: 'à', correction: '' } }), 'Il faut pallier un manque.');
  assert.equal(corriger({ texte: 'Je préfère plus tôt le thé.', faute: { mot: 'plus tôt', correction: 'plutôt' } }), 'Je préfère plutôt le thé.');
  assert.equal(corriger({ texte: 'le chat dort.', faute: { mot: 'le', correction: 'Le' } }), 'Le chat dort.');
  assert.equal(corriger({ texte: 'Tu viens à la plage ?', faute: null }), 'Tu viens à la plage ?');
});

test('rang : obligatoire quand le mot fautif apparaît plusieurs fois', () => {
  const p = { id: 'a-a-01', texte: 'Il a rendez-vous a midi.', faute: { mot: 'a', correction: 'à' }, explication: 'x' };
  assert.equal(localiserFaute(p), null);
  assert.ok(verifierPhrase(p).some((x) => /plusieurs fois/.test(x)));
  const q = { ...p, faute: { ...p.faute, rang: 3 } };
  assert.deepEqual(localiserFaute(q), { debut: 3, fin: 3 });
  assert.deepEqual(verifierPhrase(q, 'a-a'), []);
  assert.equal(corriger(q), 'Il a rendez-vous à midi.');
});

test('jugement : mot fautif touché, autre mot, « Pas de faute »', () => {
  const p = { texte: 'Je préfère plus tôt le thé.', faute: { mot: 'plus tôt', correction: 'plutôt' } };
  assert.equal(juger(p, 2), true);
  assert.equal(juger(p, 3), true); // les deux mots de « plus tôt »
  assert.equal(juger(p, 1), false);
  assert.equal(juger(p, PAS_DE_FAUTE), false);
  const j = { texte: 'Nous allons à la plage.', faute: null };
  assert.equal(juger(j, PAS_DE_FAUTE), true);
  assert.equal(juger(j, 2), false);
});

test('vérificateur : refuse les phrases mal formées', () => {
  const base = { id: 'a-a-01', texte: 'Léo à un vélo.', faute: { mot: 'à', correction: 'a' }, explication: 'x' };
  assert.deepEqual(verifierPhrase(base, 'a-a'), []);
  assert.ok(verifierPhrase({ ...base, texte: 'Léo à un vélo' }).length);
  assert.ok(verifierPhrase({ ...base, explication: '' }).length);
  assert.ok(verifierPhrase({ ...base, faute: { mot: 'b', correction: 'a' } }).length);
  assert.ok(verifierPhrase({ ...base, faute: { mot: 'à', correction: 'à' } }).length);
  assert.ok(verifierPhrase({ ...base, id: 'x' }).length);
  assert.ok(verifierPhrase(base, 'et-est').length);
});

test('niveaux : voies technologiques = voie générale ; règles des classes précédentes incluses', () => {
  assert.equal(rangNiveau('premiere-techno'), rangNiveau('premiere'));
  const regles = [{ id: 'a', niveau: 'cp' }, { id: 'b', niveau: 'cm1' }, { id: 'c', niveau: 'terminale' }];
  assert.deepEqual(reglesDuNiveau(regles, 'ce2').map((r) => r.id), ['a']);
  assert.deepEqual(reglesDuNiveau(regles, 'troisieme').map((r) => r.id), ['a', 'b']);
  assert.deepEqual(reglesDuNiveau(regles, 'terminale-techno').map((r) => r.id), ['a', 'b', 'c']);
});

// Mini-banque pour le parcours adaptatif.
const REGLES = [
  { id: 'r1', niveau: 'cp' }, { id: 'r2', niveau: 'ce1' }, { id: 'r3', niveau: 'ce1' }, { id: 'r4', niveau: 'ce2' },
];
const PHRASES = Object.fromEntries(REGLES.map((r) => [r.id, Array.from({ length: 6 }, (_, i) => ({
  id: `${r.id}-0${i + 1}`, texte: `Phrase ${i + 1}.`, faute: null, explication: 'x',
}))]));
function alea(graine = 7) { let s = graine; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; }; }

test('maîtrise : après 4 bonnes réponses d\'affilée (et 5 essais), révision dans 3 jours ; une erreur fait tout reprendre', () => {
  let e = etatVide();
  const jour = '2026-12-09';
  e = noter(e, { regleId: 'r1', phraseId: 'r1-01', juste: false, jour, maintenant: 1 });
  for (let i = 0; i < SERIE_MAITRISE; i++) e = noter(e, { regleId: 'r1', phraseId: `r1-0${i + 2}`, juste: true, jour, maintenant: 2 + i });
  assert.equal(e.regles.r1.maitrisee, true);
  assert.equal(e.regles.r1.prochaine, '2026-12-12');
  assert.equal(statutRegle(e, 'r1', jour), 'maitrisee');
  assert.equal(statutRegle(e, 'r1', '2026-12-12'), 'a_revoir');
  // Révision réussie le jour prévu : prochain rappel 7 jours plus tard.
  const e2 = noter(e, { regleId: 'r1', phraseId: 'r1-06', juste: true, jour: '2026-12-12', maintenant: 10 });
  assert.equal(e2.regles.r1.prochaine, '2026-12-19');
  assert.equal(RAPPELS[1], 7);
  // Erreur : la règle redevient « en cours ».
  const e3 = noter(e2, { regleId: 'r1', phraseId: 'r1-01', juste: false, jour: '2026-12-13', maintenant: 11 });
  assert.equal(e3.regles.r1.maitrisee, false);
  assert.equal(statutRegle(e3, 'r1', '2026-12-13'), 'en_cours');
  // 4 réussites sans le minimum d'essais : pas encore maîtrisée.
  let f = etatVide();
  for (let i = 0; i < 4; i++) f = noter(f, { regleId: 'r2', phraseId: `r2-0${i + 1}`, juste: true, jour, maintenant: i });
  assert.equal(f.regles.r2.maitrisee, false);
  assert.equal(e3.reponses, 7);
  // Règle d'une classe précédente : 2 bonnes réponses sans erreur suffisent.
  let g = etatVide();
  g = noter(g, { regleId: 'r1', phraseId: 'r1-01', juste: true, jour, maintenant: 1, rapide: true });
  assert.equal(g.regles.r1.maitrisee, false);
  g = noter(g, { regleId: 'r1', phraseId: 'r1-02', juste: true, jour, maintenant: 2, rapide: true });
  assert.equal(g.regles.r1.maitrisee, true);
  let h = noter(etatVide(), { regleId: 'r1', phraseId: 'r1-01', juste: false, jour, maintenant: 1, rapide: true });
  for (let i = 0; i < 3; i++) h = noter(h, { regleId: 'r1', phraseId: `r1-0${i + 2}`, juste: true, jour, maintenant: 2 + i, rapide: true });
  assert.equal(h.regles.r1.maitrisee, false); // une erreur : retour à la règle normale
  assert.equal(e3.justes, 5);
});

test('parcours : les 3 premières règles non maîtrisées du programme, puis les suivantes ; révisions dues', () => {
  const jour = '2026-12-09';
  let e = etatVide();
  assert.deepEqual(planDuJour(e, REGLES, 'ce2', jour).enCours.map((r) => r.id), ['r1', 'r2', 'r3']);
  for (let i = 0; i < 5; i++) e = noter(e, { regleId: 'r1', phraseId: `r1-0${i + 1}`, juste: true, jour, maintenant: i });
  const plan = planDuJour(e, REGLES, 'ce2', jour);
  assert.deepEqual(plan.enCours.map((r) => r.id), ['r2', 'r3', 'r4']);
  assert.deepEqual(planDuJour(e, REGLES, 'ce2', '2026-12-12').aRevoir.map((r) => r.id), ['r1']);
  // Élève de CP : seulement r1.
  assert.deepEqual(planDuJour(etatVide(), REGLES, 'cp', jour).enCours.map((r) => r.id), ['r1']);
});

test('choix de la phrase : jamais une phrase de la série en cours ; d\'abord les phrases jamais vues', () => {
  const jour = '2026-12-09';
  const a = alea();
  let e = etatVide();
  const serie = [];
  for (let i = 0; i < 18; i++) {
    const p = choisirPhrase({ etat: e, regles: REGLES, phrasesParRegle: PHRASES, niveau: 'ce1', jour, exclure: serie, alea: a });
    assert.ok(p);
    assert.ok(!serie.includes(p.id), `phrase répétée : ${p.id}`);
    assert.ok(/^r[123]-/.test(p.id), `règle hors niveau ou hors plan : ${p.id}`);
    serie.push(p.id);
    e = noter(e, { regleId: p.id.split('-')[0], phraseId: p.id, juste: false, jour, maintenant: i });
  }
  // 18 phrases tirées sur 3 règles × 6 : toutes différentes.
  assert.equal(new Set(serie).size, 18);
  // Règle imposée.
  const p = choisirPhrase({ etat: e, regles: REGLES, phrasesParRegle: PHRASES, niveau: 'ce1', jour, regleId: 'r4', alea: a });
  assert.match(p.id, /^r4-/);
  // Toutes vues : la plus anciennement vue revient.
  const q = choisirPhrase({ etat: e, regles: REGLES, phrasesParRegle: PHRASES, niveau: 'ce1', jour, regleId: 'r1', alea: a });
  assert.match(q.id, /^r1-/);
  // … parmi les 3 phrases de r1 vues il y a le plus longtemps.
  const vuesR1 = idsRecents(e).filter((x) => x.startsWith('r1-'));
  assert.ok(vuesR1.slice(-3).includes(q.id), `${q.id} n'est pas parmi les plus anciennes`);
});

test('choix de la phrase : tout maîtrisé → entretien sur toutes les règles du niveau', () => {
  const jour = '2026-12-09';
  let e = etatVide();
  for (const r of REGLES) for (let i = 0; i < 5; i++) e = noter(e, { regleId: r.id, phraseId: `${r.id}-0${i + 1}`, juste: true, jour, maintenant: i });
  const p = choisirPhrase({ etat: e, regles: REGLES, phrasesParRegle: PHRASES, niveau: 'ce2', jour, alea: alea(3) });
  assert.ok(p);
});

test('XP et résumé', () => {
  assert.equal(xpSerie(10, 10), 25);
  assert.equal(xpSerie(7, 10), 14);
  assert.equal(xpSerie(0, 0), 0);
  let e = etatVide();
  for (let i = 0; i < 5; i++) e = noter(e, { regleId: 'r1', phraseId: `r1-0${i + 1}`, juste: true, jour: '2026-12-09', maintenant: i });
  e = terminerSerie(e, 9);
  assert.equal(e.series, 1);
  assert.deepEqual(resume(e, REGLES, 'ce2', '2026-12-09'), { maitrisees: 1, total: 4, aRevoir: 0, reponses: 5, justes: 5 });
  assert.equal(resume(e, REGLES, 'ce2', '2026-12-12').aRevoir, 1);
});

test('synchronisation : commutative, associative, idempotente, sans perte', () => {
  const A = noter(etatVide(), { regleId: 'r1', phraseId: 'r1-01', juste: true, jour: '2026-12-09', maintenant: 100 });
  const B = noter(noter(etatVide(), { regleId: 'r2', phraseId: 'r2-01', juste: false, jour: '2026-12-09', maintenant: 50 }),
    { regleId: 'r1', phraseId: 'r1-02', juste: false, jour: '2026-12-09', maintenant: 200 });
  const C = noter(etatVide(), { regleId: 'r3', phraseId: 'r3-01', juste: true, jour: '2026-12-09', maintenant: 150 });
  const f = fusionnerOrthographe;
  assert.deepEqual(f(A, B), f(B, A));
  assert.deepEqual(f(f(A, B), C), f(A, f(B, C)));
  assert.deepEqual(f(f(A, B), f(A, B)), f(A, B));
  const ab = f(A, B);
  assert.equal(ab.regles.r1.maj, 200); // la plus récente gagne
  assert.ok(ab.regles.r2);
  assert.deepEqual(idsRecents(ab), ['r1-02', 'r1-01', 'r2-01']);
  assert.equal(f(undefined, A), A);
  assert.equal(f(A, null), A);
  assert.equal(f(null, undefined), undefined);
});

// ─── Les données ─────────────────────────────────────────────────────────────────

test('données : règles et phrases valides (1 000 phrases environ, 40 à 75 % avec une faute par règle)', { skip: !existsSync(join(ORTHO, 'phrases')) }, () => {
  const { regles } = JSON.parse(readFileSync(join(ORTHO, 'regles.json'), 'utf8'));
  assert.ok(regles.length >= 50, `${regles.length} règles`);
  const fichiers = new Set(readdirSync(join(ORTHO, 'phrases')).filter((f) => f.endsWith('.json')));
  const problemes = [];
  const ids = new Set();
  const textes = new Set();
  let total = 0;
  for (const r of regles) {
    if (!fichiers.has(`${r.id}.json`)) { problemes.push(`${r.id} : pas de fichier de phrases`); continue; }
    const { phrases } = JSON.parse(readFileSync(join(ORTHO, 'phrases', `${r.id}.json`), 'utf8'));
    if (phrases.length < 18) problemes.push(`${r.id} : ${phrases.length} phrases`);
    const part = phrases.filter((p) => p.faute).length / phrases.length;
    if (part < 0.4 || part > 0.75) problemes.push(`${r.id} : ${Math.round(part * 100)} % de phrases avec faute`);
    for (const p of phrases) {
      total++;
      for (const pb of verifierPhrase(p, r.id)) problemes.push(`${p.id} : ${pb}`);
      if (ids.has(p.id)) problemes.push(`${p.id} : identifiant en double`);
      ids.add(p.id);
      const t = p.texte.toLowerCase();
      if (textes.has(t)) problemes.push(`${p.id} : phrase en double`);
      textes.add(t);
      // La phrase corrigée ne contient plus la forme fautive à cet endroit, et la bonne réponse est acceptée.
      const pos = localiserFaute(p);
      if (p.faute) assert.equal(juger(p, pos.debut), true, p.id);
      else assert.equal(juger(p, PAS_DE_FAUTE), true, p.id);
    }
  }
  assert.deepEqual(problemes.slice(0, 30), []);
  assert.ok(total >= 990, `${total} phrases seulement`);
});

test('résumé de la carte d\'accueil', async () => {
  const { resumeAccueil } = await import('./index.js');
  assert.deepEqual(resumeAccueil(undefined, '2026-12-09'), { maitrisees: 0, aRevoir: 0 });
  let e = etatVide();
  for (let i = 0; i < 5; i++) e = noter(e, { regleId: 'r1', phraseId: `r1-0${i + 1}`, juste: true, jour: '2026-12-09', maintenant: i });
  assert.deepEqual(resumeAccueil(e, '2026-12-09'), { maitrisees: 1, aRevoir: 0 });
  assert.deepEqual(resumeAccueil(e, '2026-12-12'), { maitrisees: 0, aRevoir: 1 });
});
