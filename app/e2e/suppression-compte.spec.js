/**
 * Ma progression → Compte → « 🗑️ Supprimer mon compte » (exigé par l'App Store et Google Play).
 * Supabase simulé : la fonction supprimer_mon_compte répond « absente » (SQL pas encore exécuté), puis « ok ».
 */
import { test, expect, ouvrirAppli, visible, SUPABASE, ID_TEST } from './outils.js';

const CAPTURES = process.env.E2E_CAPTURES || '';
const ENTETES = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

test('supprimer son compte : confirmation tapée, SQL absent, puis suppression et retour à la connexion', async ({ page, journalSupabase }) => {
  let active = false;
  await page.route(`${SUPABASE}/rest/v1/rpc/supprimer_mon_compte`, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: ENTETES });
    journalSupabase.push({ methode: req.method(), chemin: '/rest/v1/rpc/supprimer_mon_compte' });
    if (!active) {
      return route.fulfill({
        status: 404, contentType: 'application/json', headers: ENTETES,
        body: JSON.stringify({ code: 'PGRST202', message: 'Could not find the function public.supprimer_mon_compte without parameters in the schema cache', details: null, hint: null }),
      });
    }
    return route.fulfill({ status: 204, headers: ENTETES, body: '' });
  });

  await ouvrirAppli(page);
  await visible(page.getByRole('button', { name: /^Ma progression/ })).first().click();
  // Politique de confidentialité accessible dans l'appli (exigence de l'App Store).
  await expect(visible(page.getByRole('link', { name: 'Confidentialité' })).first()).toBeVisible();
  await visible(page.getByTestId('supprimer-compte')).first().click();
  const panneau = visible(page.getByTestId('panneau-suppression-compte')).first();
  await expect(panneau).toContainText('Supprimer ton compte ?');
  await expect(panneau).toContainText('ton adresse e-mail et ton mot de passe');

  // Bouton inactif tant que SUPPRIMER n'est pas tapé.
  const confirmer = visible(page.getByTestId('confirmer-suppression-compte')).first();
  const champ = visible(page.getByTestId('confirmation-suppression')).first();
  await champ.fill('oui');
  await confirmer.click({ force: true });
  expect(journalSupabase.filter((j) => j.chemin.endsWith('supprimer_mon_compte'))).toHaveLength(0);

  // SQL pas encore exécuté : message clair, rien n'est effacé.
  await champ.fill('supprimer');
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/suppression-compte.png`, fullPage: true });
  await confirmer.click();
  await expect(visible(page.getByText(/pas encore activée/)).first()).toBeVisible();
  const cle = `kamal-campus/progression/v1/${ID_TEST}`;
  expect(await page.evaluate((c) => localStorage.getItem(c), cle)).not.toBeNull();

  // SQL exécuté : le compte est supprimé, la progression locale effacée, retour à l'écran de connexion.
  active = true;
  await confirmer.click();
  await expect(visible(page.getByText('Révise partout, retrouve tout.')).first()).toBeVisible({ timeout: 15_000 });
  expect(journalSupabase.filter((j) => j.methode === 'POST' && j.chemin.endsWith('supprimer_mon_compte'))).toHaveLength(2);
  expect(await page.evaluate((c) => localStorage.getItem(c), cle)).toBeNull();
  await expect(visible(page.getByRole('link', { name: 'Confidentialité' })).first()).toBeVisible();
});
