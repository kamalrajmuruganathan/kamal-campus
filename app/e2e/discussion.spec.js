/**
 * Discussion entre amis : « ⚠️ Signaler » un message reçu (motif au choix) et « 🚫 Bloquer » le compte
 * (règle 1.2 de l'App Store). Supabase simulé (outils/sql/moderation_discussion.sql côté serveur).
 */
import { test, expect, ouvrirAppli, visible, SUPABASE, ID_TEST } from './outils.js';

const ENTETES = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const AMI = '00000000-0000-4000-8000-0000000000a1';
const MESSAGE = { id: '00000000-0000-4000-8000-0000000000b1', expediteur: AMI, destinataire: ID_TEST, contenu: 'Coucou, tu révises quoi ?', cree_le: '2026-11-04T09:00:00Z' };

test('discussion : signaler un message puis bloquer le compte', async ({ page, journalSupabase }) => {
  await page.route(`${SUPABASE}/rest/v1/messages**`, (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: ENTETES });
    if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', headers: ENTETES, body: JSON.stringify([MESSAGE]) });
    return route.fulfill({ status: 204, headers: ENTETES, body: '' });
  });
  const dialogues = [];
  page.on('dialog', (d) => { dialogues.push(d.message()); d.accept(); });
  await page.addInitScript(() => { window.__KC_E2E__ = true; });

  await ouvrirAppli(page);
  await page.waitForFunction(() => !!window.__kcNav?.isReady?.());
  await page.evaluate((amiId) => window.__kcNav.navigate('Discussion', { amiId, pseudo: 'Léo' }), AMI);
  await expect(visible(page.getByText(MESSAGE.contenu)).first()).toBeVisible();

  // Signaler : choix du motif, envoi, remerciement.
  await visible(page.getByRole('button', { name: 'Signaler ce message' })).first().click();
  await expect(visible(page.getByTestId('motifs-signalement')).first()).toContainText('Pourquoi signales-tu ce message ?');
  await visible(page.getByRole('button', { name: 'Insulte ou moquerie' })).first().click();
  await expect(visible(page.getByTestId('info-moderation')).first()).toContainText('ton signalement a été envoyé');
  const signalement = journalSupabase.find((j) => j.chemin === '/rest/v1/rpc/signaler_message');
  expect(JSON.parse(signalement.corps)).toEqual({ p_message: MESSAGE.id, p_motif: 'Insulte ou moquerie' });

  // Bloquer : confirmation, appel, retour à l'écran précédent.
  await visible(page.getByTestId('bloquer-ami')).first().click();
  await expect.poll(() => journalSupabase.some((j) => j.chemin === '/rest/v1/rpc/bloquer_utilisateur')).toBe(true);
  const blocage = journalSupabase.find((j) => j.chemin === '/rest/v1/rpc/bloquer_utilisateur');
  expect(JSON.parse(blocage.corps)).toEqual({ p_autre: AMI });
  expect(dialogues.some((m) => m.includes('Léo ne pourra plus t’écrire'))).toBe(true);
  await expect(visible(page.getByText(MESSAGE.contenu))).toHaveCount(0);
});

test('discussion : mots grossiers masqués à la lecture et refusés à l’envoi', async ({ page }) => {
  const recu = { ...MESSAGE, contenu: 'T’es un connard' };
  const envois = [];
  await page.route(`${SUPABASE}/rest/v1/messages**`, (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: ENTETES });
    if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', headers: ENTETES, body: JSON.stringify([recu]) });
    if (req.method() === 'POST') envois.push(req.postData());
    return route.fulfill({ status: 201, contentType: 'application/json', headers: ENTETES, body: '[]' });
  });
  const dialogues = [];
  page.on('dialog', (d) => { dialogues.push(d.message()); d.accept(); });
  await page.addInitScript(() => { window.__KC_E2E__ = true; });

  await ouvrirAppli(page);
  await page.waitForFunction(() => !!window.__kcNav?.isReady?.());
  await page.evaluate((amiId) => window.__kcNav.navigate('Discussion', { amiId, pseudo: 'Léo' }), AMI);
  await expect(visible(page.getByText('T’es un *******')).first()).toBeVisible();
  await expect(visible(page.getByText('connard'))).toHaveCount(0);

  const champ = visible(page.getByLabel('Message à Léo')).first();
  await champ.fill('Ferme ta gueule');
  await visible(page.getByText('Envoyer', { exact: true })).first().click();
  await expect.poll(() => dialogues.some((m) => m.includes('mot grossier'))).toBe(true);
  await expect(champ).toHaveValue('Ferme ta gueule');
  expect(envois).toEqual([]);

  // Un message correct part normalement.
  await champ.fill('On révise les fractions ?');
  await visible(page.getByText('Envoyer', { exact: true })).first().click();
  await expect.poll(() => envois.length).toBe(1);
  expect(envois[0]).toContain('On révise les fractions ?');
});
