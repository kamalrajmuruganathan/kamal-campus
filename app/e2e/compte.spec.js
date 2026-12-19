/** Bouton « 👤 Compte » en haut de l'accueil : il ouvre Ma progression directement sur le cadre Compte. */
import { test, expect, ouvrirAppli, visible } from './outils.js';

test('le bouton Compte mène tout de suite à « Se déconnecter »', async ({ page }) => {
  await ouvrirAppli(page);
  await visible(page.getByRole('button', { name: 'Mon compte', exact: true })).first().click();
  const deconnexion = visible(page.getByText('Se déconnecter', { exact: true })).first();
  await expect(deconnexion).toBeVisible();
  await expect(deconnexion).toBeInViewport();
});
