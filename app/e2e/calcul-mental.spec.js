/**
 * Calcul mental : carte de l'accueil, série de 10 au clavier de l'écran (bonnes et mauvaises réponses,
 * virgule, signe moins), bilan avec score, XP et record ; profil enregistré ; mode « 60 secondes »
 * avec horloge simulée ; clavier de l'ordinateur ; élève de CP (pas de virgule ni de signe moins).
 */
import { test, expect, ouvrirAppli, visible, toucher, ID_TEST, profilTest } from './outils.js';
import { lireNombre, XP_PAR_BONNE, BONUS_SANS_FAUTE } from '../lib/calculMental/index.js';

const CAPTURES = process.env.E2E_CAPTURES || '';

/** La question affichée et sa réponse (exposées seulement pendant les tests). */
async function questionAffichee(page, numero) {
  await expect.poll(() => page.evaluate(() => window.__kcCalcul?.id ?? null), { timeout: 20_000 }).toBe(numero);
  const q = await page.evaluate(() => window.__kcCalcul);
  await expect(visible(page.getByTestId('question')).first()).toContainText(q.enonce.replace(/ /g, ' ').split(' ')[0]);
  return q;
}

/** Tape une réponse avec les touches de l'écran. */
async function taper(page, texte) {
  for (const c of texte.replace(/ /g, '')) {
    const k = c === '.' ? ',' : c;
    await visible(page.getByTestId(`touche-${k}`)).first().click();
  }
}

/** Une réponse fausse mais bien écrite : la bonne réponse + 1 (sans virgule ni signe). */
function fausse(reponse) {
  const v = lireNombre(reponse);
  return String(Math.floor(Math.abs(v.n / v.d)) + 1);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { window.__KC_E2E__ = true; });
});

test('calcul mental : série de 10 (Intermédiaire, 3e), correction, bilan, XP et record', async ({ page }) => {
  await ouvrirAppli(page);
  await toucher(page, '🧮 Calcul mental');
  await expect(visible(page.getByTestId('classe-actuelle'))).toHaveText('Classe : Troisième');
  await visible(page.getByTestId('difficulte-intermediaire')).click();
  await expect(visible(page.getByTestId('records'))).toContainText('pas encore de record');
  await visible(page.getByTestId('mode-serie')).click();
  // Clavier de 3e : signe moins, virgule, barre de fraction.
  for (const k of ['−', ',', '/', '0', '9']) await expect(visible(page.getByTestId(`touche-${k}`)).first()).toBeVisible();

  let justes = 0;
  for (let i = 1; i <= 10; i++) {
    await expect(visible(page.getByTestId('entete-partie'))).toHaveText(`Question ${i} sur 10 · Intermédiaire`);
    const q = await questionAffichee(page, i);
    const bien = i % 4 !== 0;
    if (bien) {
      await taper(page, q.reponse);
      justes++;
    } else {
      await taper(page, fausse(q.reponse));
    }
    await expect(visible(page.getByTestId('saisie'))).not.toContainText('…');
    if (CAPTURES && i === 1) await page.screenshot({ path: `${CAPTURES}/calcul-mental-question.png`, fullPage: true });
    await visible(page.getByTestId('valider')).click();
    if (i < 10) {
      const retour = visible(page.getByTestId('retour'));
      if (bien) await expect(retour).toContainText('✅ Juste !');
      else await expect(retour).toContainText(`❌ `);
    }
  }
  const bilan = visible(page.getByTestId('bilan'));
  await expect(bilan).toBeVisible();
  await expect(bilan).toContainText(`${justes} / 10`);
  await expect(bilan).toContainText(`+${XP_PAR_BONNE.intermediaire * justes} XP`);
  await expect(visible(page.getByTestId('nouveau-record'))).toBeVisible();
  // Correction : les réponses fausses montrent la bonne réponse.
  await expect(visible(page.getByTestId('correction-4'))).toContainText('Correction :');
  await expect(visible(page.getByTestId('correction-1'))).toContainText('✅');
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/calcul-mental-bilan.png`, fullPage: true });

  // Profil : partie, record et niveau enregistrés (synchronisés ensuite) ; XP crédités.
  const profil = await page.evaluate((id) => JSON.parse(localStorage.getItem(`kamal-campus/progression/v1/${id}`)), ID_TEST);
  const cm = profil.calculMental;
  expect(cm.parties).toBe(1);
  expect(cm.difficulte).toBe('intermediaire');
  expect(cm.historique[0]).toMatchObject({ classe: 'troisieme', difficulte: 'intermediaire', mode: 'serie', justes, total: 10 });
  expect(cm.records['troisieme|intermediaire|serie'].justes).toBe(justes);
  expect(profil.xp).toBe(XP_PAR_BONNE.intermediaire * justes);
  expect(profil.historique[0].titre).toBe('Calcul mental');
  expect(profil.semaine.compteurs.calcul).toBe(1);

  // Rejouer : une nouvelle série commence. Puis accueil du module : le record est affiché.
  await visible(page.getByTestId('rejouer')).click();
  await questionAffichee(page, 1);
  await expect(visible(page.getByTestId('entete-partie'))).toHaveText('Question 1 sur 10 · Intermédiaire');
});

test('calcul mental : record et dernières parties affichés sur l’accueil du module', async ({ page }) => {
  await ouvrirAppli(page);
  await toucher(page, '🧮 Calcul mental');
  await visible(page.getByTestId('mode-serie')).click();
  for (let i = 1; i <= 10; i++) {
    const q = await questionAffichee(page, i);
    await taper(page, q.reponse);
    await visible(page.getByTestId('valider')).click();
  }
  await expect(visible(page.getByTestId('bilan'))).toContainText('10 / 10');
  await visible(page.getByRole('button', { name: 'Changer de niveau' })).click();
  await expect(visible(page.getByTestId('records'))).toContainText('Série de 10 : 10/10 en');
  await expect(visible(page.getByText('Dernières parties')).first()).toBeVisible();
});

test.describe('avec horloge simulée', () => {
  test.use({ horloge: null });

  test('calcul mental : 60 secondes au clavier de l’ordinateur, fin automatique', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-11-04T10:00:00+01:00') });
    await ouvrirAppli(page);
    await toucher(page, '🧮 Calcul mental');
    await visible(page.getByTestId('difficulte-expert')).click();
    await visible(page.getByTestId('mode-chrono')).click();
    await expect(visible(page.getByTestId('chrono'))).toContainText('60');
    for (let i = 1; i <= 5; i++) {
      const q = await questionAffichee(page, i);
      await page.keyboard.type(q.reponse.replace(/ /g, '').replace('−', '-').replace(',', '.'));
      await page.keyboard.press('Enter');
    }
    await expect(visible(page.getByTestId('entete-partie'))).toHaveText('5 bonnes réponses · Expert');
    await page.clock.runFor(61_000);
    const bilan = visible(page.getByTestId('bilan'));
    await expect(bilan).toBeVisible();
    await expect(bilan).toContainText('5 bonnes réponses en 60');
    await expect(bilan).toContainText(`+${XP_PAR_BONNE.expert * 5} XP`);
    const profil = await page.evaluate((id) => JSON.parse(localStorage.getItem(`kamal-campus/progression/v1/${id}`)), ID_TEST);
    expect(profil.calculMental.records['troisieme|expert|chrono']).toMatchObject({ justes: 5, total: 5 });
  });
});

test.describe('élève de CP', () => {
  test.use({ profil: profilTest('cp') });

  test('calcul mental : CP, pas de virgule ni de signe moins, série sans faute avec bonus', async ({ page }) => {
    await ouvrirAppli(page);
    await toucher(page, '🧮 Calcul mental');
    await expect(visible(page.getByTestId('classe-actuelle'))).toHaveText('Classe : CP');
    await visible(page.getByTestId('mode-serie')).click();
    await expect(visible(page.getByTestId('touche-7')).first()).toBeVisible();
    for (const k of ['−', ',', '/']) await expect(visible(page.getByTestId(`touche-${k}`))).toHaveCount(0);
    for (let i = 1; i <= 10; i++) {
      const q = await questionAffichee(page, i);
      expect(q.reponse).toMatch(/^\d+$/);
      await taper(page, q.reponse);
      await visible(page.getByTestId('valider')).click();
    }
    const bilan = visible(page.getByTestId('bilan'));
    await expect(bilan).toContainText('10 / 10');
    await expect(bilan).toContainText(`+${XP_PAR_BONNE.debutant * 10 + BONUS_SANS_FAUTE} XP`);
    // Changer de classe depuis l'accueil du module.
    await visible(page.getByRole('button', { name: 'Changer de niveau' })).click();
    await visible(page.getByTestId('changer-classe')).click();
    await visible(page.getByTestId('classe-terminale')).click();
    await expect(visible(page.getByTestId('classe-actuelle'))).toHaveText('Classe : Terminale');
  });
});
