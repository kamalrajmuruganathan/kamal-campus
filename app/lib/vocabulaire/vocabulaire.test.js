import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LANGUES, DIFFICULTES, normaliser, sansAccents, separerArticle, analyserExemple, comparerLangue, comparerFrancais,
  reponsesFrancaises, reponsesLangue, seRecoupent, choisirIntrus, creerQuestion, jugerQuestion, articleExige, tirerType,
  noter, etatVide, estMaitrise, estDu, MAITRISE, xpSerie, terminerSerie, choisirMots, themesDuNiveau, statutTheme,
  themesACharger, fusionnerVocabulaire, resumeAccueil, verifierTheme, choisirLangue, choisirDifficulte, langueDe,
  difficulteDe, MAX_HISTORIQUE, sansPrecision, texteALire,
} from './index.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'vocabulaire');
const graine = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

function toutesLesDonnees() {
  const out = [];
  for (const langue of LANGUES) {
    const d = join(RACINE, langue);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((x) => x.endsWith('.json'))) {
      out.push({ langue, theme: f.replace(/\.json$/, ''), data: JSON.parse(readFileSync(join(d, f), 'utf8')) });
    }
  }
  return out;
}

const mere = { id: 'es-famille-002', niveau: 'debutant', type: 'nom', fr: 'la mère', frAccepte: ['maman'], mot: 'la madre', accepte: ['mamá'], genre: 'f' };
const strasse = { id: 'de-ville-002', niveau: 'debutant', type: 'nom', fr: 'la rue', mot: 'die Straße', genre: 'f' };
const couleur = { id: 'en-couleurs-012', niveau: 'debutant', type: 'nom', fr: 'la couleur', mot: 'colour', accepte: ['color'] };

test('normaliser : majuscules, ponctuation, apostrophes, tirets, contractions anglaises', () => {
  assert.equal(normaliser('¿Cómo te llamas?'), 'cómo te llamas');
  assert.equal(normaliser('L’acqua'), "l'acqua");
  assert.equal(normaliser('twenty-one'), 'twenty one');
  assert.equal(normaliser("What's your name?", 'anglais'), 'what is your name');
  assert.equal(normaliser("I don't know.", 'anglais'), 'i do not know');
  assert.equal(normaliser('la fille (enfant de quelqu’un)'), 'la fille');
  assert.equal(sansAccents('Größe'), 'Grosse');
  assert.deepEqual(separerArticle("l'acqua", 'italien'), { article: "l'", nom: 'acqua' });
  assert.deepEqual(separerArticle('der hund', 'allemand'), { article: 'der', nom: 'hund' });
});

test('espagnol : accents exigés, article exigé seulement si demandé, article faux refusé', () => {
  assert.equal(comparerLangue('la madre', ['la madre', 'mamá'], 'espagnol', { articleExige: true, type: 'nom' }).juste, true);
  assert.equal(comparerLangue('La Madre', ['la madre'], 'espagnol', { articleExige: true, type: 'nom' }).juste, true);
  const sans = comparerLangue('madre', ['la madre'], 'espagnol', { articleExige: true, type: 'nom' });
  assert.equal(sans.juste, false);
  assert.match(sans.message, /article/);
  const facultatif = comparerLangue('madre', ['la madre'], 'espagnol', { articleExige: false, type: 'nom' });
  assert.equal(facultatif.juste, true);
  assert.match(facultatif.remarque, /la madre/);
  const genre = comparerLangue('el madre', ['la madre'], 'espagnol', { articleExige: false, type: 'nom' });
  assert.equal(genre.juste, false);
  assert.match(genre.message, /genre/);
  const accent = comparerLangue('mama', ['la madre', 'mamá'], 'espagnol', { type: 'nom' });
  assert.equal(accent.juste, false);
  assert.match(accent.message, /accents/);
  assert.equal(comparerLangue('mamá', ['la madre', 'mamá'], 'espagnol', { type: 'nom' }).juste, true);
  assert.equal(comparerLangue('Como te llamas', ['¿Cómo te llamas?'], 'espagnol').juste, false);
  assert.equal(comparerLangue('Cómo te llamas', ['¿Cómo te llamas?'], 'espagnol').juste, true);
  assert.equal(comparerLangue('', ['hola'], 'espagnol').juste, false);
});

test('allemand : trémas exigés, « ss » accepté pour « ß » avec rappel, majuscule rappelée', () => {
  const ss = comparerLangue('die Strasse', ['die Straße'], 'allemand', { articleExige: true, type: 'nom' });
  assert.equal(ss.juste, true);
  assert.match(ss.remarque, /ß/);
  assert.equal(comparerLangue('Strasse', ['die Straße'], 'allemand', { articleExige: true, type: 'nom' }).juste, false);
  assert.equal(comparerLangue('gruen', ['grün'], 'allemand').juste, false);
  const gr = comparerLangue('grun', ['grün'], 'allemand');
  assert.equal(gr.juste, false);
  assert.match(gr.message, /accents/);
  const maj = comparerLangue('die straße', ['die Straße'], 'allemand', { articleExige: true, type: 'nom' });
  assert.equal(maj.juste, true);
  assert.match(maj.remarque, /majuscule/);
  assert.equal(comparerLangue('das Straße', ['die Straße'], 'allemand', { type: 'nom' }).juste, false);
});

test('italien : article élidé, accents exigés', () => {
  assert.equal(comparerLangue("l'acqua", ["l'acqua"], 'italien', { articleExige: true, type: 'nom' }).juste, true);
  assert.equal(comparerLangue('l’ acqua', ["l'acqua"], 'italien', { articleExige: true, type: 'nom' }).juste, true);
  assert.equal(comparerLangue('acqua', ["l'acqua"], 'italien', { articleExige: true, type: 'nom' }).juste, false);
  assert.equal(comparerLangue('citta', ['la città'], 'italien', { type: 'nom' }).juste, false);
  assert.equal(comparerLangue('città', ['la città'], 'italien', { type: 'nom' }).juste, true);
});

test('anglais : « to » et article facultatifs, orthographe américaine acceptée, contractions', () => {
  assert.equal(comparerLangue('eat', ['to eat'], 'anglais', { type: 'verbe' }).juste, true);
  assert.equal(comparerLangue('to eat', ['to eat'], 'anglais', { type: 'verbe' }).juste, true);
  assert.equal(comparerLangue('the colour', ['colour', 'color'], 'anglais', { type: 'nom' }).juste, true);
  assert.equal(comparerLangue('color', ['colour', 'color'], 'anglais', { type: 'nom' }).juste, true);
  assert.equal(comparerLangue("What is your name", ["What's your name?"], 'anglais').juste, true);
  assert.equal(comparerLangue('I do not understand.', ["I don't understand."], 'anglais').juste, true);
  assert.equal(comparerLangue('cat', ['dog'], 'anglais', { type: 'nom' }).juste, false);
});

test('français : articles facultatifs, accents oubliés acceptés avec un rappel, précision facultative', () => {
  assert.equal(comparerFrancais('mère', ['la mère', 'maman']).juste, true);
  assert.equal(comparerFrancais('maman', ['la mère', 'maman']).juste, true);
  const acc = comparerFrancais('la mere', ['la mère']);
  assert.equal(acc.juste, true);
  assert.match(acc.remarque, /accents/);
  assert.equal(comparerFrancais('la fille', ['la fille (enfant de quelqu’un)']).juste, true);
  assert.equal(comparerFrancais('lever', ['se lever']).juste, true);
  assert.equal(comparerFrancais('le père', ['la mère']).juste, false);
  assert.equal(sansPrecision('la fille (une enfant)'), 'la fille');
});

test('homonymes : toutes les traductions d’un mot qui se dit pareil sont acceptées', () => {
  const placard = { id: 'x-1', type: 'nom', fr: 'le placard', mot: 'el armario', genre: 'm' };
  const armoire = { id: 'x-2', type: 'nom', fr: "l'armoire", mot: 'el armario', genre: 'm' };
  assert.deepEqual(reponsesFrancaises(placard, [placard, armoire], 'espagnol'), ['le placard', "l'armoire"]);
  const fille1 = { id: 'y-1', type: 'nom', fr: "la fille (enfant de quelqu'un)", mot: 'daughter' };
  const fille2 = { id: 'y-2', type: 'nom', fr: 'la fille (une enfant)', mot: 'girl' };
  assert.deepEqual(reponsesLangue(fille1, [fille1, fille2]), ['daughter', 'girl']);
  assert.equal(seRecoupent(placard, armoire, 'espagnol'), true);
  assert.equal(seRecoupent(mere, strasse, 'espagnol'), false);
});

test('article exigé : noms espagnols, allemands, italiens, aux niveaux Intermédiaire et Expert seulement', () => {
  assert.equal(articleExige(mere, 'espagnol', 'debutant'), false);
  assert.equal(articleExige(mere, 'espagnol', 'intermediaire'), true);
  assert.equal(articleExige(couleur, 'anglais', 'expert'), false);
  const q = creerQuestion(mere, { langue: 'espagnol', difficulte: 'expert', type: 'fr-vers-langue', lot: [mere] });
  assert.match(q.consigne, /avec l’article/);
  assert.equal(jugerQuestion(q, 'madre').juste, false);
  assert.equal(jugerQuestion(q, 'la madre').juste, true);
});

test('questions : QCM à 4 choix sans traduction commune, phrase à trous, sens inverse', () => {
  const donnees = toutesLesDonnees().find((d) => d.langue === 'italien' && d.theme === 'animaux').data.mots;
  const alea = graine(7);
  for (const mot of donnees) {
    const q = creerQuestion(mot, { langue: 'italien', difficulte: 'debutant', type: 'qcm', lot: donnees, alea });
    assert.equal(q.type, 'qcm');
    assert.equal(q.choix.length, 4);
    assert.equal(new Set(q.choix).size, 4, `choix en double : ${q.choix}`);
    assert.equal(jugerQuestion(q, q.bonne).juste, true);
    assert.equal(jugerQuestion(q, (q.bonne + 1) % 4).juste, false);
  }
  const chat = donnees.find((m) => m.mot === 'il gatto');
  const t = creerQuestion(chat, { langue: 'italien', type: 'trous', lot: donnees });
  assert.equal(t.enonce, 'Il ____ dorme.');
  assert.equal(jugerQuestion(t, 'gatto').juste, true);
  assert.equal(texteALire(t, true), 'Il gatto dorme.');
  const inv = creerQuestion(chat, { langue: 'italien', type: 'langue-vers-fr', lot: donnees });
  assert.equal(inv.enonce, 'il gatto');
  assert.equal(jugerQuestion(inv, 'chat').juste, true);
  const intrus = choisirIntrus(chat, donnees, 'italien', graine(3));
  assert.equal(intrus.length, 3);
  // Sans exemple, pas de phrase à trous.
  const sansEx = donnees.find((m) => !m.exemple);
  for (let i = 0; i < 50; i++) assert.notEqual(tirerType(sansEx, 'expert', Math.random), 'trous');
});

test('données : chaque bonne réponse (et chaque phrase à trous) est acceptée par le correcteur', () => {
  let n = 0;
  for (const { langue, data } of toutesLesDonnees()) {
    for (const mot of data.mots) {
      for (const difficulte of DIFFICULTES) {
        const q = creerQuestion(mot, { langue, difficulte, type: 'fr-vers-langue', lot: data.mots });
        assert.equal(jugerQuestion(q, mot.mot).juste, true, `${mot.id} (${difficulte})`);
      }
      const r = creerQuestion(mot, { langue, type: 'langue-vers-fr', lot: data.mots });
      assert.equal(jugerQuestion(r, sansPrecision(mot.fr)).juste, true, mot.id);
      if (mot.exemple) {
        const t = creerQuestion(mot, { langue, type: 'trous', lot: data.mots });
        assert.equal(jugerQuestion(t, analyserExemple(mot.exemple).trou).juste, true, mot.id);
      }
      n++;
    }
  }
  assert.ok(n >= 6000, `${n} mots`);
});

test('données : 0 problème au vérificateur, environ 1 500 mots par langue, les trois niveaux partout', () => {
  const parLangue = {};
  for (const { langue, theme, data } of toutesLesDonnees()) {
    assert.deepEqual(verifierTheme(data, { langue, theme }), [], `${langue}/${theme}`);
    parLangue[langue] = (parLangue[langue] ?? 0) + data.mots.length;
    for (const d of DIFFICULTES) assert.ok(data.mots.some((m) => m.niveau === d), `${langue}/${theme} : ${d}`);
  }
  for (const l of LANGUES) assert.ok(parLangue[l] >= 1400, `${l} : ${parLangue[l]}`);
});

test('vérificateur : repère les erreurs de genre, d’article, d’orthographe américaine et d’exemple', () => {
  const base = { langue: 'espagnol', theme: 't', titre: 'T', classe: 'cp' };
  const pb = (mots, b = base) => verifierTheme({ ...b, mots }, {}).join(' | ');
  assert.match(pb([{ id: 'es-t-001', niveau: 'debutant', type: 'nom', fr: 'la mère', mot: 'madre', genre: 'f' }]), /sans article/);
  assert.match(pb([{ id: 'es-t-001', niveau: 'debutant', type: 'nom', fr: 'la mère', mot: 'el madre', genre: 'f' }]), /a- tonique/);
  assert.match(pb([{ id: 'es-t-001', niveau: 'debutant', type: 'nom', fr: 'le père', mot: 'el padre', genre: 'f', exemple: 'Mi padre.' }]), /astérisques/);
  const en = { ...base, langue: 'anglais' };
  assert.match(pb([{ id: 'en-t-001', niveau: 'debutant', type: 'nom', fr: 'la couleur', mot: 'color' }], en), /américaine/);
  assert.match(pb([{ id: 'en-t-001', niveau: 'debutant', type: 'verbe', fr: 'manger', mot: 'eat' }], en), /to/);
  const de = { ...base, langue: 'allemand' };
  assert.match(pb([{ id: 'de-t-001', niveau: 'debutant', type: 'nom', fr: 'la rue', mot: 'die straße', genre: 'f' }], de), /majuscule/);
  assert.match(pb([{ id: 'de-t-001', niveau: 'debutant', type: 'nom', fr: 'le chien', mot: 'die Hund', genre: 'm' }], de), /incohérent/);
});

test('révision espacée : boîte +1 si juste, retour à 0 sinon, maîtrisé à la boîte 4', () => {
  let e = etatVide();
  const jours = ['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-12', '2026-12-27'];
  for (const [i, jour] of jours.entries()) e = noter(e, { motId: 'm1', juste: true, jour, maintenant: 1000 + i });
  assert.equal(e.mots.m1.b, 5);
  assert.ok(estMaitrise(e.mots.m1));
  assert.equal(e.mots.m1.p, '2027-01-26');
  assert.equal(e.reponses, 5);
  e = noter(e, { motId: 'm1', juste: false, jour: '2027-01-26', maintenant: 2000 });
  assert.equal(e.mots.m1.b, 0);
  assert.equal(e.mots.m1.p, '2027-01-27');
  assert.ok(estDu(e.mots.m1, '2027-01-27'));
  assert.equal(e.justes, 5);
  assert.ok(MAITRISE <= 5);
  const r = resumeAccueil(e, '2027-01-27');
  assert.deepEqual(r, { aRevoir: 1, maitrises: 0 });
});

test('séries : XP, historique limité, langue et niveau choisis', () => {
  assert.equal(xpSerie(10, 10, 'expert'), 45);
  assert.equal(xpSerie(7, 10, 'debutant'), 14);
  assert.equal(xpSerie(0, 0), 0);
  let e = etatVide();
  for (let i = 0; i < 40; i++) e = terminerSerie(e, { langue: 'anglais', theme: 'famille', difficulte: 'debutant', justes: 5, total: 10, points: 10, maintenant: 1_800_000_000_000 + i * 1000 });
  assert.equal(e.series, 40);
  assert.equal(e.historique.length, MAX_HISTORIQUE);
  assert.ok(e.historique[0].date > e.historique[1].date);
  assert.equal(langueDe(e), 'anglais');
  assert.equal(langueDe(choisirLangue(e, 'italien')), 'italien');
  assert.equal(langueDe(choisirLangue(e, 'latin')), 'anglais');
  assert.equal(difficulteDe(choisirDifficulte(e, 'expert')), 'expert');
});

test('choix des mots : mots à revoir d’abord, puis nouveaux, sans doublon', () => {
  const mots = Array.from({ length: 30 }, (_, i) => ({ id: `w${i}` }));
  let e = etatVide();
  for (const id of ['w1', 'w2', 'w3', 'w4', 'w5', 'w6']) e = noter(e, { motId: id, juste: false, jour: '2026-12-01' });
  const choix = choisirMots({ etat: e, mots, jour: '2026-12-10', alea: graine(5) });
  assert.equal(choix.length, 10);
  assert.equal(new Set(choix.map((m) => m.id)).size, 10);
  assert.equal(choix.filter((m) => ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'].includes(m.id)).length, 4);
  assert.equal(choisirMots({ etat: e, mots: mots.slice(0, 3), jour: '2026-12-10' }).length, 3);
});

test('thèmes : ceux de la classe et d’avant ; thèmes à charger ; bilan d’un thème', () => {
  const themes = [
    { id: 'a', classe: 'cp', compte: { debutant: 2 }, ids: { debutant: ['x1', 'x2'] } },
    { id: 'b', classe: 'cinquieme', compte: { debutant: 1 }, ids: { debutant: ['y1'] } },
    { id: 'c', classe: 'terminale', compte: { debutant: 1 }, ids: { debutant: ['z1'] } },
  ];
  assert.deepEqual(themesDuNiveau(themes, 'sixieme').map((t) => t.id), ['a']);
  assert.deepEqual(themesDuNiveau(themes, 'terminale-techno').map((t) => t.id), ['a', 'b', 'c']);
  let e = noter(etatVide(), { motId: 'y1', juste: false, jour: '2026-12-01' });
  const ids = themesACharger({ etat: e, themes, niveau: 'troisieme', jour: '2026-12-05', difficulte: 'debutant', alea: graine(2) });
  assert.equal(ids[0], 'b');
  assert.deepEqual(ids.slice().sort(), ['a', 'b']);
  e = noter(e, { motId: 'x1', juste: true, jour: '2026-12-01' });
  assert.deepEqual(statutTheme(e, themes[0], 'debutant', '2026-12-01'), { total: 2, vus: 1, maitrises: 0, aRevoir: 0 });
});

// ── Synchronisation ─────────────────────────────────────────────────────────
function etatAuHasard(r) {
  const ids = ['en-a-001', 'en-a-002', 'es-b-003', 'de-c-004', 'it-d-005'];
  const mots = {};
  for (const id of ids) if (r() < 0.6) mots[id] = { b: Math.floor(r() * 6), p: `2026-12-${String(1 + Math.floor(r() * 28)).padStart(2, '0')}`, e: Math.floor(r() * 9), j: 0, m: 1000 + Math.floor(r() * 4) };
  const historique = Array.from({ length: Math.floor(r() * 4) }, () => {
    const k = Math.floor(r() * 50);
    return { id: `h${k}`, date: `2026-11-${String(1 + (k % 28)).padStart(2, '0')}T10:00:00.000Z`, langue: 'anglais', justes: k % 11, total: 10, points: k };
  });
  const e = { mots, historique, series: Math.floor(r() * 9), reponses: Math.floor(r() * 90), justes: Math.floor(r() * 40), maj: 1000 + Math.floor(r() * 5) };
  if (r() < 0.5) Object.assign(e, { langue: LANGUES[Math.floor(r() * 4)], langueMaj: Math.floor(r() * 3) });
  if (r() < 0.5) Object.assign(e, { difficulte: DIFFICULTES[Math.floor(r() * 3)], difficulteMaj: Math.floor(r() * 3) });
  return e;
}
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));

test('fusion : idempotente, commutative, associative, sans perte', () => {
  const r = graine(11);
  for (let i = 0; i < 300; i++) {
    const a = etatAuHasard(r);
    const b = etatAuHasard(r);
    const c = etatAuHasard(r);
    assert.equal(canon(fusionnerVocabulaire(a, b)), canon(fusionnerVocabulaire(b, a)), `commutativité ${i}`);
    assert.equal(canon(fusionnerVocabulaire(fusionnerVocabulaire(a, b), c)), canon(fusionnerVocabulaire(a, fusionnerVocabulaire(b, c))), `associativité ${i}`);
    const f = fusionnerVocabulaire(a, b);
    assert.equal(canon(fusionnerVocabulaire(f, b)), canon(f));
    for (const e of [a, b]) {
      for (const id of Object.keys(e.mots)) assert.ok(f.mots[id], `mot ${id} perdu`);
      assert.ok(f.series >= e.series && f.reponses >= e.reponses && f.justes >= e.justes);
    }
  }
  assert.equal(fusionnerVocabulaire(null, undefined), undefined);
  const seul = etatAuHasard(graine(3));
  assert.equal(fusionnerVocabulaire(seul, null), seul);
  assert.doesNotThrow(() => fusionnerVocabulaire({ mots: 'x', historique: 3 }, { mots: [] }));
});
