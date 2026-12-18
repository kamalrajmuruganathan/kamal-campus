/**
 * Inscription : la case « 15 ans ou plus, ou accord d'un parent » est obligatoire (fiche des stores, point 3).
 * Élève NON connecté ; Supabase simulé.
 */
import { test, expect } from '@playwright/test';
import { simulerSupabase, SUPABASE, APPLI, UTILISATEUR } from './outils.js';

const ENTETES = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

test('inscription : impossible sans cocher la case, puis compte créé', async ({ context, page }) => {
  const journal = [];
  const inscriptions = [];
  await simulerSupabase(context, journal);
  await context.route(`${SUPABASE}/auth/v1/signup**`, (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: ENTETES });
    inscriptions.push(JSON.parse(req.postData() || '{}'));
    // Confirmation par e-mail désactivée : la session arrive tout de suite.
    return route.fulfill({
      status: 200, contentType: 'application/json', headers: ENTETES,
      body: JSON.stringify({ access_token: 'jeton', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: UTILISATEUR }),
    });
  });

  await page.goto(APPLI);
  await page.getByText('Créer un compte').click();
  await expect(page.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');
  await page.getByLabel('Adresse e-mail').fill('nouvel.eleve@example.com');
  await page.getByLabel('Mot de passe').fill('secret123');
  await page.getByText('Créer mon compte').click();
  await expect(page.getByText('Coche la case : si tu as moins de 15 ans, demande d’abord l’accord d’un parent.')).toBeVisible();
  expect(inscriptions).toEqual([]);

  await page.getByRole('checkbox', { name: /15 ans ou plus/ }).click();
  await expect(page.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
  await page.getByText('Créer mon compte').click();
  await expect.poll(() => inscriptions.length).toBe(1);
  expect(inscriptions[0].email).toBe('nouvel.eleve@example.com');
});
