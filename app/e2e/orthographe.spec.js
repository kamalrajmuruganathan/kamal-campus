/**
 * Chasse aux fautes : série de 10 phrases (bonnes et mauvaises réponses) au niveau Débutant, correction affichée,
 * bilan avec XP, progression enregistrée dans le profil, entraînement sur une seule règle ; niveau Expert
 * (plusieurs fautes à toucher) ; élève de CP.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { test, expect, ouvrirAppli, visible, toucher, ID_TEST } from './outils.js';
import { decouper, localiserFautes, fautesDe, XP_PAR_REPONSE } from '../lib/orthographe/index.js';

const DOSSIER = new URL('../e2e-site/kamal-campus/app/donnees/orthographe/', import.meta.url);
const CAPTURES = process.env.E2E_CAPTURES || '';

function lireIndex() {
  return JSON.parse(readFileSync(new URL('index.json', DOSSIER), 'utf8'));
}

/** Toutes les phrases, par id (chaque phrase porte sa règle). */
function phrasesParId() {
  const m = new Map();
  for (const f of readdirSync(DOSSIER)) {
    const r = /^(.+)\.(debutant|intermediaire|expert)\.json$/.exec(f);
    if (!r) continue;
    for (const p of JSON.parse(readFileSync(new URL(f, DOSSIER), 'utf8'))) m.set(p.id, { ...p, regle: r[1] });
  }
  return m;
}

/** Lit la phrase affichée et renvoie { bloc, phrase, mots, zones }. */
async function phraseAffichee(page, index) {
  const bloc = visible(page.locator('[data-testid^="phrase-"]')).first();
  await expect(bloc).toBeVisible({ timeout: 20_000 });
  const id = (await bloc.getAttribute('data-testid')).slice('phrase-'.length);
  const phrase = index.get(id);
  expect(phrase, `phrase inconnue : ${id}`).toBeTruthy();
  // Les mots affichés sont ceux du découpage.
  const mots = decouper(phrase.texte);
  await expect(bloc.getByRole('button')).toHaveCount(mots.length);
  return { bloc, phrase, mots, zones: fautesDe(phrase).length ? localiserFautes(phrase, mots) : [] };
}

test('chasse aux fautes : série de 10 au niveau Débutant, correction, bilan et XP', async ({ page }) => {
  const index = phrasesParId();
  expect(index.size).toBeGreaterThanOrEqual(1000);
  await ouvrirAppli(page);
  await toucher(page, '🔎 Chasse aux fautes');
  await expect(visible(page.getByText(/règles? maîtrisées? sur \d+/)).first()).toBeVisible({ timeout: 20_000 });
  await visible(page.getByTestId('difficulte-debutant')).click();
  await visible(page.getByTestId('commencer-serie')).click();
  const vues = new Set();
  let justes = 0;
  for (let i = 0; i < 10; i++) {
    await expect(visible(page.getByText(new RegExp(`^Phrase ${i + 1} sur 10 · Débutant`))).first()).toBeVisible();
    const { bloc, phrase, zones } = await phraseAffichee(page, index);
    expect(phrase.difficulte).toBe('debutant');
    expect(fautesDe(phrase).length).toBeLessThanOrEqual(1);
    expect(vues.has(phrase.id), `phrase répétée dans la série : ${phrase.id}`).toBe(false);
    vues.add(phrase.id);
    const bien = i % 3 !== 2; // 1 réponse sur 3 volontairement fausse
    if (bien) {
      if (zones.length) await bloc.getByRole('button').nth(zones[0].debut).click();
      else await visible(page.getByTestId('pas-de-faute')).click();
      await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
      justes++;
    } else {
      if (zones.length) await visible(page.getByTestId('pas-de-faute')).click();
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
  await expect(bilan).toContainText(`+${XP_PAR_REPONSE.debutant * justes} XP`);
  if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/orthographe-bilan.png`, fullPage: true });

  // Progression et niveau enregistrés dans le profil (synchronisés ensuite).
  const profil = await page.evaluate((id) => JSON.parse(localStorage.getItem(`kamal-campus/progression/v1/${id}`)), ID_TEST);
  expect(profil.orthographe.reponses).toBe(10);
  expect(profil.orthographe.justes).toBe(justes);
  expect(profil.orthographe.series).toBe(1);
  expect(profil.orthographe.recentes.length).toBe(10);
  expect(profil.orthographe.difficulte).toBe('debutant');

  // Entraînement sur une seule règle.
  await visible(page.getByRole('button', { name: /S’entraîner : ou ou où/ })).first().click();
  const { phrase } = await phraseAffichee(page, index);
  expect(phrase.regle).toBe('ou-ou');
  await expect(visible(page.getByText(/^Phrase 1 sur 10 · Débutant/)).first()).toBeVisible();
});

test('chasse aux fautes : niveau Expert, plusieurs fautes à toucher puis valider', async ({ page }) => {
  const index = phrasesParId();
  await ouvrirAppli(page);
  await toucher(page, '🔎 Chasse aux fautes');
  await visible(page.getByTestId('difficulte-expert')).click();
  await visible(page.getByTestId('commencer-serie')).click();
  let justes = 0;
  for (let i = 0; i < 10; i++) {
    await expect(visible(page.getByText(new RegExp(`^Phrase ${i + 1} sur 10 · Expert`))).first()).toBeVisible({ timeout: 20_000 });
    const { bloc, phrase, zones } = await phraseAffichee(page, index);
    expect(phrase.difficulte).toBe('expert');
    const bien = i % 4 !== 3;
    if (bien) {
      for (const z of zones) await bloc.getByRole('button').nth(z.debut).click();
      const valider = visible(page.getByTestId('valider-selection'));
      await expect(valider).toContainText(zones.length ? `Valider (${zones.length} mot` : 'Pas de faute');
      await valider.click();
      await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
      if (zones.length > 1) await expect(visible(page.getByText(`Bravo, tu as trouvé les ${zones.length} fautes.`)).first()).toBeVisible();
      justes++;
    } else {
      // Réponse incomplète : on ne touche que la première faute (ou un mot juste s'il n'y a pas de faute).
      if (zones.length > 1) await bloc.getByRole('button').nth(zones[0].debut).click();
      else if (zones.length === 1) { /* « Pas de faute » alors qu'il y en a une */ } else await bloc.getByRole('button').first().click();
      await visible(page.getByTestId('valider-selection')).click();
      await expect(visible(page.getByText('❌ Raté')).first()).toBeVisible();
    }
    for (const f of fautesDe(phrase)) if (f.correction) await expect(visible(page.getByText(f.correction, { exact: true })).first()).toBeVisible();
    if (CAPTURES && zones.length > 1) await page.screenshot({ path: `${CAPTURES}/orthographe-expert.png`, fullPage: true });
    await visible(page.getByTestId('phrase-suivante')).click();
  }
  const bilan = visible(page.getByTestId('bilan-serie'));
  await expect(bilan).toContainText(`${justes} / 10`);
  await expect(bilan).toContainText(`+${XP_PAR_REPONSE.expert * justes} XP`);
});

test('chasse aux fautes : élève de CP, bouton « Écouter » et règles du CP seulement', async ({ page, context }) => {
  await context.addInitScript(() => {
    try { localStorage.setItem('kamal-campus/progression/v1/00000000-0000-4000-8000-00000000e2e0', JSON.stringify({ version: 1, onboardingFait: true, prenom: 'Léo', niveau: 'cp' })); } catch {}
  });
  const reglesCP = lireIndex().regles.filter((r) => r.niveau === 'cp').map((r) => r.id);
  await page.goto('/kamal-campus/app/');
  await toucher(page, '🔎 Chasse aux fautes');
  await expect(visible(page.getByText(new RegExp(`sur ${reglesCP.length}( ·|$)`))).first()).toBeVisible({ timeout: 20_000 });
  await visible(page.getByTestId('commencer-serie')).click();
  await expect(visible(page.getByRole('button', { name: 'Écouter' })).first()).toBeVisible();
  const index = phrasesParId();
  const { phrase } = await phraseAffichee(page, index);
  expect(reglesCP).toContain(phrase.regle);
});
