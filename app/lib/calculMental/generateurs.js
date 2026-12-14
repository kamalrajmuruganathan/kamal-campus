/**
 * Calcul mental — générateurs de questions.
 *
 * Chaque générateur reçoit `rand` (nombre au hasard dans [0, 1[) et des paramètres,
 * et renvoie { type, enonce, valeur, correction } :
 *  - `enonce` : ce qui est affiché (calcul pur « 7 × 8 », ou phrase courte) ;
 *  - `valeur` : la réponse exacte, fraction irréductible {n, d} ;
 *  - `correction` : la réponse rédigée (« 7 × 8 = 56 »).
 * La réponse est recalculée indépendamment, à partir du seul énoncé, par
 * lib/calculMental/calculMental.test.js.
 */

import {
  MOINS, ESPACE, q, plus, moins, fois, divise, ecrire, par, barre, exposant, indice, pgcd,
} from './nombres.js';

export function entier(rand, a, b) {
  return a + Math.floor(rand() * (b - a + 1));
}
export function choisir(rand, liste) {
  return liste[Math.floor(rand() * liste.length)];
}
const pile = (rand) => rand() < 0.5;

/** Répète `tirer` jusqu'à ce que `ok` soit vrai (paramètres toujours réalisables). */
function tirage(tirer, ok) {
  for (let i = 0; i < 2000; i += 1) {
    const v = tirer();
    if (ok(v)) return v;
  }
  throw new Error('calcul mental : paramètres irréalisables');
}

const E = (x) => ecrire(q(x)); // entier écrit en français
const P = (x) => par(q(x)); // entier, entre parenthèses s'il est négatif

function calcul(enonce, valeur) {
  return { type: 'calcul', enonce, valeur, correction: `${enonce} = ${ecrire(valeur)}` };
}

/** Nombre au pas `pas` dans [a, b]. */
function auPas(rand, [a, b], pas = 1) {
  return pas * entier(rand, Math.ceil(a / pas), Math.floor(b / pas));
}

// ── Nombres entiers ─────────────────────────────────────────────────────────

function addition(rand, { a, b, pas = 1, max = Infinity, min = 0 }) {
  const [x, y] = tirage(() => [auPas(rand, a, pas), auPas(rand, b, pas)], ([u, v]) => u + v <= max && u + v >= min);
  const [g, d] = pile(rand) ? [x, y] : [y, x];
  return calcul(`${E(g)} + ${E(d)}`, q(x + y));
}

function soustraction(rand, { a, b, pas = 1, min = 1 }) {
  const [x, y] = tirage(() => [auPas(rand, a, pas), auPas(rand, b, pas)], ([u, v]) => u - v >= min);
  return calcul(`${E(x)} ${MOINS} ${E(y)}`, q(x - y));
}

function complement(rand, { cible, pas = 1, dec = 0 }) {
  const u = 10 ** dec;
  const c = cible * u;
  const a = auPas(rand, [pas, c - pas], pas);
  return {
    type: 'complement',
    enonce: `Complète : ${ecrire(q(a, u))} + … = ${E(cible)}`,
    valeur: q(c - a, u),
    correction: `${ecrire(q(a, u))} + ${ecrire(q(c - a, u))} = ${E(cible)}`,
  };
}

function double(rand, { a, dec = 0 }) {
  const u = 10 ** dec;
  const x = tirage(() => entier(rand, a[0] * u, a[1] * u), (v) => dec === 0 || v % 10 !== 0);
  const v = q(2 * x, u);
  return { type: 'double', enonce: `Le double de ${ecrire(q(x, u))}`, valeur: v, correction: `Le double de ${ecrire(q(x, u))} est ${ecrire(v)}.` };
}

function moitie(rand, { a, pair = true }) {
  const x = tirage(() => entier(rand, a[0], a[1]), (v) => !pair || v % 2 === 0);
  const v = q(x, 2);
  return { type: 'moitie', enonce: `La moitié de ${E(x)}`, valeur: v, correction: `La moitié de ${E(x)} est ${ecrire(v)}.` };
}

function table(rand, { tables, f = [2, 10] }) {
  const a = choisir(rand, tables);
  const b = entier(rand, f[0], f[1]);
  return calcul(pile(rand) ? `${a} × ${b}` : `${b} × ${a}`, q(a * b));
}

function division(rand, { tables, f = [2, 10] }) {
  const a = choisir(rand, tables);
  const b = entier(rand, f[0], f[1]);
  return calcul(`${E(a * b)} ÷ ${a}`, q(b));
}

/** Produits « astucieux » : 25 × 8, 11 × 7, 15 × 6… */
function produit(rand, { a, b }) {
  const x = choisir(rand, a);
  const y = entier(rand, b[0], b[1]);
  return calcul(pile(rand) ? `${E(x)} × ${y}` : `${y} × ${E(x)}`, q(x * y));
}

// ── Nombres décimaux ────────────────────────────────────────────────────────

const OPS10 = {
  '×10': ['× 10', (x) => fois(x, q(10))],
  '×100': ['× 100', (x) => fois(x, q(100))],
  '×1000': [`× 1${ESPACE}000`, (x) => fois(x, q(1000))],
  '÷10': ['÷ 10', (x) => divise(x, q(10))],
  '÷100': ['÷ 100', (x) => divise(x, q(100))],
  '÷1000': [`÷ 1${ESPACE}000`, (x) => divise(x, q(1000))],
  '×0,1': ['× 0,1', (x) => fois(x, q(1, 10))],
  '×0,01': ['× 0,01', (x) => fois(x, q(1, 100))],
};

/** × 10, × 100, ÷ 10, × 0,1… ; `entierSeul` : résultat entier exigé (CM1). */
function fois10(rand, { ops, x, dec = 0, entierSeul = false }) {
  const u = 10 ** dec;
  const [texteOp, f] = OPS10[choisir(rand, ops)];
  const [m, v] = tirage(() => {
    const mm = entier(rand, x[0] * u, x[1] * u);
    return [mm, f(q(mm, u))];
  }, ([mm, vv]) => (dec === 0 || mm % 10 !== 0) && (!entierSeul || vv.d === 1));
  return calcul(`${ecrire(q(m, u))} ${texteOp}`, v);
}

function decimaux(rand, { op = '+', dec = 1, a = [1, 20], b = [1, 20] }) {
  const u = 10 ** dec;
  const [x, y] = tirage(
    () => [entier(rand, a[0] * u, a[1] * u), entier(rand, b[0] * u, b[1] * u)],
    ([s, t]) => (s % 10 !== 0 || t % 10 !== 0) && s % u !== 0 && (op === '+' || s > t),
  );
  const v = op === '+' ? q(x + y, u) : q(x - y, u);
  return calcul(`${ecrire(q(x, u))} ${op === '+' ? '+' : MOINS} ${ecrire(q(y, u))}`, v);
}

function produitDecimal(rand, { b = [2, 9] }) {
  const x = choisir(rand, [q(1, 2), q(1, 4), ...[2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 15].map((k) => q(k, 10))]);
  const y = entier(rand, b[0], b[1]);
  return calcul(pile(rand) ? `${ecrire(x)} × ${y}` : `${y} × ${ecrire(x)}`, fois(x, q(y)));
}

// ── Fractions et pourcentages ───────────────────────────────────────────────

const NOMS = { 2: 'La moitié', 3: 'Le tiers', 4: 'Le quart', 5: 'Le cinquième', 6: 'Le sixième', 8: 'Le huitième', 10: 'Le dixième', 100: 'Le centième' };

function fractionDe(rand, { dens, numMax = 1, max = 100 }) {
  const [n, d] = tirage(() => {
    const dd = choisir(rand, dens);
    return [entier(rand, 1, Math.min(numMax, dd - 1)), dd];
  }, ([nn, dd]) => pgcd(nn, dd) === 1); // fraction irréductible (pas « les 2/4 »)
  const x = d * entier(rand, 2, Math.max(2, Math.floor(max / d)));
  const v = q(n * x, d);
  const enonce = n === 1 ? `${NOMS[d]} de ${E(x)}` : `Les ${n}/${d} de ${E(x)}`;
  return { type: 'fractionDe', enonce, valeur: v, correction: `${enonce} : ${ecrire(v)}` };
}

function pourcentage(rand, { taux, max = 200 }) {
  const t = choisir(rand, taux);
  const pasBase = 100 / pgcd(t, 100);
  const x = pasBase * entier(rand, 1, Math.max(1, Math.floor(max / pasBase)));
  const v = q(t * x, 100);
  const enonce = `${t}${ESPACE}% de ${E(x)}`;
  return { type: 'pourcentage', enonce, valeur: v, correction: `${enonce} = ${ecrire(v)}` };
}

function fractions(rand, { ops, negatif = false }) {
  const op = choisir(rand, ops);
  const fr = (n, d) => barre(q(n, d));
  for (let i = 0; i < 2000; i += 1) {
    let a; let b; let c; let d;
    if (op === '+meme' || op === '-meme') {
      d = entier(rand, 3, 9); b = d;
      a = entier(rand, 1, d - 1); c = entier(rand, 1, d - 1);
    } else if (op === '+multiple') {
      b = entier(rand, 2, 5); d = b * entier(rand, 2, 3);
      a = entier(rand, 1, b - 1); c = entier(rand, 1, d - 1);
      if (pile(rand)) [a, b, c, d] = [c, d, a, b];
    } else if (op === '+diff') {
      b = entier(rand, 2, 5); d = entier(rand, 2, 5);
      a = entier(rand, 1, b); c = entier(rand, 1, d);
      if (b === d || pgcd(b, d) !== 1) continue;
    } else {
      a = entier(rand, 1, 9); b = entier(rand, 2, 9); c = entier(rand, 1, 9); d = entier(rand, 2, 9);
    }
    // Fractions affichées irréductibles et différentes de 1.
    if (pgcd(a, b) !== 1 || pgcd(c, d) !== 1 || a === b || c === d) continue;
    const x = q(a, b);
    const y = q(c, d);
    let v;
    let signe;
    if (op === '×') { v = fois(x, y); signe = '×'; } else if (op === '÷') { v = divise(x, y); signe = '÷'; } else if (op === '-meme') { v = moins(x, y); signe = MOINS; } else { v = plus(x, y); signe = '+'; }
    if (!negatif && v.n < 0) continue;
    if (v.n === 0) continue;
    if (v.d > 30 || Math.abs(v.n) > 60) continue;
    return calcul(`${fr(a, b)} ${signe} ${fr(c, d)}`, v);
  }
  throw new Error('fractions : tirage impossible');
}

// ── Priorités, relatifs ─────────────────────────────────────────────────────

const FORMES_PRIO = {
  'a+b×c': (a, b, c) => [`${P(a)} + ${P(b)} × ${P(c)}`, a + b * c],
  'a×b+c': (a, b, c) => [`${P(a)} × ${P(b)} + ${P(c)}`, a * b + c],
  'a−b×c': (a, b, c) => [`${P(a)} ${MOINS} ${P(b)} × ${P(c)}`, a - b * c],
  'a×b−c': (a, b, c) => [`${P(a)} × ${P(b)} ${MOINS} ${P(c)}`, a * b - c],
  '(a+b)×c': (a, b, c) => [`(${P(a)} + ${P(b)}) × ${P(c)}`, (a + b) * c],
  'a×(b−c)': (a, b, c) => [`${P(a)} × (${P(b)} ${MOINS} ${P(c)})`, a * (b - c)],
  '(a−b)×c': (a, b, c) => [`(${P(a)} ${MOINS} ${P(b)}) × ${P(c)}`, (a - b) * c],
  'a+b÷c': (a, b, c) => [`${P(a)} + ${P(b * c)} ÷ ${P(c)}`, a + b],
  'a×b+c×d': (a, b, c, d) => [`${P(a)} × ${P(b)} + ${P(c)} × ${P(d)}`, a * b + c * d],
};

function priorites(rand, { formes, max = 10, relatifs = false, negatif = false }) {
  const forme = choisir(rand, formes);
  const nb = () => {
    const v = entier(rand, 2, max);
    return relatifs && rand() < 0.35 ? -v : v;
  };
  const [texte, v] = tirage(() => {
    const vals = [nb(), nb(), nb(), nb()];
    return FORMES_PRIO[forme](...vals);
  }, ([, val]) => (negatif || val >= 0) && val !== 0 && Math.abs(val) <= 150);
  return calcul(texte, q(v));
}

function relatifs(rand, { max = 10, termes = 2 }) {
  const [vals, ops] = tirage(() => {
    const vs = Array.from({ length: termes }, () => (pile(rand) ? -1 : 1) * entier(rand, 1, max));
    const os = Array.from({ length: termes - 1 }, () => (pile(rand) ? '+' : '−'));
    return [vs, os];
  }, ([vs]) => vs.some((x) => x < 0));
  let texte = E(vals[0]);
  let v = vals[0];
  ops.forEach((o, i) => {
    texte += ` ${o === '+' ? '+' : MOINS} ${P(vals[i + 1])}`;
    v = o === '+' ? v + vals[i + 1] : v - vals[i + 1];
  });
  return calcul(texte, q(v));
}

function relatifsProduit(rand, { max = 10, div = false }) {
  const [a, b] = tirage(
    () => [(pile(rand) ? -1 : 1) * entier(rand, 2, max), (pile(rand) ? -1 : 1) * entier(rand, 2, max)],
    ([x, y]) => x < 0 || y < 0,
  );
  if (div && pile(rand)) return calcul(`${P(a * b)} ÷ ${P(b)}`, q(a));
  return calcul(`${P(a)} × ${P(b)}`, q(a * b));
}

// ── Carrés, racines, puissances ─────────────────────────────────────────────

function carre(rand, { max = 12, negatif = false, decimal = false }) {
  if (decimal && rand() < 0.3) {
    const x = q(entier(rand, 1, 9), 10);
    return calcul(`${ecrire(x)}²`, fois(x, x));
  }
  const x = entier(rand, 2, max) * (negatif && pile(rand) ? -1 : 1);
  return calcul(`${P(x)}²`, q(x * x));
}

function racine(rand, { max = 12 }) {
  const x = entier(rand, 1, max);
  return calcul(`√${E(x * x)}`, q(x));
}

function puissance(rand, { bases = [2, 3, 5], negatif = false, expNegatif = false, max = 256 }) {
  const [b, e] = tirage(() => {
    const bb = choisir(rand, bases) * (negatif && pile(rand) ? -1 : 1);
    const ee = expNegatif && pile(rand) ? -entier(rand, 1, 3) : entier(rand, 2, 6);
    return [bb, ee];
  }, ([bb, ee]) => Math.abs(bb) ** Math.abs(ee) <= max);
  const v = e > 0 ? q(b ** e) : q(1, b ** -e);
  return calcul(`${P(b)}${exposant(e)}`, v);
}

function puissance10(rand, { min = 2, max = 6 }) {
  const e = tirage(() => entier(rand, min, max), (x) => x !== 1);
  const v = e >= 0 ? q(10 ** e) : q(1, 10 ** -e);
  return calcul(`10${exposant(e)}`, v);
}

/** « Trouve n : 10³ × 10² = 10ⁿ ». */
function exposant10(rand, { ops = ['×', '÷'], negatif = false }) {
  const op = choisir(rand, ops);
  const ex = () => (negatif && rand() < 0.4 ? -entier(rand, 1, 6) : entier(rand, 2, 9));
  const a = ex();
  const b = ex();
  let gauche;
  let v;
  if (op === '×') { gauche = `10${exposant(a)} × 10${exposant(b)}`; v = a + b; } else if (op === '÷') { gauche = `10${exposant(a)} ÷ 10${exposant(b)}`; v = a - b; } else {
    const c = entier(rand, 2, 4);
    gauche = `(10${exposant(a)})${exposant(c)}`; v = a * c;
  }
  return { type: 'exposant', enonce: `Trouve n : ${gauche} = 10ⁿ`, valeur: q(v), correction: `${gauche} = 10${exposant(v)}, donc n = ${E(v)}.` };
}

/** « Trouve n : 0,0034 = 3,4 × 10ⁿ ». */
function scientifique(rand, { min = -4, max = 6 }) {
  const mantisse = q(entier(rand, 11, 99), 10); // de 1,1 à 9,9 (ou un entier de 2 à 9)
  const e = tirage(() => entier(rand, min, max), (x) => x !== 0);
  const nombre = e > 0 ? fois(mantisse, q(10 ** e)) : divise(mantisse, q(10 ** -e));
  return {
    type: 'exposant',
    enonce: `Trouve n : ${ecrire(nombre)} = ${ecrire(mantisse)} × 10ⁿ`,
    valeur: q(e),
    correction: `${ecrire(nombre)} = ${ecrire(mantisse)} × 10${exposant(e)}, donc n = ${E(e)}.`,
  };
}

function valeurAbsolue(rand) {
  if (pile(rand)) {
    const a = entier(rand, 1, 15);
    const b = tirage(() => entier(rand, 1, 20), (x) => x > a);
    return calcul(`|${E(a)} ${MOINS} ${E(b)}|`, q(b - a));
  }
  const a = -entier(rand, 1, 12);
  const b = (pile(rand) ? -1 : 1) * entier(rand, 1, 12);
  return calcul(`|${E(a)}| + |${E(b)}|`, q(Math.abs(a) + Math.abs(b)));
}

// ── Équations ───────────────────────────────────────────────────────────────

/** « 3x », « x », « −x », « −3x ». */
function monome(a, lettre = 'x') {
  if (a === 1) return lettre;
  if (a === -1) return `${MOINS}${lettre}`;
  return `${E(a)}${lettre}`;
}
/** « + 5 », « − 5 » (terme suivant). */
function suite(c) {
  return c < 0 ? ` ${MOINS} ${E(-c)}` : ` + ${E(c)}`;
}

function equation(rand, { formes, negatif = false }) {
  const forme = choisir(rand, formes);
  const sol = negatif ? tirage(() => entier(rand, -9, 9), (x) => x !== 0) : entier(rand, 1, 12);
  let texte;
  if (forme === 'x+a') {
    const a = negatif ? tirage(() => entier(rand, -15, 15), (x) => x !== 0) : entier(rand, 2, 20);
    texte = `x${suite(a)} = ${E(sol + a)}`;
  } else if (forme === 'ax') {
    const a = entier(rand, 2, 9) * (negatif && rand() < 0.3 ? -1 : 1);
    texte = `${monome(a)} = ${E(a * sol)}`;
  } else if (forme === 'ax+b') {
    const a = entier(rand, 2, 9);
    const b = negatif ? tirage(() => entier(rand, -12, 12), (x) => x !== 0) : entier(rand, 1, 15);
    texte = `${monome(a)}${suite(b)} = ${E(a * sol + b)}`;
  } else {
    const c = entier(rand, 1, 6);
    const a = c + entier(rand, 1, 5);
    const b = entier(rand, -10, 10);
    const d = (a - c) * sol + b;
    texte = `${monome(a)}${b ? suite(b) : ''} = ${monome(c)}${d ? suite(d) : ''}`;
  }
  return { type: 'equation', enonce: `Résous : ${texte}`, valeur: q(sol), correction: `La solution de ${texte} est x = ${E(sol)}.` };
}

// ── Évolutions (pourcentages) ───────────────────────────────────────────────

function evolution(rand, { formes }) {
  const forme = choisir(rand, formes);
  const hausse = pile(rand);
  const sens = hausse ? 'hausse' : 'baisse';
  if (forme === 'prix') {
    const t = choisir(rand, [10, 20, 25, 50, 5, 30, 40]);
    const pasBase = 100 / pgcd(t, 100);
    const x = pasBase * entier(rand, 1, Math.floor(400 / pasBase));
    const v = q(x * (100 + (hausse ? t : -t)), 100);
    return {
      type: 'evolution',
      enonce: `Un prix de ${E(x)}${ESPACE}€ ${hausse ? 'augmente' : 'baisse'} de ${t}${ESPACE}%. Quel est le nouveau prix ?`,
      unite: '€',
      valeur: v,
      correction: `${E(x)} × ${ecrire(q(100 + (hausse ? t : -t), 100))} = ${ecrire(v)}, donc le nouveau prix est ${ecrire(v)}${ESPACE}€.`,
    };
  }
  if (forme === 'coef') {
    const t = choisir(rand, [2, 3, 5, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75]);
    const v = q(100 + (hausse ? t : -t), 100);
    return {
      type: 'evolution',
      enonce: `Coefficient multiplicateur d’une ${sens} de ${t}${ESPACE}%`,
      valeur: v,
      correction: `Une ${sens} de ${t}${ESPACE}% revient à multiplier par 1 ${hausse ? '+' : MOINS} ${ecrire(q(t, 100))} = ${ecrire(v)}.`,
    };
  }
  if (forme === 'successives') {
    const t1 = choisir(rand, [10, 20, 50]);
    const t2 = choisir(rand, [10, 20, 50]);
    const h2 = pile(rand);
    const c1 = q(100 + (hausse ? t1 : -t1), 100);
    const c2 = q(100 + (h2 ? t2 : -t2), 100);
    const v = fois(c1, c2);
    return {
      type: 'evolution',
      enonce: `Une ${sens} de ${t1}${ESPACE}% puis une ${h2 ? 'hausse' : 'baisse'} de ${t2}${ESPACE}% : coefficient multiplicateur global ?`,
      valeur: v,
      correction: `${ecrire(c1)} × ${ecrire(c2)} = ${ecrire(v)}`,
    };
  }
  if (forme === 'taux') {
    const t = choisir(rand, [10, 20, 25, 50, 5, 30, 40, 75]);
    const pasBase = 100 / pgcd(t, 100);
    const x = pasBase * entier(rand, 1, Math.floor(300 / pasBase));
    const y = (x * (100 + (hausse ? t : -t))) / 100;
    return {
      type: 'evolution',
      enonce: `Un prix passe de ${E(x)}${ESPACE}€ à ${E(y)}${ESPACE}€. De quel pourcentage ${hausse ? 'augmente' : 'baisse'}-t-il ?`,
      unite: '%',
      valeur: q(t),
      correction: `${hausse ? 'Hausse' : 'Baisse'} de ${E(Math.abs(y - x))}${ESPACE}€ sur ${E(x)}${ESPACE}€ : ${E(Math.abs(y - x))} ÷ ${E(x)} = ${ecrire(q(t, 100))}, soit ${t}${ESPACE}%.`,
    };
  }
  if (forme === 'reciproque') {
    // Paires exactes : baisse de 20 % ↔ hausse de 25 %, baisse de 50 % ↔ hausse de 100 %…
    const [b, h] = choisir(rand, [[20, 25], [50, 100], [60, 150], [75, 300], [80, 400]]);
    const [t, r] = hausse ? [h, b] : [b, h];
    return {
      type: 'evolution',
      enonce: `Un prix ${hausse ? 'augmente' : 'baisse'} de ${t}${ESPACE}%. De quel pourcentage doit-il ensuite ${hausse ? 'baisser' : 'augmenter'} pour revenir à sa valeur de départ ?`,
      unite: '%',
      valeur: q(r),
      correction: `${ecrire(q(100 + (hausse ? t : -t), 100))} × ${ecrire(q(100 + (hausse ? -r : r), 100))} = 1, donc une ${hausse ? 'baisse' : 'hausse'} de ${r}${ESPACE}%.`,
    };
  }
  // forme === 'initial' : prix avant une hausse (ou une baisse).
  const t = choisir(rand, [10, 20, 25, 50]);
  const pasBase = 100 / pgcd(t, 100);
  const x = pasBase * entier(rand, 1, Math.floor(300 / pasBase));
  const y = q(x * (100 + (hausse ? t : -t)), 100);
  return {
    type: 'evolution',
    enonce: `Après une ${sens} de ${t}${ESPACE}%, un article coûte ${ecrire(y)}${ESPACE}€. Quel était son prix avant la ${sens} ?`,
    unite: '€',
    valeur: q(x),
    correction: `${ecrire(y)} ÷ ${ecrire(q(100 + (hausse ? t : -t), 100))} = ${E(x)}, donc le prix de départ était ${E(x)}${ESPACE}€.`,
  };
}

// ── Lycée ───────────────────────────────────────────────────────────────────

function suiteNum(rand, { types = ['arith', 'geo'] }) {
  const type = choisir(rand, types);
  if (type === 'arith') {
    const u0 = entier(rand, -5, 12);
    const r = tirage(() => entier(rand, -5, 9), (x) => x !== 0);
    const n = entier(rand, 3, 20);
    const v = u0 + n * r;
    return {
      type: 'suite',
      enonce: `(uₙ) est la suite arithmétique de premier terme u₀ = ${E(u0)} et de raison ${E(r)}. Calcule u${indice(n)}.`,
      valeur: q(v),
      correction: `u${indice(n)} = u₀ + ${n} × r = ${E(u0)} + ${n} × ${P(r)} = ${E(v)}`,
    };
  }
  const [u0, r, n] = tirage(
    () => [entier(rand, 1, 6), choisir(rand, [2, 3, -2, 5, 10]), entier(rand, 2, 5)],
    ([a, b, c]) => Math.abs(a * b ** c) <= 1000,
  );
  const v = u0 * r ** n;
  return {
    type: 'suite',
    enonce: `(uₙ) est la suite géométrique de premier terme u₀ = ${E(u0)} et de raison ${E(r)}. Calcule u${indice(n)}.`,
    valeur: q(v),
    correction: `u${indice(n)} = u₀ × q${exposant(n)} = ${E(u0)} × ${P(r)}${exposant(n)} = ${E(v)}`,
  };
}

/** Polynôme écrit : « 2x³ − x + 4 » (coefficients du degré 3 au degré 0). */
export function polynome(coefs) {
  const deg = coefs.length - 1;
  let s = '';
  coefs.forEach((c, i) => {
    const p = deg - i;
    if (c === 0) return;
    const lettre = p === 0 ? '' : p === 1 ? 'x' : `x${exposant(p)}`;
    const abs = Math.abs(c);
    const corps = p === 0 ? E(abs) : abs === 1 ? lettre : `${E(abs)}${lettre}`;
    if (!s) s = (c < 0 ? MOINS : '') + corps;
    else s += ` ${c < 0 ? MOINS : '+'} ${corps}`;
  });
  return s || '0';
}

function discriminant(rand) {
  const [a, b, c] = tirage(
    () => [(rand() < 0.25 ? -1 : 1) * entier(rand, 1, 3), entier(rand, -9, 9), entier(rand, -9, 9)],
    ([, bb, cc]) => bb !== 0 && cc !== 0,
  );
  const v = b * b - 4 * a * c;
  const pol = polynome([a, b, c]);
  return {
    type: 'discriminant',
    enonce: `Calcule le discriminant Δ du trinôme ${pol}.`,
    valeur: q(v),
    correction: `Δ = b² ${MOINS} 4ac = ${P(b)}² ${MOINS} 4 × ${P(a)} × ${P(c)} = ${E(v)}`,
  };
}

function derivee(rand, { deg = 3 }) {
  const coefs = tirage(
    () => (deg === 3
      ? [entier(rand, -2, 3), entier(rand, -4, 4), entier(rand, -6, 6), entier(rand, -9, 9)]
      : [entier(rand, -4, 5), entier(rand, -6, 6), entier(rand, -9, 9)]),
    (cs) => cs[0] !== 0 && cs.slice(0, -1).filter((x) => x !== 0).length >= (deg === 3 ? 2 : 1),
  );
  const x0 = entier(rand, -3, 3);
  const d = coefs.length - 1;
  let v = 0;
  coefs.forEach((c, i) => { const p = d - i; if (p > 0) v += c * p * x0 ** (p - 1); });
  return {
    type: 'derivee',
    enonce: `f(x) = ${polynome(coefs)}. Calcule f′(${E(x0)}).`,
    valeur: q(v),
    correction: `f′(x) = ${polynome(coefs.slice(0, -1).map((c, i) => c * (d - i)))}, donc f′(${E(x0)}) = ${E(v)}.`,
  };
}

function sommeEntiers(rand) {
  const n = choisir(rand, [5, 6, 7, 8, 9, 10, 11, 12, 15, 19, 20, 24, 30, 40, 50, 99, 100]);
  const v = (n * (n + 1)) / 2;
  return {
    type: 'somme',
    enonce: `Calcule 1 + 2 + 3 + … + ${E(n)}`,
    valeur: q(v),
    correction: `1 + 2 + … + ${E(n)} = ${E(n)} × ${E(n + 1)} ÷ 2 = ${E(v)}`,
  };
}

function logarithme(rand, { formes = ['ln(e^n)', 'e^ln', 'ln+ln', 'ln(1)'] }) {
  const forme = choisir(rand, formes);
  if (forme === 'ln(e^n)') {
    const n = tirage(() => entier(rand, -5, 9), (x) => x !== 0 && x !== 1);
    return { type: 'ln', enonce: `ln(e${exposant(n)})`, valeur: q(n), correction: `ln(e${exposant(n)}) = ${E(n)}` };
  }
  if (forme === 'e^ln') {
    const n = entier(rand, 2, 20);
    return { type: 'ln', enonce: `e^(ln ${n})`, valeur: q(n), correction: `e^(ln ${n}) = ${n}` };
  }
  if (forme === 'ln+ln') {
    const a = entier(rand, 2, 9);
    const b = entier(rand, 2, 9);
    const plusOuMoins = pile(rand);
    const v = plusOuMoins ? a + b : a - b;
    const t = `ln(e${exposant(a)}) ${plusOuMoins ? '+' : MOINS} ln(e${exposant(b)})`;
    return { type: 'ln', enonce: t, valeur: q(v), correction: `${t} = ${E(a)} ${plusOuMoins ? '+' : MOINS} ${E(b)} = ${E(v)}` };
  }
  return pile(rand)
    ? { type: 'ln', enonce: 'ln(1)', valeur: q(0), correction: 'ln(1) = 0' }
    : { type: 'ln', enonce: 'ln(e)', valeur: q(1), correction: 'ln(e) = 1' };
}

function logDecimal(rand, { negatif = true }) {
  const n = tirage(() => entier(rand, negatif ? -4 : 1, 6), (x) => x !== 0);
  const forme = pile(rand) ? 'nombre' : 'puissance';
  const arg = forme === 'nombre' ? ecrire(n > 0 ? q(10 ** n) : q(1, 10 ** -n)) : `10${exposant(n)}`;
  const correction = forme === 'nombre' ? `${arg} = 10${exposant(n)}, donc log(${arg}) = ${E(n)}.` : `log(${arg}) = ${E(n)}`;
  return { type: 'log', enonce: `log(${arg})`, valeur: q(n), correction };
}

function denombrement(rand) {
  if (rand() < 0.35) {
    const n = entier(rand, 3, 6);
    let f = 1;
    for (let i = 2; i <= n; i += 1) f *= i;
    return calcul(`${n}!`, q(f));
  }
  const n = entier(rand, 3, 8);
  const k = entier(rand, 1, n - 1);
  let c = 1;
  for (let i = 0; i < k; i += 1) c = (c * (n - i)) / (i + 1);
  return {
    type: 'combinaison',
    enonce: `Nombre de combinaisons de ${k} élément${k > 1 ? 's' : ''} parmi ${n}`,
    valeur: q(c),
    correction: `C(${n}, ${k}) = ${c}`,
  };
}

function integrale(rand) {
  const a = entier(rand, 1, 5);
  const forme = choisir(rand, ['k', '2x', '3x²', '2x+k']);
  const k = entier(rand, 1, 9);
  let f;
  let v;
  if (forme === 'k') { f = String(k); v = k * a; } else if (forme === '2x') { f = '2x'; v = a * a; } else if (forme === '3x²') { f = '3x²'; v = a ** 3; } else { f = `2x + ${k}`; v = a * a + k * a; }
  const bornes = `₀${exposant(a)}`;
  const enonce = forme === '2x+k' ? `∫${bornes} (${f}) dx` : `∫${bornes} ${f} dx`;
  return { type: 'integrale', enonce, valeur: q(v), correction: `${enonce} = ${E(v)}` };
}

export const GENERATEURS = {
  addition, soustraction, complement, double, moitie, table, division, produit,
  fois10, decimaux, produitDecimal, fractionDe, pourcentage, fractions,
  priorites, relatifs, relatifsProduit, carre, racine, puissance, puissance10, exposant10, scientifique,
  valeurAbsolue, equation, evolution, suiteNum, discriminant, derivee, sommeEntiers, logarithme, logDecimal,
  denombrement, integrale,
};
