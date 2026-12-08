/** Test de positionnement : classe → matière → questions (dont « Je ne sais pas ») → chapitres prioritaires. */
import { test, expect, ouvrirAppli, visible, toucher } from './outils.js';

const CAPTURES = process.env.E2E_CAPTURES || '';

test('test de positionnement : 15 questions puis chapitres prioritaires', async ({ page }) => {
  await ouvrirAppli(page);
  await toucher(page, '🧭 Test de positionnement');
  await toucher(page, 'Troisième');
  await toucher(page, 'Mathématiques');
  await toucher(page, 'Commencer le test');
  const compteur = visible(page.getByText(/^Question \d+ sur \d+/)).first();
  await expect(compteur).toBeVisible({ timeout: 20_000 });
  const total = Number((await compteur.textContent()).match(/sur (\d+)/)[1]);
  expect(total).toBeGreaterThanOrEqual(10);
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/positionnement-question.png` });
  for (let i = 0; i < total; i++) {
    await expect(visible(page.getByText(new RegExp(`^Question ${i + 1} sur ${total}`))).first()).toBeVisible();
    if (i % 3 === 0) await toucher(page, '🤷 Je ne sais pas');
    else await visible(page.getByRole('button', { name: 'Réponse A' })).first().click();
  }
  await expect(visible(page.getByText(/Tes chapitres prioritaires/)).first()).toBeVisible();
  await expect(visible(page.getByText(new RegExp(`/ ${total}$`))).first()).toBeVisible();
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/positionnement-bilan.png`, fullPage: true });
  // Un chapitre prioritaire s'ouvre.
  await visible(page.getByRole('button', { name: /À travailler, ouvrir le chapitre/ })).first().click();
  await expect(page.getByText(/Tes chapitres prioritaires/).filter({ visible: true })).toHaveCount(0);
});
