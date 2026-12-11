/**
 * Devoirs de chasse aux fautes (espace enseignant), Supabase simulé :
 *  - le professeur donne un devoir (règle, niveau, nombre de phrases, date) ; message clair tant que
 *    outils/sql/devoirs_orthographe.sql n'est pas exécuté ; résultats et export CSV ;
 *  - l'élève voit le devoir dans « Mes classes », fait la série imposée et son score est envoyé ;
 *    message clair si l'envoi est impossible (SQL pas encore exécuté).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { test, expect, ouvrirAppli, visible, toucher, SUPABASE } from './outils.js';
import { decouper, localiserFautes, fautesDe } from '../lib/orthographe/index.js';

const CAPTURES = process.env.E2E_CAPTURES || '';
const DOSSIER = new URL('../e2e-site/kamal-campus/app/donnees/orthographe/', import.meta.url);
const REGLES = JSON.parse(readFileSync(new URL('../../orthographe/regles.json', import.meta.url), 'utf8')).regles;
const titre = (id) => REGLES.find((r) => r.id === id).titre;
const NBSP = ' ';

/** Toutes les phrases, par id (chaque phrase porte sa règle). */
function phrasesParId() {
  const m = new Map();
  for (const f of readdirSync(DOSSIER)) {
    const r = /^(.+)\.(debutant|intermediaire|expert)\.json$/.exec(f);
    if (!r) continue;
    for (const p of JSON.parse(readFileSync(new URL(f, DOSSIER), 'utf8'))) m.set(p.id, { ...p, regle: r[1] });
  }
  return m;
}

const json = (route, status, corps) => route.fulfill({
  status,
  contentType: 'application/json',
  headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
  body: JSON.stringify(corps),
});
const PAS_DE_FONCTION = { code: 'PGRST202', message: 'Could not find the function public.creer_devoir_orthographe in the schema cache', details: null, hint: null };

/** Fonctions RPC simulées : `reponses[nom]` = valeur, ou fonction (corps) → { status, corps }. Journal des appels. */
async function simulerRpc(context, reponses, journal) {
  await context.route(`${SUPABASE}/rest/v1/rpc/**`, (route) => {
    const nom = new URL(route.request().url()).pathname.split('/').pop();
    const corps = route.request().postDataJSON?.() ?? null;
    journal.push({ nom, corps });
    const r = reponses[nom];
    if (typeof r === 'function') { const x = r(corps); return json(route, x.status, x.corps); }
    return json(route, 200, r === undefined ? null : r);
  });
}

async function ouvrirMesClasses(page) {
  await ouvrirAppli(page);
  await toucher(page, '🧑‍🏫 Mes classes · Espace enseignant');
}

// ── Côté professeur ─────────────────────────────────────────────────────────

const CLASSE = { id: 'c1', nom: '5e A – français', niveau: 'cinquieme', enseignant_nom: 'M. Diallo', code: 'H8WUV2', archivee: false, cree_le: '2026-09-01T08:00:00Z' };

function tableau() {
  return {
    classe: CLASSE,
    eleves: [
      { id: 'm1', pseudo: 'Léa M.', rejoint_le: '2026-09-02T08:00:00Z' },
      { id: 'm2', pseudo: 'Tom B.', rejoint_le: '2026-09-02T08:00:00Z' },
    ],
    devoirs: [{
      id: 'o1', chapitre_id: 'orthographe-ou-ou', type: 'orthographe', regle: 'ou-ou', niveau: 'expert', nb_exercices: 10,
      pour_le: '2026-11-06', consigne: 'Relis la règle avant de commencer.', cree_le: '2026-11-02T08:00:00Z',
    }],
    resultats: [
      { devoir: 'o1', membre: 'm1', score: 4, total: 10, tentatives: 1, fait_le: '2026-11-03T17:00:00Z', maj_le: '2026-11-03T17:00:00Z' },
      { devoir: 'o1', membre: 'm2', score: 5, total: 10, tentatives: 2, fait_le: '2026-11-04T07:00:00Z', maj_le: '2026-11-04T07:00:00Z' },
    ],
  };
}

test('professeur : devoir de chasse aux fautes, message tant que le SQL manque, résultats et CSV', async ({ context, page }) => {
  const journal = [];
  let active = false;
  await simulerRpc(context, {
    mes_classes_enseignant: [{ ...CLASSE, nb_eleves: 2, nb_devoirs: 1 }],
    tableau_classe: tableau(),
    creer_devoir_orthographe: () => (active ? { status: 200, corps: 'd0000000-0000-4000-8000-000000000001' } : { status: 404, corps: PAS_DE_FONCTION }),
  }, journal);
  // Presse-papiers espionné (export CSV).
  await context.addInitScript(() => {
    window.__copie = null;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (x) => { window.__copie = x; } }, configurable: true });
    window.alert = () => {};
  });

  await ouvrirMesClasses(page);
  await toucher(page, 'Vous êtes enseignant ? Ouvrir l’espace enseignant ›');
  await visible(page.getByRole('button', { name: 'Classe 5e A – français' })).first().click();

  // Onglet Résultats : titre de la règle, libellé, règle difficile.
  await expect(visible(page.getByText('Chasse aux fautes : « ou ou où ? »', { exact: true })).first()).toBeVisible({ timeout: 20_000 });
  await expect(visible(page.getByText(`Chasse aux fautes (Expert), 10${NBSP}phrases`, { exact: false })).first()).toBeVisible();
  await expect(visible(page.getByText(/Chasse aux fautes : « ou ou où \? » : /)).first()).toBeVisible(); // chapitres difficiles (45 %)
  await visible(page.getByText('Copier les résultats (CSV)', { exact: true })).first().click();
  await expect.poll(() => page.evaluate(() => window.__copie)).toContain('Chasse aux fautes : « ou ou où ? » (Expert, 10 phrases, 2026-11-06)');
  const csv = await page.evaluate(() => window.__copie);
  expect(csv.split('\n')[1]).toBe('Léa M.;4/10;1/1;40 %');
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/devoir-ortho-resultats.png`, fullPage: true });

  // Onglet Devoirs : nouveau devoir de chasse aux fautes.
  await visible(page.getByRole('tab', { name: 'Devoirs' })).first().click();
  await expect(visible(page.getByText(`Chasse aux fautes (Expert), 10${NBSP}phrases · pour le vendredi 6 novembre`, { exact: false })).first()).toBeVisible();
  await toucher(page, '+ Donner un devoir');
  await visible(page.getByRole('radio', { name: 'Devoir de chasse aux fautes' })).first().click();
  // Classe de la règle présélectionnée : Cinquième.
  const regle = REGLES.find((r) => r.niveau === 'cinquieme');
  await visible(page.getByRole('radio', { name: regle.titre, exact: true })).first().click();
  await visible(page.getByRole('radio', { name: 'Niveau Expert' })).first().click();
  await expect(visible(page.getByText(/phrases disponibles à ce niveau\./)).first()).toBeVisible();
  await visible(page.getByRole('radio', { name: /^Demain, / })).first().click();
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/devoir-ortho-creation.png`, fullPage: true });

  // SQL pas encore exécuté : message clair, l'espace enseignant reste utilisable.
  await toucher(page, 'Donner le devoir');
  await expect(visible(page.getByText(/Les devoirs de chasse aux fautes ne sont pas encore activés/)).first()).toBeVisible();
  await expect(visible(page.getByRole('tab', { name: 'Résultats' })).first()).toBeVisible();

  // SQL exécuté : le devoir est créé avec les bons paramètres.
  active = true;
  await toucher(page, 'Donner le devoir');
  await expect(visible(page.getByText('+ Donner un devoir', { exact: true })).first()).toBeVisible();
  const appels = journal.filter((x) => x.nom === 'creer_devoir_orthographe');
  expect(appels).toHaveLength(2);
  expect(appels[1].corps).toEqual({
    p_classe: 'c1', p_regle: regle.id, p_niveau: 'expert', p_nb_phrases: 10, p_pour_le: '2026-11-05', p_consigne: '',
  });
});

// ── Côté élève ──────────────────────────────────────────────────────────────

function donneesEleve() {
  return {
    classes: [{ id: 'c1', nom: '5e A – français', niveau: 'cinquieme', enseignant_nom: 'M. Diallo', archivee: false, pseudo: 'Léa M.', rejoint_le: '2026-09-02T08:00:00Z' }],
    devoirs: [{
      id: 'o1', classe: 'c1', chapitre_id: 'orthographe-ou-ou', type: 'orthographe', regle: 'ou-ou', niveau: 'debutant', nb_exercices: 5,
      pour_le: '2026-11-06', consigne: '', cree_le: '2026-11-02T08:00:00Z', score: null, total: null, fait_le: null,
    }],
  };
}

/** Ouvre le devoir depuis « Mes classes » et fait la série de 5 phrases (bonnes réponses sauf `fausses`). */
async function faireLeDevoir(page, fausses = []) {
  const index = phrasesParId();
  await ouvrirMesClasses(page);
  await expect(visible(page.getByText('Chasse aux fautes : « ou ou où ? »', { exact: true })).first()).toBeVisible({ timeout: 20_000 });
  await expect(visible(page.getByText(`Chasse aux fautes (Débutant), 5${NBSP}phrases`, { exact: true })).first()).toBeVisible();
  await expect(visible(page.getByText('Pour vendredi 6 novembre', { exact: true })).first()).toBeVisible();
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/devoir-ortho-eleve.png`, fullPage: true });
  await toucher(page, 'Commencer la série');
  const cadre = visible(page.getByTestId('devoir-orthographe'));
  await expect(cadre).toContainText(`Chasse aux fautes : « ${titre('ou-ou')} » (Débutant), 5${NBSP}phrases`);
  await visible(page.getByTestId('commencer-devoir')).click();
  let justes = 0;
  for (let i = 0; i < 5; i++) {
    await expect(visible(page.getByText(new RegExp(`^Phrase ${i + 1} sur 5 · Débutant · ou ou où \\? · Devoir$`))).first()).toBeVisible({ timeout: 20_000 });
    const bloc = visible(page.locator('[data-testid^="phrase-"]')).first();
    const id = (await bloc.getAttribute('data-testid')).slice('phrase-'.length);
    const phrase = index.get(id);
    expect(phrase.regle).toBe('ou-ou');
    expect(phrase.difficulte).toBe('debutant');
    const zones = fautesDe(phrase).length ? localiserFautes(phrase, decouper(phrase.texte)) : [];
    if (!fausses.includes(i)) {
      if (zones.length) await bloc.getByRole('button').nth(zones[0].debut).click();
      else await visible(page.getByTestId('pas-de-faute')).click();
      justes++;
    } else if (zones.length) await visible(page.getByTestId('pas-de-faute')).click();
    else await bloc.getByRole('button').first().click();
    await visible(page.getByTestId('phrase-suivante')).click();
  }
  await expect(visible(page.getByTestId('bilan-serie'))).toContainText(`${justes} / 5`);
  return justes;
}

test('élève : devoir de chasse aux fautes dans « Mes classes », série imposée, score envoyé', async ({ context, page }) => {
  const journal = [];
  await simulerRpc(context, { mes_classes_eleve: donneesEleve(), rendre_devoir_orthographe: 1 }, journal);
  const justes = await faireLeDevoir(page, [2]);
  expect(justes).toBe(4);
  await expect(visible(page.getByTestId('envoi-devoir'))).toContainText('📤 Résultat envoyé à ton professeur : 4 / 5.');
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/devoir-ortho-envoye.png`, fullPage: true });
  const envois = journal.filter((x) => x.nom === 'rendre_devoir_orthographe');
  expect(envois.map((x) => x.corps)).toEqual([{ p_devoir: 'o1', p_score: 4, p_total: 5 }]);
  // Les phrases comptent aussi dans la progression de l'élève.
  await expect(visible(page.getByTestId('commencer-devoir'))).toContainText('Refaire le devoir');
});

test('élève : message clair si les devoirs de chasse aux fautes ne sont pas encore activés', async ({ context, page }) => {
  const journal = [];
  await simulerRpc(context, {
    mes_classes_eleve: donneesEleve(),
    rendre_devoir_orthographe: () => ({ status: 404, corps: { ...PAS_DE_FONCTION, message: 'Could not find the function public.rendre_devoir_orthographe in the schema cache' } }),
  }, journal);
  await faireLeDevoir(page);
  await expect(visible(page.getByTestId('envoi-devoir'))).toContainText('Les devoirs de chasse aux fautes ne sont pas encore activés : ton résultat n’a pas pu être envoyé à ton professeur.');
});
