/**
 * Conjugaison éclair : série de 10 au niveau Débutant (bonnes et mauvaises réponses, correction, bilan, XP, profil),
 * entraînement sur un seul temps ; niveau Expert en mode chrono (record) ; élève de CE1 (présent seulement).
 */
import { readFileSync } from 'node:fs';
import { test, expect, ouvrirAppli, visible, toucher, ID_TEST } from './outils.js';
import { questionDeCle, reponsesAcceptees, groupesVerbaux, XP_PAR_REPONSE, tempsDuNiveau } from '../lib/conjugaison/index.js';

const TABLES = JSON.parse(readFileSync(new URL('../e2e-site/kamal-campus/app/donnees/conjugaison.json', import.meta.url), 'utf8'));
const CAPTURES = process.env.E2E_CAPTURES || '';
const lireProfil = (page) => page.evaluate((id) => JSON.parse(localStorage.getItem(`kamal-campus/progression/v1/${id}`)), ID_TEST);

/** La question affichée : { q, attendue, groupe } (groupe = forme sans sujet). */
async function questionAffichee(page) {
  const bloc = visible(page.locator('[data-testid^="question-"]')).first();
  await expect(bloc).toBeVisible({ timeout: 20_000 });
  const q = questionDeCle((await bloc.getAttribute('data-testid')).slice('question-'.length));
  const r = reponsesAcceptees(TABLES, q);
  expect(r.attendue, `question sans réponse : ${q.cle}`).toBeTruthy();
  return { q, attendue: r.attendue, groupe: groupesVerbaux(TABLES, q)[0] };
}

async function repondre(page, texte) {
  await visible(page.getByTestId('saisie')).fill(texte);
  await visible(page.getByTestId('verifier')).click();
}

test('conjugaison éclair : série de 10 au niveau Débutant, correction, bilan, XP et entraînement sur un temps', async ({ page }) => {
  await ouvrirAppli(page);
  await toucher(page, '⚡ Conjugaison éclair');
  await expect(visible(page.getByText(/temps maîtrisés? sur \d+/)).first()).toBeVisible({ timeout: 20_000 });
  await visible(page.getByTestId('difficulte-debutant')).click();
  await visible(page.getByTestId('commencer-serie')).click();
  // Réponse vide : message, rien n'est compté.
  await visible(page.getByTestId('verifier')).click();
  await expect(visible(page.getByText('Écris ta réponse, puis touche « Vérifier ».')).first()).toBeVisible();
  const vues = new Set();
  let justes = 0;
  for (let i = 0; i < 10; i++) {
    await expect(visible(page.getByText(new RegExp(`^Question ${i + 1} sur 10 · Débutant`))).first()).toBeVisible();
    const { q, attendue, groupe } = await questionAffichee(page);
    expect(vues.has(q.cle), `question répétée : ${q.cle}`).toBe(false);
    vues.add(q.cle);
    expect(TABLES.verbes.find((v) => v.infinitif === q.verbe).difficulte).toBe(1);
    if (i % 4 === 3) {
      await repondre(page, 'zzz');
      await expect(visible(page.getByText('❌ Pas tout à fait')).first()).toBeVisible();
    } else {
      // Une fois sur deux avec le sujet, sinon le verbe seul.
      await repondre(page, i % 2 ? attendue : groupe);
      await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
      justes++;
    }
    await expect(visible(page.getByTestId('resultat'))).toContainText(attendue);
    if (CAPTURES && i === 3) await page.screenshot({ path: `${CAPTURES}/conjugaison-correction.png`, fullPage: true });
    await visible(page.getByTestId('question-suivante')).click();
  }
  const bilan = visible(page.getByTestId('bilan-serie'));
  await expect(bilan).toBeVisible();
  await expect(bilan).toContainText(`${justes} / 10`);
  await expect(bilan).toContainText(`+${XP_PAR_REPONSE.debutant * justes} XP`);

  const profil = await lireProfil(page);
  expect(profil.conjugaison.reponses).toBe(10);
  expect(profil.conjugaison.justes).toBe(justes);
  expect(profil.conjugaison.series).toBe(1);
  expect(profil.conjugaison.difficulte).toBe('debutant');
  expect(Object.values(profil.conjugaison.revoir).filter((e) => !e.ok).length).toBe(10 - justes);
  expect(profil.historique[0].titre).toBe('Conjugaison éclair');

  // Entraînement sur un seul temps.
  await visible(page.getByRole('button', { name: /S’entraîner : Passé simple/ })).first().click();
  const { q } = await questionAffichee(page);
  expect(q.temps).toBe('passe-simple');
});

test('conjugaison éclair : niveau Expert en mode chrono, 10/10 et record', async ({ page }) => {
  await ouvrirAppli(page);
  await toucher(page, '⚡ Conjugaison éclair');
  await visible(page.getByTestId('difficulte-expert')).click();
  await visible(page.getByTestId('mode-chrono')).click();
  await visible(page.getByTestId('commencer-serie')).click();
  await expect(visible(page.getByTestId('chrono'))).toBeVisible();
  for (let i = 0; i < 10; i++) {
    await expect(visible(page.getByText(new RegExp(`^Question ${i + 1} sur 10 · Expert`))).first()).toBeVisible({ timeout: 20_000 });
    const { attendue } = await questionAffichee(page);
    // L'horloge des tests est figée : 2 s de réflexion par question.
    await page.clock.setFixedTime(new Date(Date.parse('2026-11-04T10:00:00+01:00') + (i + 1) * 2000));
    // Entrée pour valider, puis Entrée pour passer à la suite.
    await visible(page.getByTestId('saisie')).fill(attendue);
    await visible(page.getByTestId('saisie')).press('Enter');
    await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
    await visible(page.getByTestId('saisie')).press('Enter');
  }
  const bilan = visible(page.getByTestId('bilan-serie'));
  await expect(bilan).toContainText('10 / 10');
  await expect(bilan).toContainText(`+${XP_PAR_REPONSE.expert * 10 + 5} XP`);
  await expect(bilan).toContainText('⏱️ 20 s : nouveau record !');
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/conjugaison-bilan.png`, fullPage: true });
  const profil = await lireProfil(page);
  expect(profil.conjugaison.chronos.expert).toBe(20_000);
  await expect(visible(page.getByText(/Ton record sans faute \(Expert\)/)).first()).toBeVisible();
});

test('conjugaison éclair : élève de CE1, présent seulement, indice d’accent', async ({ page, context }) => {
  await context.addInitScript(() => {
    try { localStorage.setItem('kamal-campus/progression/v1/00000000-0000-4000-8000-00000000e2e0', JSON.stringify({ version: 1, onboardingFait: true, prenom: 'Léo', niveau: 'ce1' })); } catch {}
  });
  await page.goto('/kamal-campus/app/');
  await toucher(page, '⚡ Conjugaison éclair');
  await expect(visible(page.getByText(/sur 1( ·|$)/)).first()).toBeVisible({ timeout: 20_000 });
  expect(tempsDuNiveau('ce1').map((t) => t.id)).toEqual(['present']);
  await expect(visible(page.getByRole('button', { name: /S’entraîner : Imparfait/ }))).toHaveCount(0);
  await visible(page.getByTestId('difficulte-intermediaire')).click();
  await visible(page.getByTestId('commencer-serie')).click();
  for (let i = 0; i < 3; i++) {
    const { q, attendue } = await questionAffichee(page);
    expect(q.temps).toBe('present');
    expect([0, 1]).toContain(TABLES.verbes.find((v) => v.infinitif === q.verbe).groupe);
    const sansAccent = attendue.normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (sansAccent !== attendue) {
      await repondre(page, sansAccent);
      await expect(visible(page.getByText(/Attention aux accents/)).first()).toBeVisible();
    } else {
      await repondre(page, attendue);
      await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
    }
    await visible(page.getByTestId('question-suivante')).click();
  }
});
