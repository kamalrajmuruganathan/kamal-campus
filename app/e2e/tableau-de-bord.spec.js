/** Tableau de bord : visible seulement pour l'administrateur ; totaux, chapitres, signalements, ping. */
import { test, expect, ouvrirAppli, visible, toucher, SUPABASE } from './outils.js';

const CAPTURES = process.env.E2E_CAPTURES || '';

function donnees() {
  const auj = new Date('2026-11-04T12:00:00Z');
  const visites = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(auj.getTime() - (29 - i) * 86400000);
    return { jour: d.toISOString().slice(0, 10), nb: i % 5 + (i > 22 ? 4 : 0) };
  });
  return {
    genere_le: '2026-11-04T08:59:00Z',
    comptes: { total: 42, nouveaux_7j: 3, nouveaux_30j: 11, actifs_7j: 17, actifs_30j: 30, dernier_passage: '2026-11-04T08:00:00Z' },
    visites,
    ecrans: [{ nom: 'Qcm', nb: 120 }, { nom: 'Chapitre', nb: 80 }],
    chapitres: [{ id: 'cp-allemand-begrussungen', nb: 25 }, { id: 'chapitre-inconnu', nb: 2 }],
    signalements: { ouverts: 1, derniers: [{ cree_le: '2026-11-03T10:00:00Z', chapitre_id: null, type: 'fiche', cible: 'fiche', message: 'Une faute dans le titre' }] },
    social: { amities: 5, defis_30j: 9, classes: 1, eleves_en_classe: 24, liens_parents: 2 },
    battement: { vu_le: '2026-11-04T06:17:00Z', appels: 30 },
  };
}

test.describe('administrateur', () => {
  test('tableau de bord : chiffres, chapitres, signalements, ping', async ({ context, page }) => {
    await context.route(`${SUPABASE}/rest/v1/rpc/**`, (route) => {
      const nom = new URL(route.request().url()).pathname.split('/').pop();
      const corps = nom === 'est_administrateur' ? true : nom === 'tableau_de_bord' ? donnees() : null;
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(corps) });
    });
    await ouvrirAppli(page);
    await visible(page.getByRole('button', { name: /^Ma progression/ })).first().click();
    await toucher(page, '📊 Tableau de bord (administrateur)');
    await expect(visible(page.getByText('comptes au total')).first()).toBeVisible();
    await expect(visible(page.getByText('42', { exact: true })).first()).toBeVisible();
    await expect(visible(page.getByText(/Hallo! Se saluer \(CP\)/)).first()).toBeVisible();
    await expect(visible(page.getByText('« Une faute dans le titre »')).first()).toBeVisible();
    await expect(visible(page.getByText(/Le ping quotidien passe bien/)).first()).toBeVisible();
    await expect(visible(page.getByText('QCM', { exact: true })).first()).toBeVisible();
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/tableau-de-bord.png`, fullPage: true });
  });
});

test('un élève ne voit pas le bouton du tableau de bord', async ({ page }) => {
  await ouvrirAppli(page);
  await visible(page.getByRole('button', { name: /^Ma progression/ })).first().click();
  await expect(visible(page.getByText('Se déconnecter', { exact: true })).first()).toBeVisible();
  await expect(page.getByText('📊 Tableau de bord (administrateur)')).toHaveCount(0);
});
