/**
 * « 📨 Inviter un ami » (accueil) : message affiché, feuille de partage du téléphone,
 * liens WhatsApp et SMS, copie dans le presse-papiers ; sans feuille de partage
 * (ordinateur), « Partager » copie le message.
 */
import { test, expect, ouvrirAppli, visible, toucher, ADRESSE } from './outils.js';
import { messageInvitation, lienWhatsApp, lienSms } from '../lib/invitation/index.js';

// Le lien partagé est l'adresse du site visé (GitHub Pages, ou Cloudflare après outils/adapter-adresse.mjs).
const MESSAGE = messageInvitation(ADRESSE);

const CAPTURES = process.env.E2E_CAPTURES || '';

/** Espionne navigator.share et window.open (aucune appli ni aucun onglet ne s'ouvre vraiment). */
async function espionner(page, { partage = true } = {}) {
  await page.addInitScript((avecPartage) => {
    window.__partages = [];
    window.__ouvertures = [];
    if (avecPartage) {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: (donnees) => { window.__partages.push(donnees); return Promise.resolve(); },
      });
    } else {
      Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    }
    window.open = (url, cible) => { window.__ouvertures.push([url, cible]); return null; };
  }, partage);
}

async function ouvrirInvitation(page) {
  await ouvrirAppli(page);
  await toucher(page, '📨 Inviter un ami');
  await expect(visible(page.getByTestId('message-invitation')).first()).toBeVisible({ timeout: 20_000 });
}

test('inviter un ami : message, partage, WhatsApp, SMS et copie', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
  await espionner(page);
  await ouvrirInvitation(page);
  const message = MESSAGE;
  expect(message).toContain(ADRESSE);
  await expect(visible(page.getByTestId('message-invitation')).first()).toHaveText(message);
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/inviter-ami.png`, fullPage: true });

  // Feuille de partage du téléphone : le message complet (lien compris).
  await visible(page.getByTestId('partager-invitation')).first().click();
  await expect(visible(page.getByTestId('retour-invitation')).first()).toHaveText('✅ Merci de faire connaître Kamal Campus !');
  expect(await page.evaluate(() => window.__partages)).toEqual([{ title: 'Kamal Campus', text: message }]);

  // WhatsApp : nouvel onglet wa.me ; SMS : même page (le navigateur passe la main à Messages).
  await visible(page.getByTestId('inviter-whatsapp')).first().click();
  await visible(page.getByTestId('inviter-sms')).first().click();
  await expect.poll(() => page.evaluate(() => window.__ouvertures.length)).toBe(2);
  const [whatsapp, sms] = await page.evaluate(() => window.__ouvertures);
  expect(whatsapp).toEqual([lienWhatsApp(message), '_blank']);
  expect(sms).toEqual([lienSms(message), '_self']);
  expect(new URL(whatsapp[0]).searchParams.get('text')).toBe(message);

  // Copie dans le presse-papiers.
  await visible(page.getByTestId('copier-invitation')).first().click();
  await expect(visible(page.getByTestId('retour-invitation')).first()).toHaveText(/^✅ Message copié/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(message);
});

test('sans feuille de partage (ordinateur), « Partager » copie le message', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
  await espionner(page, { partage: false });
  await ouvrirInvitation(page);
  await visible(page.getByTestId('partager-invitation')).first().click();
  await expect(visible(page.getByTestId('retour-invitation')).first()).toHaveText(/^✅ Message copié/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(MESSAGE);
});
