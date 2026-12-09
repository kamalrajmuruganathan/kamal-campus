/**
 * Chasse aux fautes : une série de 10 phrases (bonnes et mauvaises réponses), correction affichée,
 * bilan avec XP, progression enregistrée dans le profil, entraînement sur une seule règle.
 */
import { readFileSync } from 'node:fs';
import { test, expect, ouvrirAppli, visible, toucher, ID_TEST } from './outils.js';
import { decouper, localiserFaute } from '../lib/orthographe/index.js';

const FICHIER = new URL('../e2e-site/kamal-campus/app/donnees/orthographe.json', import.meta.url);
const CAPTURES = process.env.E2E_CAPTURES || '';

function phrasesParId() {
  const { phrases } = JSON.parse(readFileSync(FICHIER, 'utf8'));
  const m = new Map();
  for (const [regle, liste] of Object.entries(phrases)) for (const p of liste) m.set(p.id, { ...p, regle });
  return m;
}

/** Lit la phrase affichée et renvoie { phrase, zone }. */
async function phraseAffichee(page, index) {
  const bloc = visible(page.locator('[data-testid^="phrase-"]')).first();
  await expect(bloc).toBeVisible({ timeout: 20_000 });
  const id = (await bloc.getAttribute('data-testid')).slice('phrase-'.length);
  const phrase = index.get(id);
  expect(phrase, `phrase inconnue : ${id}`).toBeTruthy();
  // Les mots affichés sont ceux du découpage.
  const mots = decouper(phrase.texte);
  await expect(bloc.getByRole('button')).toHaveCount(mots.length);
  return { bloc, phrase, mots, zone: phrase.faute ? localiserFaute(phrase, mots) : null };
}

test('chasse aux fautes : série de 10, correction, bilan et XP', async ({ page }) => {
  const index = phrasesParId();
  expect(index.size).toBeGreaterThanOrEqual(990);
  await ouvrirAppli(page);
  await toucher(page, '🔎 Chasse aux fautes');
  await expect(visible(page.getByText(/règles? maîtrisées? sur \d+/)).first()).toBeVisible({ timeout: 20_000 });
  await visible(page.getByTestId('commencer-serie')).click();
  const vues = new Set();
  let justes = 0;
  for (let i = 0; i < 10; i++) {
    await expect(visible(page.getByText(new RegExp(`^Phrase ${i + 1} sur 10`))).first()).toBeVisible();
    const { bloc, phrase, zone } = await phraseAffichee(page, index);
    expect(vues.has(phrase.id), `phrase répétée dans la série : ${phrase.id}`).toBe(false);
    vues.add(phrase.id);
    const bien = i % 3 !== 2; // 1 réponse sur 3 volontairement fausse
    if (bien) {
      if (zone) await bloc.getByRole('button').nth(zone.debut).click();
      else await visible(page.getByTestId('pas-de-faute')).click();
      await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
      justes++;
    } else {
      if (zone) await visible(page.getByTestId('pas-de-faute')).click();
      else await bloc.getByRole('button').first().click();
      await expect(visible(page.getByText('❌ Raté')).first()).toBeVisible();
    }
    // Correction : explication et règle affichées ; la correction apparaît dans la phrase.
    await expect(visible(page.getByText(phrase.explication, { exact: true })).first()).toBeVisible();
    if (phrase.faute?.correction) await expect(visible(page.getByText(phrase.faute.correction, { exact: true })).first()).toBeVisible();
    if (CAPTURES && i === 0) await page.screenshot({ path: `${CAPTURES}/orthographe-correction.png`, fullPage: true });
    await visible(page.getByTestId('phrase-suivante')).click();
  }
  const bilan = visible(page.getByTestId('bilan-serie'));
  await expect(bilan).toBeVisible();
  await expect(bilan).toContainText(`${justes} / 10`);
  await expect(bilan).toContainText(`+${2 * justes} XP`);
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/orthographe-bilan.png`, fullPage: true });

  // Progression enregistrée dans le profil (synchronisée ensuite).
  const profil = await page.evaluate((id) => JSON.parse(localStorage.getItem(`kamal-campus/progression/v1/${id}`)), ID_TEST);
  expect(profil.orthographe.reponses).toBe(10);
  expect(profil.orthographe.justes).toBe(justes);
  expect(profil.orthographe.series).toBe(1);
  expect(profil.orthographe.recentes.length).toBe(10);

  // Entraînement sur une seule règle.
  await visible(page.getByRole('button', { name: /S’entraîner : ou ou où/ })).first().click();
  const { phrase } = await phraseAffichee(page, index);
  expect(phrase.regle).toBe('ou-ou');
  await expect(visible(page.getByText(/^Phrase 1 sur 10 · ou ou où/)).first()).toBeVisible();
});

test('chasse aux fautes : élève de CP, bouton « Écouter » et règles du CP seulement', async ({ page, context }) => {
  await context.addInitScript(() => {
    try { localStorage.setItem('kamal-campus/progression/v1/00000000-0000-4000-8000-00000000e2e0', JSON.stringify({ version: 1, onboardingFait: true, prenom: 'Léo', niveau: 'cp' })); } catch {}
  });
  await page.goto('/kamal-campus/app/');
  await toucher(page, '🔎 Chasse aux fautes');
  await expect(visible(page.getByText(/sur 4$|sur 4 ·/)).first()).toBeVisible({ timeout: 20_000 });
  await visible(page.getByTestId('commencer-serie')).click();
  await expect(visible(page.getByRole('button', { name: 'Écouter' })).first()).toBeVisible();
  const index = phrasesParId();
  const { phrase } = await phraseAffichee(page, index);
  expect(['maj-debut', 'maj-noms', 'm-mbp', 'pluriel-s']).toContain(phrase.regle);
});
