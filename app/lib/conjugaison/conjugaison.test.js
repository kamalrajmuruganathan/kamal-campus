/**
 * Conjugaison éclair : tables (vérification complète de conjugaison/verbes.json, 1er et 2e groupes recalculés),
 * correction des réponses, programme par classe, tirage des questions, progression et synchronisation.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  verifierTables, conjuguerPremierGroupe, conjuguerDeuxiemeGroupe, reponsesAcceptees, corriger, tirerQuestion,
  questionValide, etapeDuTemps, tempsDuNiveau, verbesDuNiveau, personnesPossibles, sujetsPossibles, TEMPS, SUJETS,
  noter, terminerSerie, fusionnerConjugaison, etatVide, xpSerie, statutTemps, resumeAccueil, resume, choisirDifficulte,
  difficulteDe, invite, normaliserSaisie, tableauDuTemps, formaterDuree, accorderParticipe, questionDeCle, cleQuestion,
  NIVEAUX, DIFFICULTES, MAX_REVOIR,
} from './index.js';

const ICI = dirname(fileURLToPath(import.meta.url));
const TABLES = JSON.parse(readFileSync(join(ICI, '..', '..', '..', 'conjugaison', 'verbes.json'), 'utf8'));
const copie = () => JSON.parse(JSON.stringify(TABLES));
const verbe = (t, inf) => t.verbes.find((v) => v.infinitif === inf);

function rng(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Tables ──────────────────────────────────────────────────────────────────

test('conjugaison/verbes.json : 0 problème (structure, 1er et 2e groupes recalculés, cohérence des irréguliers)', () => {
  assert.deepEqual(verifierTables(TABLES), []);
  assert.ok(TABLES.verbes.length >= 150, `${TABLES.verbes.length} verbes`);
});

test('les verbes irréguliers courants sont tous là', () => {
  const tous = new Set(TABLES.verbes.map((v) => v.infinitif));
  for (const v of ['être', 'avoir', 'aller', 'faire', 'dire', 'venir', 'pouvoir', 'voir', 'vouloir', 'prendre', 'devoir',
    'savoir', 'mettre', 'tenir', 'partir', 'sortir', 'lire', 'écrire', 'boire', 'croire', 'courir', 'connaître', 'vivre',
    'suivre', 'ouvrir', 'offrir', 'recevoir', 'rire', 'dormir', 'naître', 'mourir', 'falloir', 'pleuvoir', 'valoir',
    'peindre', 'craindre', 'joindre', 'résoudre', 'vaincre', 'acquérir', 'fuir', 'cueillir', 'bouillir', 'coudre',
    'conclure', 'plaire', 'se taire', 's\'asseoir', 'haïr', 'envoyer', 'conduire', 'battre', 'interrompre']) {
    assert.ok(tous.has(v), `verbe absent : ${v}`);
  }
});

test('le vérificateur repère une faute dans un verbe régulier, une graphie de 1990 oubliée, une incohérence d’irrégulier', () => {
  const casser = (inf, temps, p, valeur) => { const t = copie(); verbe(t, inf).formes[temps][p] = valeur; return verifierTables(t); };
  assert.ok(casser('chanter', 'present', 1, 'chante').some((m) => /chanter — present\[1\]/.test(m)));
  assert.ok(casser('finir', 'passe-simple', 3, 'finimes').length > 0);
  assert.ok(casser('commencer', 'imparfait', 0, 'commencais').length > 0);
  assert.ok(casser('appeler', 'futur', 0, 'appèlerai').length > 0); // appeler double toujours
  assert.ok(casser('renouveler', 'present', 0, 'renouvelle').length > 0); // « renouvèle » (1990) oublié
  assert.ok(casser('préférer', 'futur', 0, 'préférerai').length > 0); // « préfèrerai » (1990) oublié
  assert.ok(casser('connaître', 'present', 2, 'connaît').length > 0); // « connait » (1990) oublié
  assert.ok(casser('venir', 'conditionnel', 0, 'viendrai').length > 0);
  assert.ok(casser('faire', 'imparfait', 1, 'fesais').length > 0);
  assert.ok(casser('prendre', 'passe-simple', 3, 'prenâmes').length > 0);
  assert.ok(casser('ouvrir', 'imperatif', 1, 'ouvres').length > 0);
  assert.ok(casser('vouloir', 'subjonctif', 5, 'veulent').length > 0);
  assert.ok(casser('aimer', 'present', 0, 'Aime').length > 0);
  assert.ok(casser('pleuvoir', 'present', 0, 'pleus').length > 0); // impersonnel : « il » seulement
  const t = copie(); verbe(t, 'aimer').participe = 'aimée';
  assert.ok(verifierTables(t).length > 0);
});

test('1er groupe recalculé : orthographe des radicaux et rectifications de 1990', () => {
  const f = (inf, temps, p) => conjuguerPremierGroupe(inf).formes[temps][p];
  assert.deepEqual(f('manger', 'present', 3), ['mangeons']);
  assert.deepEqual(f('manger', 'imparfait', 3), ['mangions']);
  assert.deepEqual(f('commencer', 'passe-simple', 2), ['commença']);
  assert.deepEqual(f('commencer', 'passe-simple', 5), ['commencèrent']);
  assert.deepEqual(f('appeler', 'present', 0), ['appelle']);
  assert.deepEqual(f('jeter', 'futur', 3), ['jetterons']);
  assert.deepEqual(f('acheter', 'present', 0), ['achète']);
  assert.deepEqual(f('lever', 'futur', 0), ['lèverai']);
  assert.deepEqual(f('ruisseler', 'present', 2), ['ruisselle', 'ruissèle']);
  assert.deepEqual(f('feuilleter', 'present', 5), ['feuillettent', 'feuillètent']);
  assert.deepEqual(f('préférer', 'present', 0), ['préfère']);
  assert.deepEqual(f('préférer', 'present', 3), ['préférons']);
  assert.deepEqual(f('préférer', 'futur', 0), ['préférerai', 'préfèrerai']);
  assert.deepEqual(f('sécher', 'conditionnel', 2), ['sécherait', 'sècherait']);
  assert.deepEqual(f('payer', 'present', 0), ['paie', 'paye']);
  assert.deepEqual(f('nettoyer', 'futur', 0), ['nettoierai']);
  assert.deepEqual(f('envoyer', 'futur', 0), ['enverrai']);
  assert.deepEqual(f('envoyer', 'present', 5), ['envoient']);
  assert.deepEqual(f('créer', 'present', 2), ['crée']);
  assert.equal(conjuguerPremierGroupe('créer').participe, 'créé');
  assert.deepEqual(f('étudier', 'imparfait', 3), ['étudiions']);
  assert.deepEqual(f('penser', 'present', 0), ['pense']); // pas « pènse »
  assert.deepEqual(conjuguerDeuxiemeGroupe('haïr').formes.present[0], ['hais']);
  assert.deepEqual(conjuguerDeuxiemeGroupe('haïr').formes['passe-simple'][3], ['haïmes']);
  assert.deepEqual(conjuguerDeuxiemeGroupe('finir').formes.subjonctif[3], ['finissions']);
});

// ── Correction ──────────────────────────────────────────────────────────────

const juste = (q, s) => corriger(TABLES, q, s).juste;

test('élision, pronom tapé ou non, apostrophes, majuscules, ponctuation', () => {
  const q = { verbe: 'aimer', temps: 'present', personne: 0, sujet: 0 };
  assert.equal(reponsesAcceptees(TABLES, q).attendue, 'j’aime');
  for (const s of ["j'aime", 'j’aime', 'aime', 'J’aime.', "  j' aime ", 'AIME !']) assert.equal(juste(q, s), true, s);
  assert.equal(juste(q, 'je aime'), false);
  assert.match(corriger(TABLES, q, 'je aime').indice, /j’/);
  assert.equal(juste({ verbe: 'habiter', temps: 'futur', personne: 0, sujet: 0 }, "j'habiterai"), true);
  // h aspiré : pas d'élision.
  const h = { verbe: 'haïr', temps: 'present', personne: 0, sujet: 0 };
  assert.equal(reponsesAcceptees(TABLES, h).attendue, 'je hais');
  assert.equal(juste(h, 'je hais'), true);
  assert.equal(juste(h, "j'hais"), false);
});

test('accents exigés, avec un indice', () => {
  const q = { verbe: 'être', temps: 'imparfait', personne: 3, sujet: 0 };
  assert.equal(juste(q, 'nous étions'), true);
  assert.equal(juste(q, 'nous etions'), false);
  assert.match(corriger(TABLES, q, 'etions').indice, /accents/);
  assert.equal(juste({ verbe: 'pouvoir', temps: 'passe-simple', personne: 3, sujet: 0 }, 'pumes'), false);
});

test('sujet nommé : sujet affiché, pronom de même genre, ou verbe seul ; « œ » = « oe »', () => {
  const q = { verbe: 'chanter', temps: 'futur', personne: 2, sujet: SUJETS[2].findIndex((s) => s.texte === 'ma sœur') };
  for (const s of ['ma sœur chantera', 'ma soeur chantera', 'elle chantera', 'chantera']) assert.equal(juste(q, s), true, s);
  assert.equal(juste(q, 'il chantera'), false);
});

test('passé composé avec être : accord exigé selon le sujet ; je/tu/nous/vous : les deux accords acceptés', () => {
  const s = (p, texte) => SUJETS[p].findIndex((x) => x.texte === texte);
  const lea = { verbe: 'aller', temps: 'passe-compose', personne: 2, sujet: s(2, 'Léa') };
  assert.equal(juste(lea, 'Léa est allée'), true);
  assert.equal(juste(lea, 'est allée'), true);
  assert.equal(juste(lea, 'est allé'), false);
  assert.match(corriger(TABLES, lea, 'est allé').indice, /s’accorde/);
  assert.match(corriger(TABLES, lea, 'a allé').indice, /auxiliaire « être »/);
  const mixte = { verbe: 'partir', temps: 'passe-compose', personne: 5, sujet: s(5, 'Tom et Léa') };
  assert.equal(juste(mixte, 'sont partis'), true);
  assert.equal(juste(mixte, 'sont parties'), false);
  const filles = { verbe: 'naître', temps: 'plus-que-parfait', personne: 5, sujet: s(5, 'les filles') };
  assert.equal(juste(filles, 'étaient nées'), true);
  const je = { verbe: 'tomber', temps: 'passe-compose', personne: 0, sujet: 0 };
  assert.equal(juste(je, 'je suis tombé'), true);
  assert.equal(juste(je, 'je suis tombée'), true);
  assert.equal(juste(je, 'je suis tombés'), false);
  const vous = { verbe: 'venir', temps: 'passe-compose', personne: 4, sujet: 0 };
  for (const x of ['êtes venu', 'êtes venue', 'êtes venus', 'êtes venues']) assert.equal(juste(vous, x), true, x);
  const nous = { verbe: 'arriver', temps: 'futur-anterieur', personne: 3, sujet: 0 };
  assert.equal(juste(nous, 'nous serons arrivés'), true);
  assert.equal(juste(nous, 'nous serons arrivées'), true);
  assert.equal(juste(nous, 'nous serons arrivé'), false);
  // « on » n'est jamais proposé avec être à un temps composé (accord incertain).
  assert.ok(!sujetsPossibles(verbe(TABLES, 'aller'), 'passe-compose', 2).includes(s(2, 'on')));
  assert.ok(sujetsPossibles(verbe(TABLES, 'aller'), 'present', 2).includes(s(2, 'on')));
  // Verbe de mouvement : avoir refusé sans complément, avec une explication.
  const sortir = { verbe: 'sortir', temps: 'passe-compose', personne: 2, sujet: s(2, 'Tom') };
  assert.equal(juste(sortir, 'Tom est sorti'), true);
  assert.match(corriger(TABLES, sortir, 'a sorti').indice, /complément d’objet/);
  // Participes en -s et -t.
  assert.equal(accorderParticipe('assis', 'f', true), 'assises');
  assert.equal(accorderParticipe('mort', 'm', true), 'morts');
});

test('verbes pronominaux : pronom réfléchi, élision, accord', () => {
  const q = { verbe: "s'habiller", temps: 'present', personne: 0, sujet: 0 };
  assert.equal(reponsesAcceptees(TABLES, q).attendue, 'je m’habille');
  assert.equal(juste(q, 'je m’habille'), true);
  assert.equal(juste(q, 'm’habille'), true);
  assert.equal(juste(q, 'je habille'), false);
  assert.match(corriger(TABLES, q, 'habille').indice, /pronom réfléchi/);
  const pc = { verbe: 's\'asseoir', temps: 'passe-compose', personne: 2, sujet: SUJETS[2].findIndex((x) => x.texte === 'Nina') };
  assert.equal(reponsesAcceptees(TABLES, pc).attendue, 'Nina s’est assise');
  assert.equal(juste(pc, 's’est assise'), true);
  assert.equal(juste(pc, 'Nina s’est assis'), false);
  assert.equal(juste({ verbe: 's\'asseoir', temps: 'present', personne: 0, sujet: 0 }, 'je m’assois'), true);
  assert.equal(juste({ verbe: 's\'asseoir', temps: 'present', personne: 0, sujet: 0 }, 'je m’assieds'), true);
  assert.equal(juste({ verbe: 'se taire', temps: 'passe-compose', personne: 5, sujet: 1 }, 'elles se sont tues'), true);
  assert.equal(reponsesAcceptees(TABLES, { verbe: 'se lever', temps: 'futur', personne: 3, sujet: 0 }).attendue, 'nous nous lèverons');
  // Pas d'impératif pour les pronominaux.
  assert.deepEqual(personnesPossibles(TABLES, verbe(TABLES, 'se laver'), 'imperatif'), []);
});

test('subjonctif : « que » / « qu’ » facultatif ; impératif : sans sujet', () => {
  const q = { verbe: 'finir', temps: 'subjonctif', personne: 5, sujet: 0 };
  assert.equal(invite(q), 'qu’ils');
  assert.equal(reponsesAcceptees(TABLES, q).attendue, 'qu’ils finissent');
  for (const s of ["qu'ils finissent", 'ils finissent', 'finissent']) assert.equal(juste(q, s), true, s);
  assert.equal(juste(q, 'que ils finissent'), false);
  const i = { verbe: 'aller', temps: 'imperatif', personne: 1, sujet: 0 };
  assert.equal(reponsesAcceptees(TABLES, i).attendue, 'va');
  assert.equal(juste(i, 'va !'), true);
  assert.equal(juste(i, 'vas'), false);
  assert.equal(juste({ verbe: 'ouvrir', temps: 'imperatif', personne: 1, sujet: 0 }, 'ouvre'), true);
  assert.equal(juste({ verbe: 'être', temps: 'imperatif', personne: 3, sujet: 0 }, 'soyons'), true);
});

test('graphies multiples : rectifications de 1990 et doubles formes acceptées', () => {
  const s = (inf, temps, p, rep) => juste({ verbe: inf, temps, personne: p, sujet: 0 }, rep);
  assert.equal(s('ruisseler', 'present', 2, 'il ruisselle'), true);
  assert.equal(s('ruisseler', 'present', 2, 'il ruissèle'), true);
  assert.equal(s('préférer', 'futur', 0, 'je préférerai'), true);
  assert.equal(s('préférer', 'futur', 0, 'je préfèrerai'), true);
  assert.equal(s('connaître', 'present', 2, 'il connaît'), true);
  assert.equal(s('connaître', 'present', 2, 'il connait'), true);
  assert.equal(s('connaître', 'passe-simple', 3, 'nous connumes'), false); // le circonflexe des terminaisons reste
  assert.equal(s('payer', 'present', 5, 'ils paient'), true);
  assert.equal(s('payer', 'present', 5, 'ils payent'), true);
  assert.equal(s('appeler', 'present', 0, "j'appèle"), false);
  const r = reponsesAcceptees(TABLES, { verbe: 'renouveler', temps: 'present', personne: 0, sujet: 0 });
  assert.equal(r.attendue, 'je renouvelle');
  assert.deepEqual(r.autres, ['je renouvèle']);
});

test('indices : autre temps, autre personne', () => {
  const q = { verbe: 'prendre', temps: 'passe-simple', personne: 2, sujet: 0 };
  assert.match(corriger(TABLES, q, 'il prenait').indice, /l’imparfait de l’indicatif ; on demandait le passé simple/);
  assert.match(corriger(TABLES, { verbe: 'finir', temps: 'present', personne: 3, sujet: 0 }, 'finissez').indice, /« vous »/);
  assert.match(corriger(TABLES, q, '').indice, /rien écrit/);
});

test('chaque réponse affichée (et chaque autre graphie) est acceptée, pour toutes les questions possibles', () => {
  let n = 0;
  for (const v of TABLES.verbes) {
    for (const t of TEMPS) {
      for (const p of personnesPossibles(TABLES, v, t.id)) {
        const sujets = sujetsPossibles(v, t.id, p);
        for (const s of [sujets[0], sujets[sujets.length - 1]]) {
          const q = { verbe: v.infinitif, temps: t.id, personne: p, sujet: s };
          const r = reponsesAcceptees(TABLES, q);
          assert.ok(r.attendue, `${cleQuestion(q)} sans réponse`);
          for (const x of [r.attendue, ...r.autres]) assert.equal(juste(q, x), true, `${cleQuestion(q)} : « ${x} » refusé`);
          assert.ok(!/undefined|null/.test(r.attendue));
          n++;
        }
      }
    }
  }
  assert.ok(n > 15000, `${n} questions`);
});

test('tableau d’un temps : six personnes (une pour un verbe impersonnel)', () => {
  assert.equal(tableauDuTemps(TABLES, 'chanter', 'present').length, 6);
  assert.equal(tableauDuTemps(TABLES, 'chanter', 'imperatif').length, 3);
  assert.deepEqual(tableauDuTemps(TABLES, 'falloir', 'futur-anterieur'), [{ personne: 2, texte: 'il aura fallu' }]);
  assert.equal(normaliserSaisie('  Que   J’AIE ! '), "que j'aie");
});

// ── Programme ───────────────────────────────────────────────────────────────

test('programme : CE1 = présent d’être, d’avoir et des verbes en -er', () => {
  assert.deepEqual(tempsDuNiveau('ce1').map((t) => t.id), ['present']);
  for (const v of verbesDuNiveau(TABLES, 'ce1')) assert.ok(v.groupe === 0 || v.groupe === 1, v.infinitif);
  assert.deepEqual(tempsDuNiveau('cp'), []);
  assert.deepEqual(tempsDuNiveau('ce2').map((t) => t.id), ['present', 'imparfait', 'futur', 'passe-compose']);
});

test('programme : passé simple aux 3es personnes en CM, à toutes les personnes à partir de la 5e ; subjonctif en 5e', () => {
  assert.deepEqual(etapeDuTemps('passe-simple', 'cm1').personnes, [2, 5]);
  assert.deepEqual(etapeDuTemps('passe-simple', 'cm1').groupes, [0, 1]);
  assert.equal(etapeDuTemps('passe-simple', 'cm2').groupes, undefined);
  assert.equal(etapeDuTemps('passe-simple', 'cinquieme').personnes, undefined);
  assert.equal(etapeDuTemps('subjonctif', 'sixieme'), null);
  assert.ok(etapeDuTemps('subjonctif', 'cinquieme'));
  assert.ok(etapeDuTemps('conditionnel-passe', 'premiere-techno'));
  assert.equal(tempsDuNiveau('terminale').length, TEMPS.length);
  assert.ok(!questionValide(TABLES, { verbe: 'prendre', temps: 'passe-simple', personne: 2, sujet: 0 }, 'cm1'));
  assert.ok(questionValide(TABLES, { verbe: 'chanter', temps: 'passe-simple', personne: 2, sujet: 0 }, 'cm1'));
  assert.ok(!questionValide(TABLES, { verbe: 'chanter', temps: 'passe-simple', personne: 0, sujet: 0 }, 'cm2'));
  assert.ok(questionValide(TABLES, { verbe: 'chanter', temps: 'passe-simple', personne: 0, sujet: 0 }, 'cinquieme'));
});

test('tirage : questions toujours au programme de la classe et du niveau choisi, sans répétition dans une série', () => {
  const alea = rng(42);
  for (const niveau of NIVEAUX.slice(1)) {
    for (const d of DIFFICULTES) {
      for (let s = 0; s < 6; s++) {
        const vues = [];
        for (let i = 0; i < 10; i++) {
          const q = tirerQuestion({ tables: TABLES, niveau, difficulte: d, exclure: vues, alea });
          assert.ok(q, `${niveau} ${d} : aucune question`);
          assert.ok(questionValide(TABLES, q, niveau), `${niveau} ${d} : ${q.cle} hors programme`);
          assert.ok(!vues.includes(q.cle), `${q.cle} répété`);
          const v = verbe(TABLES, q.verbe);
          if (d === 'debutant') {
            assert.equal(v.difficulte, 1, `${q.cle} trop difficile pour Débutant`);
            assert.ok(TEMPS.find((t) => t.id === q.temps).rang <= 2);
          }
          if (d === 'intermediaire') assert.ok(v.difficulte <= 2);
          vues.push(q.cle);
        }
      }
    }
  }
  assert.equal(tirerQuestion({ tables: TABLES, niveau: 'cp', difficulte: 'debutant' }), null);
});

test('tirage : temps imposé, et révision des questions ratées', () => {
  const alea = rng(3);
  for (let i = 0; i < 20; i++) assert.equal(tirerQuestion({ tables: TABLES, niveau: 'cm2', difficulte: 'expert', tempsId: 'conditionnel', alea }).temps, 'conditionnel');
  let e = etatVide();
  const cle = 'venir|futur|1|0';
  e = noter(e, { cle, temps: 'futur', juste: false, maintenant: 1 });
  let revues = 0;
  for (let i = 0; i < 200; i++) if (tirerQuestion({ tables: TABLES, niveau: 'ce2', difficulte: 'intermediaire', etat: e, alea }).cle === cle) revues++;
  assert.ok(revues > 20, `${revues}`);
  // Question ratée hors programme du niveau choisi (verbe trop difficile) : pas reposée.
  assert.equal([...Array(100)].filter(() => tirerQuestion({ tables: TABLES, niveau: 'ce2', difficulte: 'debutant', etat: e, alea }).cle === cle).length, 0);
  assert.deepEqual(questionDeCle(cle), { verbe: 'venir', temps: 'futur', personne: 1, sujet: 0, cle });
});

// ── Progression et synchronisation ──────────────────────────────────────────

test('progression : réponses, temps maîtrisé, questions à revoir, record du chrono, XP', () => {
  let e = etatVide();
  for (let i = 0; i < 8; i++) e = noter(e, { cle: `aimer|present|${i % 6}|0`, temps: 'present', juste: true, maintenant: 10 + i });
  assert.equal(statutTemps(e, 'present'), 'maitrise');
  assert.equal(statutTemps(e, 'futur'), 'nouveau');
  e = noter(e, { cle: 'aimer|futur|0|0', temps: 'futur', juste: false, maintenant: 30 });
  assert.equal(resumeAccueil(e).aRevoir, 1);
  e = noter(e, { cle: 'aimer|futur|0|0', temps: 'futur', juste: true, maintenant: 31 });
  assert.equal(resumeAccueil(e).aRevoir, 0);
  assert.equal(resume(e, 'ce2').total, 4);
  assert.equal(e.reponses, 10);
  let r = terminerSerie(e, { justes: 10, total: 10, difficulte: 'expert', chronoMs: 60_000, maintenant: 40 });
  assert.equal(r.record, true);
  assert.equal(r.etat.chronos.expert, 60_000);
  r = terminerSerie(r.etat, { justes: 10, total: 10, difficulte: 'expert', chronoMs: 70_000, maintenant: 41 });
  assert.equal(r.record, false);
  assert.equal(r.etat.chronos.expert, 60_000);
  r = terminerSerie(r.etat, { justes: 9, total: 10, difficulte: 'expert', chronoMs: 30_000, maintenant: 42 });
  assert.equal(r.etat.chronos.expert, 60_000); // une erreur : pas de record
  assert.equal(r.etat.series, 3);
  assert.equal(xpSerie(10, 10, 'debutant'), 25);
  assert.equal(xpSerie(7, 10, 'expert'), 28);
  assert.equal(xpSerie(0, 0), 0);
  assert.equal(difficulteDe(choisirDifficulte(e, 'intermediaire', 50)), 'intermediaire');
  assert.equal(difficulteDe(choisirDifficulte(e, 'nimporte', 50)), 'debutant');
  assert.equal(formaterDuree(65_000), '1 min 05 s');
  assert.equal(formaterDuree(9_400), '9 s');
});

test('questions à revoir : au plus MAX_REVOIR, les plus récentes', () => {
  let e = etatVide();
  for (let i = 0; i < MAX_REVOIR + 30; i++) e = noter(e, { cle: `aimer|present|0|${i}`, temps: 'present', juste: false, maintenant: i });
  assert.equal(Object.keys(e.revoir).length, MAX_REVOIR);
  assert.ok(e.revoir[`aimer|present|0|${MAX_REVOIR + 29}`]);
  assert.ok(!e.revoir['aimer|present|0|0']);
});

/** État au hasard (pour les propriétés de la fusion). */
function etatAuHasard(r) {
  let e = r() < 0.2 ? undefined : etatVide();
  if (!e) return e;
  const cles = ['aimer|present|0|0', 'venir|futur|1|0', 'finir|imparfait|2|3', 'aller|passe-compose|5|2'];
  let t = 1000 + Math.floor(r() * 10); // instants croissants sur un appareil (comme Date.now())
  for (let i = 0; i < Math.floor(r() * 12); i++) {
    const cle = cles[Math.floor(r() * cles.length)];
    t += 1 + Math.floor(r() * 3);
    e = noter(e, { cle, temps: cle.split('|')[1], juste: r() < 0.6, maintenant: t });
  }
  if (r() < 0.5) e = terminerSerie(e, { justes: 10, total: 10, difficulte: DIFFICULTES[Math.floor(r() * 3)], chronoMs: 30_000 + Math.floor(r() * 5) * 1000, maintenant: 2000 }).etat;
  if (r() < 0.5) e = choisirDifficulte(e, DIFFICULTES[Math.floor(r() * 3)], 3000 + Math.floor(r() * 3));
  return e;
}
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));

test('synchronisation : commutative, associative, idempotente, sans perte de compteur', () => {
  const r = rng(7);
  for (let i = 0; i < 300; i++) {
    const [a, b, c] = [etatAuHasard(r), etatAuHasard(r), etatAuHasard(r)];
    assert.equal(canon(fusionnerConjugaison(a, b)), canon(fusionnerConjugaison(b, a)), `tirage ${i}`);
    assert.equal(canon(fusionnerConjugaison(fusionnerConjugaison(a, b), c)), canon(fusionnerConjugaison(a, fusionnerConjugaison(b, c))), `tirage ${i}`);
    const f = fusionnerConjugaison(a, b);
    if (a) assert.equal(canon(fusionnerConjugaison(f, a)), canon(f));
    for (const x of [a, b]) {
      if (!x) continue;
      assert.ok(f.reponses >= x.reponses && f.series >= x.series);
      for (const [d, ms] of Object.entries(x.chronos)) assert.ok(f.chronos[d] <= ms);
      for (const id of Object.keys(x.temps)) assert.ok(f.temps[id]);
    }
  }
  assert.equal(fusionnerConjugaison(null, undefined), undefined);
  assert.deepEqual(fusionnerConjugaison({ series: 2 }, null), { series: 2 });
});

test('relecture : « il a apparu » (vieilli) accepté sans être affiché ; impératif de vouloir, mourir, décevoir', () => {
  const q = { verbe: 'apparaître', temps: 'passe-compose', personne: 2, sujet: 0 };
  assert.equal(corriger(TABLES, q, 'il est apparu').juste, true);
  assert.equal(corriger(TABLES, q, 'il a apparu').juste, true);
  assert.deepEqual(corriger(TABLES, q, 'il a apparu').autres, []);
  assert.equal(corriger(TABLES, { ...q, temps: 'plus-que-parfait', sujet: 1 }, 'elle était apparue').juste, true);
  assert.equal(corriger(TABLES, { ...q, temps: 'plus-que-parfait', sujet: 1 }, 'elle était apparu').juste, false);
  assert.equal(corriger(TABLES, { verbe: 'disparaître', temps: 'passe-compose', personne: 2, sujet: 0 }, 'il est disparu').juste, false);
  assert.equal(corriger(TABLES, { verbe: 'vouloir', temps: 'imperatif', personne: 4, sujet: 0 }, 'veuillez').juste, true);
  assert.equal(corriger(TABLES, { verbe: 'vouloir', temps: 'imperatif', personne: 4, sujet: 0 }, 'voulez').juste, true);
  assert.equal(corriger(TABLES, { verbe: 'mourir', temps: 'imperatif', personne: 1, sujet: 0 }, 'meurs').juste, true);
  assert.equal(corriger(TABLES, { verbe: 'décevoir', temps: 'imperatif', personne: 3, sujet: 0 }, 'décevons').juste, true);
});
