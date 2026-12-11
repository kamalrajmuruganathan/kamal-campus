/**
 * Vocabulaire : série de 10 questions en anglais (Débutant) avec bonnes et mauvaises réponses, correction, bilan,
 * XP et progression enregistrée dans le profil ; allemand Expert sur un thème (article exigé) ; espagnol
 * (accents exigés, lettres accentuées à toucher), bouton « Écouter » et « Signaler une erreur ».
 */
import { readFileSync, readdirSync } from 'node:fs';
import { test, expect, ouvrirAppli, visible, toucher, ID_TEST } from './outils.js';
import { analyserExemple, sansPrecision, xpSerie, separerArticle, normaliser } from '../lib/vocabulaire/index.js';

const DOSSIER = new URL('../e2e-site/kamal-campus/app/donnees/vocabulaire/', import.meta.url);

/** Tous les mots d'une langue, par id. */
function motsParId(langue) {
  const m = new Map();
  const d = new URL(`${langue}/`, DOSSIER);
  for (const f of readdirSync(d)) {
    if (f === 'index.json') continue;
    for (const mot of JSON.parse(readFileSync(new URL(f, d), 'utf8'))) m.set(mot.id, mot);
  }
  return m;
}

/** La question affichée : { id, type, mot }. */
async function questionAffichee(page, index) {
  const bloc = visible(page.locator('[data-testid^="question-"]')).first();
  await expect(bloc).toBeVisible({ timeout: 20_000 });
  const tid = (await bloc.getAttribute('data-testid')).slice('question-'.length);
  const [id, type] = tid.split(':');
  const mot = index.get(id);
  expect(mot, `mot inconnu : ${id}`).toBeTruthy();
  return { id, type, mot };
}

/** Bonne réponse à taper pour une question écrite. */
function bonneReponse(type, mot) {
  if (type === 'langue-vers-fr') return sansPrecision(mot.fr);
  if (type === 'trous') return analyserExemple(mot.exemple).trou;
  return mot.mot;
}

async function repondreQcm(page, mot, bien) {
  const bonnes = [sansPrecision(mot.fr), mot.mot];
  let bonne = -1;
  for (let i = 0; i < 4; i++) {
    const t = (await visible(page.getByTestId(`choix-${i}`)).first().innerText()).trim();
    if (bonnes.includes(t)) bonne = i;
  }
  expect(bonne, 'bonne réponse parmi les choix').toBeGreaterThanOrEqual(0);
  await visible(page.getByTestId(`choix-${bien ? bonne : (bonne + 1) % 4}`)).first().click();
}

async function ecrire(page, texteSaisi) {
  const champ = visible(page.getByTestId('saisie')).first();
  await champ.fill(texteSaisi);
  await visible(page.getByTestId('verifier')).first().click();
}

test('vocabulaire : série de 10 en anglais (Débutant), correction, bilan, XP et profil', async ({ page }) => {
  const index = motsParId('anglais');
  expect(index.size).toBeGreaterThanOrEqual(1400);
  await ouvrirAppli(page);
  await toucher(page, '🗣️ Vocabulaire');
  await visible(page.getByTestId('langue-anglais')).click();
  await visible(page.getByTestId('difficulte-debutant')).click();
  await expect(visible(page.getByText('Les thèmes')).first()).toBeVisible({ timeout: 20_000 });
  // Élève de 3e : les thèmes de lycée ne sont pas proposés.
  await expect(visible(page.getByTestId('theme-famille'))).toHaveCount(1);
  await expect(visible(page.getByTestId('theme-identites'))).toHaveCount(0);
  await visible(page.getByTestId('commencer-serie')).click();
  let justes = 0;
  const vus = new Set();
  for (let i = 0; i < 10; i++) {
    await expect(visible(page.getByText(new RegExp(`^Question ${i + 1} sur 10 · Anglais · Débutant`))).first()).toBeVisible({ timeout: 20_000 });
    const { id, type, mot } = await questionAffichee(page, index);
    expect(mot.niveau).toBe('debutant');
    expect(vus.has(id), `mot répété : ${id}`).toBe(false);
    vus.add(id);
    const bien = i % 4 !== 3;
    if (type === 'qcm') await repondreQcm(page, mot, bien);
    else await ecrire(page, bien ? bonneReponse(type, mot) : 'zzz');
    await expect(visible(page.getByText(bien ? '✅ Bravo !' : '❌ Raté')).first()).toBeVisible();
    if (bien) justes++;
    await expect(visible(page.getByTestId('correction')).first()).toContainText(mot.mot);
    await expect(visible(page.getByRole('button', { name: /Écouter en anglais/ })).first()).toBeVisible();
    await expect(visible(page.getByText('⚠️ Signaler une erreur', { exact: false })).first()).toBeVisible();
    await visible(page.getByTestId('question-suivante')).click();
  }
  const bilan = visible(page.getByTestId('bilan-serie'));
  await expect(bilan).toBeVisible();
  await expect(bilan).toContainText(`${justes} / 10`);
  await expect(bilan).toContainText(`+${xpSerie(justes, 10, 'debutant')} XP`);

  const profil = await page.evaluate((u) => JSON.parse(localStorage.getItem(`kamal-campus/progression/v1/${u}`)), ID_TEST);
  expect(profil.vocabulaire.reponses).toBe(10);
  expect(profil.vocabulaire.justes).toBe(justes);
  expect(profil.vocabulaire.series).toBe(1);
  expect(Object.keys(profil.vocabulaire.mots).length).toBe(10);
  expect(profil.vocabulaire.historique[0]).toMatchObject({ langue: 'anglais', justes, total: 10, difficulte: 'debutant' });
  expect(profil.xpParMatiere.anglais).toBe(xpSerie(justes, 10, 'debutant'));
  await expect(visible(page.getByText('Mes dernières séries')).first()).toBeVisible();
});

test('vocabulaire : allemand Expert sur un thème, article exigé', async ({ page }) => {
  const index = motsParId('allemand');
  await ouvrirAppli(page);
  await toucher(page, '🗣️ Vocabulaire');
  await visible(page.getByTestId('langue-allemand')).click();
  await visible(page.getByTestId('difficulte-expert')).click();
  await visible(page.getByRole('button', { name: 'S’entraîner : Les animaux' })).first().click();
  let sansArticle = false;
  for (let i = 0; i < 10; i++) {
    await expect(visible(page.getByText(new RegExp(`^Question ${i + 1} sur 10 · Allemand · Expert · Les animaux`))).first()).toBeVisible({ timeout: 20_000 });
    const { id, type, mot } = await questionAffichee(page, index);
    expect(id).toMatch(/^de-animaux-/);
    expect(mot.niveau).toBe('expert');
    if (type === 'qcm') {
      await repondreQcm(page, mot, true);
      await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
    } else if (type === 'fr-vers-langue' && mot.type === 'nom' && !sansArticle) {
      await expect(visible(page.getByText('Traduis en allemand (avec l’article).')).first()).toBeVisible();
      const { nom } = separerArticle(normaliser(mot.mot, 'allemand'), 'allemand');
      await ecrire(page, mot.mot.slice(mot.mot.length - nom.length));
      await expect(visible(page.getByText('❌ Raté')).first()).toBeVisible();
      await expect(visible(page.getByText(`Il manque l’article : « ${mot.mot} ».`)).first()).toBeVisible();
      sansArticle = true;
    } else {
      await ecrire(page, bonneReponse(type, mot));
      await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
    }
    await visible(page.getByTestId('question-suivante')).click();
  }
  await expect(visible(page.getByTestId('bilan-serie'))).toBeVisible();
  expect(sansArticle, 'au moins une traduction d’un nom vers l’allemand').toBe(true);
});

test('vocabulaire : espagnol, accents exigés et lettres accentuées à toucher', async ({ page }) => {
  const index = motsParId('espagnol');
  await ouvrirAppli(page);
  await toucher(page, '🗣️ Vocabulaire');
  await visible(page.getByTestId('langue-espagnol')).click();
  await visible(page.getByTestId('difficulte-intermediaire')).click();
  await visible(page.getByRole('button', { name: 'S’entraîner : Les animaux' })).first().click();
  let accent = false;
  for (let i = 0; i < 10; i++) {
    const { type, mot } = await questionAffichee(page, index);
    if (type === 'qcm') await repondreQcm(page, mot, true);
    else if (!accent && type !== 'langue-vers-fr' && /[áéíóúñ]/.test(bonneReponse(type, mot))) {
      // Sans accent : refusé, avec le rappel.
      const juste = bonneReponse(type, mot);
      await ecrire(page, juste.normalize('NFD').replace(/[̀-ͯ]/g, ''));
      await expect(visible(page.getByText('❌ Raté')).first()).toBeVisible();
      await expect(visible(page.getByText(/Attention aux accents/)).first()).toBeVisible();
      accent = true;
    } else if (type !== 'langue-vers-fr' && /[áéíóúñ]/.test(bonneReponse(type, mot))) {
      // Avec les boutons de lettres accentuées.
      const juste = bonneReponse(type, mot);
      const champ = visible(page.getByTestId('saisie')).first();
      const k = juste.search(/[áéíóúñ]/);
      await champ.fill(juste.slice(0, k));
      await visible(page.getByRole('button', { name: `Ajouter la lettre ${juste[k]}` })).first().click();
      await champ.press('End');
      await champ.pressSequentially(juste.slice(k + 1));
      await visible(page.getByTestId('verifier')).first().click();
      await expect(visible(page.getByText('✅ Bravo !')).first()).toBeVisible();
    } else await ecrire(page, bonneReponse(type, mot));
    await visible(page.getByTestId('question-suivante')).click();
  }
  await expect(visible(page.getByTestId('bilan-serie'))).toBeVisible();
});
