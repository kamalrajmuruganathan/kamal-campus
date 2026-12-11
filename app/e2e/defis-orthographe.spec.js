/**
 * Défis de la semaine « chasse aux fautes » (à partir du lundi 14/12/2026) : une série de 10 phrases
 * toutes justes fait avancer le défi tiré cette semaine-là (compteurs du profil et écran des défis).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { test, expect, ouvrirAppli, visible, toucher, ID_TEST } from './outils.js';
import { decouper, localiserFautes, fautesDe } from '../lib/orthographe/index.js';
import { idsDefisDeLaSemaine } from '../lib/defisSemaine/index.js';

const DOSSIER = new URL('../e2e-site/kamal-campus/app/donnees/orthographe/', import.meta.url);

function phrasesParId() {
  const m = new Map();
  for (const f of readdirSync(DOSSIER)) {
    const r = /^(.+)\.(debutant|intermediaire|expert)\.json$/.exec(f);
    if (!r) continue;
    for (const p of JSON.parse(readFileSync(new URL(f, DOSSIER), 'utf8'))) m.set(p.id, { ...p, regle: r[1] });
  }
  return m;
}

/** Série de 10 au niveau Débutant, toutes les réponses justes. */
async function serieParfaite(page) {
  const index = phrasesParId();
  await ouvrirAppli(page);
  await toucher(page, '🔎 Chasse aux fautes');
  await visible(page.getByTestId('difficulte-debutant')).click();
  await visible(page.getByTestId('commencer-serie')).click();
  for (let i = 0; i < 10; i++) {
    await expect(visible(page.getByText(new RegExp(`^Phrase ${i + 1} sur 10 · Débutant`))).first()).toBeVisible({ timeout: 20_000 });
    const bloc = visible(page.locator('[data-testid^="phrase-"]')).first();
    const phrase = index.get((await bloc.getAttribute('data-testid')).slice('phrase-'.length));
    const zones = fautesDe(phrase).length ? localiserFautes(phrase, decouper(phrase.texte)) : [];
    if (zones.length) await bloc.getByRole('button').nth(zones[0].debut).click();
    else await visible(page.getByTestId('pas-de-faute')).click();
    await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
    await expect(visible(page.getByText(phrase.explication, { exact: true })).first()).toBeVisible();
    await visible(page.getByTestId('phrase-suivante')).click();
  }
  await expect(visible(page.getByTestId('bilan-serie'))).toContainText('10 / 10');
  return page.evaluate((id) => JSON.parse(localStorage.getItem(`kamal-campus/progression/v1/${id}`)), ID_TEST);
}

async function ouvrirDefis(page) {
  await visible(page.getByRole('button', { name: 'Retour' })).first().click();
  await toucher(page, '🎯 Défis de la semaine');
}

test.describe('semaine du 14/12/2026', () => {
  test.use({ horloge: new Date('2026-12-16T10:00:00+01:00') });
  test('défi « Réponds juste à 25 phrases » : 10/25 après une série parfaite', async ({ page }) => {
    expect(idsDefisDeLaSemaine('2026-12-16')).toContain('orthoJustes');
    const profil = await serieParfaite(page);
    expect(profil.semaine.debut).toBe('2026-12-14');
    expect(profil.semaine.compteurs).toMatchObject({ orthoJustes: 10, orthographe: 1, orthoParfaite: 1 });
    await ouvrirDefis(page);
    await expect(visible(page.getByText(/^Réponds juste à 25\s+phrases de la chasse aux fautes$/)).first()).toBeVisible();
    await expect(visible(page.getByText(/^10\/25 · bonus/)).first()).toBeVisible();
    await expect(visible(page.getByText('Chasse aux fautes ›')).first()).toBeVisible();
  });
});

test.describe('semaine du 21/12/2026', () => {
  test.use({ horloge: new Date('2026-12-22T10:00:00+01:00') });
  test('défi « Termine 2 séries sans erreur » : 1/2 après une série parfaite', async ({ page }) => {
    expect(idsDefisDeLaSemaine('2026-12-22')).toContain('orthoParfaite');
    await serieParfaite(page);
    await ouvrirDefis(page);
    await expect(visible(page.getByText(/^Termine 2\s+séries de la chasse aux fautes sans erreur$/)).first()).toBeVisible();
    await expect(visible(page.getByText(/^1\/2 · bonus/)).first()).toBeVisible();
  });
});
