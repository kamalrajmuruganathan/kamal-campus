/**
 * Grand balayage des ÉCRANS (lancé à la demande) :
 *
 *   E2E_BALAYAGE=1 npx playwright test e2e/balayage/ecrans
 *
 * Le robot ouvre chaque écran de l'appli, puis touche un à un chacun de ses boutons (sauf ceux qui
 * suppriment, déconnectent, envoient ou partagent), et revient. Relevé : erreurs JavaScript / console,
 * « undefined », « NaN », « [object Object] », formules en erreur.
 * Rapport : e2e-balayage/ecrans-<écran>.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, APPLI, profilTest } from '../outils.js';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RAPPORTS = path.resolve(ICI, '../../e2e-balayage');

const ACTIF = !!process.env.E2E_BALAYAGE;

/** Écrans ouverts directement, avec leurs paramètres. */
const ECRANS = [
  ['Accueil'], ['Profil'], ['Recherche'], ['Favoris'], ['Revision'], ['RevisionSRS'], ['Statistiques'], ['RecapHebdo'],
  ['Badges'], ['Enigmes'], ['LecteurAllumettes'], ['Resolveur'], ['Outils'], ['Formulaires'], ['Sujets'], ['BacBlanc'],
  ['Duel'], ['Ligue'], ['Defi'], ['Defis'], ['Express'], ['ModeExamen'], ['ExamenSurMesure'], ['ModeErreurs'],
  ['CarnetExercices'], ['Annales'], ['Planning'], ['APropos'], ['Amis'], ['Controle'], ['Classement'], ['EspaceParent'],
  ['EspaceEnseignant'], ['MesClasses'], ['Dictees'], ['Orthographe'], ['Conjugaison'], ['Vocabulaire'], ['CalculMental'], ['Vacances'], ['DefisSemaine'], ['Positionnement'],
  ['Chapitres', { niveau: 'troisieme', parcours: 'maths', titre: 'Mathématiques' }],
  ['Chapitres', { niveau: 'cp', parcours: 'francais', titre: 'Français' }],
  ['Chapitre', { id: '3e-math-puissances', titre: 'Puissances' }],
  ['Podcast', { id: '3e-math-puissances', titre: 'Puissances' }],
  ['Discussion', { amiId: '00000000-0000-4000-8000-0000000000a1', pseudo: 'Ami test' }],
];

/** Boutons jamais touchés par le robot (actions définitives ou qui sortent de l'appli). */
const DANGEREUX = /d[ée]connect|supprim|effac|r[ée]initialis|retirer|refuser|quitter|abandon|partager|imprimer|t[ée]l[ée]charg|sans internet|signaler|bloquer|envoyer|copier|e-mail|mot de passe|changer de compte|vider|annuler le|^retour$/i;

const MOTS_INTERDITS = /\bundefined\b|\bNaN\b|\[object Object\]/;
const extrait = (t, i) => t.slice(Math.max(0, i - 60), i + 60).replace(/\s+/g, ' ').trim();

async function ouvrir(page, nom, params) {
  await page.evaluate(
    ({ nom, params }) => {
      const routes = nom === 'Accueil' ? [{ name: 'Accueil' }] : [{ name: 'Accueil' }, { name: nom, params }];
      window.__kcNav.reset({ index: routes.length - 1, routes });
    },
    { nom, params: params ?? {} },
  );
  await page.waitForTimeout(900);
}

async function inspecter(page, lieu, problemes) {
  const t = await page.evaluate(() => document.body.innerText);
  const m = t.match(MOTS_INTERDITS);
  if (m) problemes.push({ lieu, type: 'texte-ecran', detail: extrait(t, m.index) });
  for (const f of page.frames()) {
    if (f === page.mainFrame()) continue;
    const r = await f
      .evaluate(() => {
        const err = [...document.querySelectorAll('.katex-error')].map((e) => e.getAttribute('title') || e.textContent).slice(0, 2);
        const c = document.body?.cloneNode(true);
        c?.querySelectorAll('.katex, script, style, svg, pre, code').forEach((n) => n.remove());
        return { err, texte: c?.innerText ?? '' };
      })
      .catch(() => null);
    if (!r) continue;
    for (const e of r.err) problemes.push({ lieu, type: 'katex', detail: e });
    const m2 = r.texte.match(MOTS_INTERDITS);
    if (m2) problemes.push({ lieu, type: 'texte-cadre', detail: extrait(r.texte, m2.index) });
  }
}

/** Libellés des boutons visibles de l'écran courant (dans l'ordre). */
async function boutons(page) {
  return page.evaluate(() => {
    const vus = [];
    for (const el of document.querySelectorAll('[role="button"], button, a[href]')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || st.display === 'none') continue;
      // Écrans de la pile masqués derrière l'écran courant : ignorés.
      if (el.closest('[aria-hidden="true"]')) continue;
      const nom = (el.getAttribute('aria-label') || el.innerText || '').trim().replace(/\s+/g, ' ');
      if (nom) vus.push(nom.slice(0, 80));
    }
    return vus;
  });
}

test.describe('balayage des écrans', () => {
  test.skip(!ACTIF, 'Grand balayage : lancer avec E2E_BALAYAGE=1');
  test.use({ profil: profilTest('troisieme', { xp: 120, serie: 3 }) });

  for (const [nom, params] of ECRANS) {
    const cle = params?.id ?? params?.parcours ?? '';
    test(`écran ${nom}${cle ? ` (${cle})` : ''}`, async ({ page, context, erreurs }) => {
      test.setTimeout(300_000);
      // Liens externes (annales, mentions…) : l'onglet ouvert est refermé aussitôt.
      context.on('page', (p) => p.close().catch(() => {}));
      await page.addInitScript(() => { window.__KC_E2E__ = true; window.print = () => {}; });
      await page.goto(APPLI);
      await expect(page.getByText('Choisis ton niveau', { exact: false }).first()).toBeVisible({ timeout: 30_000 });
      await page.waitForFunction(() => !!window.__kcNav?.isReady?.());

      const problemes = [];
      const noterJs = (lieu, avant) => { for (const e of erreurs.slice(avant)) problemes.push({ lieu, type: 'js', detail: e }); };

      let avant = erreurs.length;
      await ouvrir(page, nom, params);
      await inspecter(page, nom, problemes);
      noterJs(nom, avant);

      const liste = await boutons(page);
      const aToucher = [...new Set(liste)].filter((b) => !DANGEREUX.test(b)).slice(0, 50);
      for (const libelle of aToucher) {
        avant = erreurs.length;
        await ouvrir(page, nom, params);
        const lieu = `${nom} → « ${libelle} »`;
        const cible = page
          .locator('[role="button"], button, a[href]')
          .filter({ visible: true })
          .filter({ hasText: libelle.length > 1 ? libelle.slice(0, 40) : libelle });
        const parNom = page.getByLabel(libelle, { exact: true }).filter({ visible: true });
        const el = (await parNom.count()) ? parNom.first() : cible.first();
        try {
          await el.click({ timeout: 3000 });
        } catch {
          continue; // bouton recouvert ou disparu : pas un défaut en soi
        }
        await page.waitForTimeout(700);
        await inspecter(page, lieu, problemes);
        noterJs(lieu, avant);
      }

      erreurs.length = 0;
      const vus = new Set();
      const uniques = problemes.filter((p) => { const k = `${p.type}|${p.detail}`; if (vus.has(k)) return false; vus.add(k); return true; });
      fs.mkdirSync(RAPPORTS, { recursive: true });
      fs.writeFileSync(path.join(RAPPORTS, `ecrans-${nom}${cle ? `-${cle}` : ''}.json`), JSON.stringify(uniques, null, 1));
      expect(uniques, `problèmes relevés sur ${nom}`).toEqual([]);
    });
  }
});
