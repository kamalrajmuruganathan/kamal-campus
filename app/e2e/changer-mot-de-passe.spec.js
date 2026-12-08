/** Ma progression → Compte → « Changer mon mot de passe » (élève connecté). */
import { test, expect, ouvrirAppli, visible, toucher } from './outils.js';

const CAPTURES = process.env.E2E_CAPTURES || '';

test('changer son mot de passe depuis Ma progression', async ({ page, journalSupabase }) => {
  await ouvrirAppli(page);
  await visible(page.getByRole('button', { name: /^Ma progression/ })).first().click();
  await toucher(page, '🔑 Changer mon mot de passe');
  const champ = visible(page.getByLabel('Nouveau mot de passe', { exact: true })).first();
  await champ.fill('abc');
  await visible(page.getByLabel('Confirmer le nouveau mot de passe')).first().fill('abc');
  await toucher(page, 'Enregistrer mon nouveau mot de passe');
  await expect(visible(page.getByText(/au moins 6 caractères/)).first()).toBeVisible();
  await champ.fill('mon-nouveau-mdp');
  await visible(page.getByLabel('Confirmer le nouveau mot de passe')).first().fill('mon-nouveau-mdp');
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/mdp-4-profil.png` });
  await toucher(page, 'Enregistrer mon nouveau mot de passe');
  await expect(visible(page.getByText(/Mot de passe changé/)).first()).toBeVisible();
  const maj = journalSupabase.find((j) => j.methode === 'PUT' && j.chemin.endsWith('/auth/v1/user'));
  expect(maj && JSON.parse(maj.corps).password).toBe('mon-nouveau-mdp');
});
