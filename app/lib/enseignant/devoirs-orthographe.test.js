/**
 * Devoirs de chasse aux fautes (espace enseignant) : libellés, validation, tableau de bord,
 * export CSV, côté élève, cache, et cohérence avec orthographe/regles.json et le SQL.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  libelleDevoir, titreDevoir, estOrthographe, chapitreOrthographe, regleDeChapitre, nbPhrases,
  erreurDevoirOrthographe, parametresSerieDevoir, tableauDeBord, exporterCsv, devoirsEleve, cacheDevoirs,
  chapitreConcerne, marquerFaitDevoir, marquerFaitsQcm, resumeAccueil, texteScore, TYPES_DEVOIR,
  NB_PHRASES_DEFAUT, NB_PHRASES_OPTIONS,
} from './index.js';

const NBSP = '\u00a0';
const jourDe = (iso) => (iso ? String(iso).slice(0, 10) : null);
const AUJ = '2026-12-11';
const TITRES = { 'ou-ou': 'ou ou où ?', 'maj-debut': 'La majuscule au début de la phrase' };
const titreRegle = (id) => TITRES[id] ?? id;

const ORTHO = {
  id: 'o1', type: 'orthographe', regle: 'ou-ou', niveau: 'expert', nb_exercices: 10,
  chapitre_id: 'orthographe-ou-ou', pour_le: '2026-12-15', cree_le: '2026-12-10T10:00:00Z',
};

test('type « orthographe » : icône, clé de chapitre, nombre de phrases', () => {
  assert.equal(TYPES_DEVOIR.orthographe.court, 'Chasse aux fautes');
  assert.equal(estOrthographe(ORTHO), true);
  assert.equal(estOrthographe({ type: 'qcm' }), false);
  assert.equal(estOrthographe(null), false);
  assert.equal(chapitreOrthographe('ou-ou'), 'orthographe-ou-ou');
  assert.equal(regleDeChapitre('orthographe-ou-ou'), 'ou-ou');
  assert.equal(regleDeChapitre('quatrieme-maths-puissances'), null);
  assert.equal(regleDeChapitre('orthographe-'), null);
  assert.equal(nbPhrases({}), NB_PHRASES_DEFAUT);
  assert.equal(NB_PHRASES_DEFAUT, 10);
  assert.ok(NB_PHRASES_OPTIONS.includes(10));
  assert.equal(nbPhrases({ nb_exercices: 15 }), 15);
  assert.equal(nbPhrases({ nb_exercices: 99 }), 20);
  assert.equal(nbPhrases({ nb_exercices: 0 }), 10);
});

test('libellé : « Chasse aux fautes : « titre » (Expert), 10 phrases »', () => {
  assert.equal(libelleDevoir(ORTHO, { titreRegle }), `Chasse aux fautes : « ou ou où ? » (Expert), 10${NBSP}phrases`);
  assert.equal(
    libelleDevoir({ ...ORTHO, regle: 'maj-debut', niveau: 'debutant', nb_exercices: 5 }, { titreRegle }),
    `Chasse aux fautes : « La majuscule au début de la phrase » (Débutant), 5${NBSP}phrases`,
  );
  assert.equal(libelleDevoir({ ...ORTHO, niveau: 'intermediaire', nb_exercices: 1 }, { titreRegle }),
    `Chasse aux fautes : « ou ou où ? » (Intermédiaire), 1${NBSP}phrase`);
  // Sans le titre de la règle (affiché au-dessus) ou sans fonction de titre.
  assert.equal(libelleDevoir(ORTHO, { titreRegle, avecRegle: false }), `Chasse aux fautes (Expert), 10${NBSP}phrases`);
  assert.equal(libelleDevoir(ORTHO), `Chasse aux fautes (Expert), 10${NBSP}phrases`);
  // Les autres types ne changent pas.
  assert.equal(libelleDevoir({ type: 'qcm' }, { titreRegle }), 'Faire le QCM');
});

test('titre d’un devoir : chapitre ou règle', () => {
  const titreChapitre = (id) => (id === 'quatrieme-maths-puissances' ? 'Puissances' : id);
  assert.equal(titreDevoir(ORTHO, { titreChapitre, titreRegle }), 'Chasse aux fautes : « ou ou où ? »');
  assert.equal(titreDevoir({ type: 'orthographe', chapitre_id: 'orthographe-maj-debut' }, { titreChapitre, titreRegle }),
    'Chasse aux fautes : « La majuscule au début de la phrase »');
  assert.equal(titreDevoir({ type: 'qcm', chapitre_id: 'quatrieme-maths-puissances' }, { titreChapitre, titreRegle }), 'Puissances');
});

test('validation d’un devoir de chasse aux fautes', () => {
  const ok = { regle: 'ou-ou', niveau: 'expert', nbPhrases: 10 };
  assert.equal(erreurDevoirOrthographe(ok), null);
  assert.equal(erreurDevoirOrthographe(ok, { debutant: 40, intermediaire: 40, expert: 40 }), null);
  assert.match(erreurDevoirOrthographe({ ...ok, regle: null }), /Choisissez une règle/);
  assert.match(erreurDevoirOrthographe({ ...ok, regle: 'Ou Où' }), /Choisissez une règle/);
  assert.match(erreurDevoirOrthographe({ ...ok, niveau: 'facile' }), /Débutant, Intermédiaire ou Expert/);
  assert.match(erreurDevoirOrthographe({ ...ok, nbPhrases: 0 }), /entre 1 et 20/);
  assert.match(erreurDevoirOrthographe({ ...ok, nbPhrases: 21 }), /entre 1 et 20/);
  assert.match(erreurDevoirOrthographe(ok, { debutant: 40, expert: 0 }), /pas encore de phrases au niveau Expert/);
});

test('paramètres de la série d’un devoir (navigation vers la chasse aux fautes)', () => {
  assert.deepEqual(parametresSerieDevoir({ ...ORTHO, classeNom: '5e A' }), { id: 'o1', regle: 'ou-ou', niveau: 'expert', nb: 10, classeNom: '5e A' });
  assert.equal(parametresSerieDevoir({ ...ORTHO, niveau: null }), null);
  assert.equal(parametresSerieDevoir({ ...ORTHO, regle: '../x' }), null);
  assert.equal(parametresSerieDevoir({ ...ORTHO, id: null }), null);
  assert.equal(parametresSerieDevoir({ type: 'qcm', id: 'x' }), null);
});

// ── Tableau de bord et export ───────────────────────────────────────────────

const CLASSE = {
  eleves: [
    { id: 'm1', pseudo: 'Léa', rejoint_le: '2026-10-01T10:00:00Z' },
    { id: 'm2', pseudo: 'Tom', rejoint_le: '2026-10-01T10:00:00Z' },
  ],
  devoirs: [
    ORTHO,
    { id: 'q1', chapitre_id: 'quatrieme-maths-puissances', type: 'qcm', pour_le: '2026-12-08', cree_le: '2026-12-01T10:00:00Z' },
  ],
  resultats: [
    { devoir: 'o1', membre: 'm1', score: 4, total: 10, fait_le: '2026-12-11T08:00:00Z' },
    { devoir: 'o1', membre: 'm2', score: 5, total: 10, fait_le: '2026-12-11T09:00:00Z' },
    { devoir: 'q1', membre: 'm1', score: 18, total: 20, fait_le: '2026-12-07T09:00:00Z' },
  ],
};

test('tableau de bord : résultats d’un devoir de chasse aux fautes', () => {
  const tb = tableauDeBord(CLASSE, AUJ, { jourDe });
  const l = tb.devoirs.find((x) => x.devoir.id === 'o1');
  assert.equal(l.concernes, 2);
  assert.equal(l.faits, 2);
  assert.equal(l.moyenne, 0.45);
  assert.equal(l.cellules.m1.texte, '4/10');
  assert.equal(l.cellules.m1.statut, 'fait');
  // Règle difficile (45 % sur 2 résultats), rangée sous sa clé « orthographe-<règle> ».
  assert.deepEqual(tb.chapitresDifficiles.map((c) => c.chapitreId), ['orthographe-ou-ou']);
  assert.equal(regleDeChapitre(tb.chapitresDifficiles[0].chapitreId), 'ou-ou');
  // Tom n'a pas fait le QCM échu : en retard sur q1 seulement.
  assert.deepEqual(tb.elevesEnRetard.map((x) => [x.eleve.pseudo, x.devoirs.map((d) => d.id)]), [['Tom', ['q1']]]);
  assert.equal(texteScore(ORTHO, { score: 7, total: 10 }), '7/10');
});

test('export CSV : colonne de la chasse aux fautes avec niveau, nombre de phrases et date', () => {
  const tb = tableauDeBord(CLASSE, AUJ, { jourDe });
  const titreChapitre = (id) => (id === 'quatrieme-maths-puissances' ? 'Puissances' : id);
  const csv = exporterCsv(tb, (_id, d) => titreDevoir(d, { titreChapitre, titreRegle }));
  const lignes = csv.split('\n');
  assert.equal(lignes[0], 'Élève;Chasse aux fautes : « ou ou où ? » (Expert, 10 phrases, 2026-12-15);Puissances (2026-12-08);Devoirs faits;Moyenne');
  assert.equal(lignes[1], 'Léa;4/10;18/20;2/2;65 %');
  assert.equal(lignes[2], 'Tom;5/10;En retard;1/2;50 %');
  // Ancien appel (un seul argument) : toujours possible.
  assert.match(exporterCsv(tb, (id) => id).split('\n')[0], /^Élève;orthographe-ou-ou \(Expert, 10 phrases, 2026-12-15\);/);
});

// ── Côté élève ──────────────────────────────────────────────────────────────

const ELEVE = {
  classes: [{ id: 'c1', nom: '5e A', enseignant_nom: 'M. Diallo', archivee: false }],
  devoirs: [
    { ...ORTHO, classe: 'c1', score: null, total: null, fait_le: null },
    { id: 'q2', classe: 'c1', chapitre_id: 'cinquieme-maths-fractions', type: 'qcm', pour_le: '2026-12-20', cree_le: '2' },
  ],
};

test('devoirs de l’élève : libellé de la chasse aux fautes, puis devoir fait', () => {
  const { aFaire } = devoirsEleve(ELEVE, AUJ, { jourDe, titreRegle });
  const d = aFaire.find((x) => x.id === 'o1');
  assert.equal(d.libelle, `Chasse aux fautes (Expert), 10${NBSP}phrases`);
  assert.equal(d.echeance, 'pour mardi 15 décembre');
  assert.equal(titreDevoir(d, { titreRegle }), 'Chasse aux fautes : « ou ou où ? »');
  assert.deepEqual(parametresSerieDevoir(d), { id: 'o1', regle: 'ou-ou', niveau: 'expert', nb: 10, classeNom: '5e A' });
  const fini = { ...ELEVE, devoirs: [{ ...ELEVE.devoirs[0], score: 8, total: 10, fait_le: '2026-12-11T10:00:00Z' }] };
  const { faits } = devoirsEleve(fini, AUJ, { jourDe, titreRegle });
  assert.equal(faits[0].statut, 'fait');
  assert.equal(faits[0].score, '8/10');
});

test('cache : la chasse aux fautes compte sur l’accueil mais pas pour l’envoi des QCM', () => {
  const cache = cacheDevoirs(ELEVE, '2026-12-11T08:00:00Z');
  assert.deepEqual(cache.qcm, ['cinquieme-maths-fractions']);
  assert.equal(chapitreConcerne(cache, 'orthographe-ou-ou', 'qcm'), false);
  assert.equal(resumeAccueil(cache, AUJ), `2${NBSP}devoirs à faire`);
  // Un QCM terminé ne coche pas le devoir de chasse aux fautes.
  assert.equal(resumeAccueil(marquerFaitsQcm(cache, 'orthographe-ou-ou'), AUJ), `2${NBSP}devoirs à faire`);
  const apres = marquerFaitDevoir(cache, 'o1');
  assert.equal(resumeAccueil(apres, AUJ), `1${NBSP}devoir à faire`);
  assert.equal(cache.devoirs.find((x) => x.id === 'o1').fait, false); // pas de mutation
  assert.equal(marquerFaitDevoir(null, 'o1'), null);
});

// ── Cohérence avec les données et le SQL ────────────────────────────────────

test('règles de orthographe/regles.json : identifiants acceptés par le SQL, titres non vides', () => {
  const { regles } = JSON.parse(readFileSync(new URL('../../../orthographe/regles.json', import.meta.url), 'utf8'));
  assert.ok(regles.length >= 100);
  for (const r of regles) {
    assert.equal(erreurDevoirOrthographe({ regle: r.id, niveau: 'debutant', nbPhrases: 10 }), null, r.id);
    assert.ok(chapitreOrthographe(r.id).length <= 120, r.id);
    assert.ok(String(r.titre).trim(), r.id);
    assert.equal(regleDeChapitre(chapitreOrthographe(r.id)), r.id);
  }
});

test('SQL devoirs_orthographe.sql : type accepté, fonctions réservées aux comptes connectés', () => {
  const sql = readFileSync(new URL('../../../outils/sql/devoirs_orthographe.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists regle\s+text/);
  assert.match(sql, /add column if not exists niveau text/);
  assert.match(sql, /'fiche', 'qcm', 'exercices', 'orthographe'/);
  assert.match(sql, /niveau in \('debutant', 'intermediaire', 'expert'\)/);
  for (const f of ['creer_devoir_orthographe(uuid, text, text, int, date, text)', 'rendre_devoir_orthographe(uuid, int, int)', 'tableau_classe(uuid)', 'mes_classes_eleve()']) {
    assert.ok(sql.includes(`revoke all on function public.${f}`), `revoke ${f}`);
    assert.ok(new RegExp(`grant execute on function public\\.${f.replace(/[()]/g, '\\$&')}\\s+to authenticated;`).test(sql), `grant ${f}`);
  }
  assert.doesNotMatch(sql, /to anon/);
  assert.doesNotMatch(sql, /disable row level security/i);
  assert.doesNotMatch(sql, /create policy/i);
  // Chaque fonction security definer fixe son chemin de recherche.
  const definers = sql.match(/security definer\s*\n\s*set search_path = public/g) ?? [];
  assert.equal(definers.length, (sql.match(/security definer/g) ?? []).length);
  // Le score n'est accepté que pour la classe de l'élève et le nombre de phrases demandé.
  assert.match(sql, /m\.eleve = moi/);
  assert.match(sql, /d\.nb_exercices = p_total/);
});
