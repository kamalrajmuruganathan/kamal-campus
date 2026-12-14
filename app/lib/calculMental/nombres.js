/**
 * Calcul mental — nombres rationnels exacts et écriture française.
 *
 * Toutes les réponses sont des fractions {n, d} (entiers, d > 0, irréductibles) :
 * aucun calcul en virgule flottante, donc aucun « 0,30000000000000004 ».
 */

export const MOINS = '−'; // signe moins typographique « − »
export const ESPACE = ' '; // espace insécable (milliers, avant « % »)

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };

/** 5 → « ⁵ », −2 → « ⁻² ». */
export function exposant(n) {
  return String(n).split('').map((c) => SUP[c] ?? c).join('');
}

/** 10 → « ₁₀ » (indice d'une suite). */
export function indice(n) {
  return String(n).split('').map((c) => SUB[c] ?? c).join('');
}

export function pgcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

/** Fraction irréductible n/d (d > 0). */
export function q(n, d = 1) {
  if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) throw new Error(`fraction invalide ${n}/${d}`);
  if (d < 0) { n = -n; d = -d; }
  const g = pgcd(n, d);
  return { n: n / g + 0, d: d / g };
}

export const egal = (a, b) => a.n * b.d === b.n * a.d;
export const plus = (a, b) => q(a.n * b.d + b.n * a.d, a.d * b.d);
export const moins = (a, b) => q(a.n * b.d - b.n * a.d, a.d * b.d);
export const fois = (a, b) => q(a.n * b.n, a.d * b.d);
export const divise = (a, b) => q(a.n * b.d, a.d * b.n);
export const estEntier = (a) => a.d === 1;

/** Le dénominateur divise-t-il une puissance de 10 (écriture décimale finie) ? */
export function estDecimal(a) {
  let d = a.d;
  while (d % 2 === 0) d /= 2;
  while (d % 5 === 0) d /= 5;
  return d === 1;
}

function grouper(ent) {
  return ent.length <= 3 ? ent : ent.replace(/\B(?=(\d{3})+(?!\d))/g, ESPACE);
}

/**
 * Écriture française : « 1 234,5 », « −3 », « 0,25 » ; une fraction non décimale
 * reste « 2/3 ».
 */
export function ecrire(a) {
  const signe = a.n < 0 ? MOINS : '';
  if (!estDecimal(a)) return `${signe}${Math.abs(a.n)}/${a.d}`;
  let k = 0;
  let p = 1;
  while (p % a.d !== 0) { k += 1; p *= 10; }
  const m = String(Math.abs(a.n) * (p / a.d)).padStart(k + 1, '0');
  const ent = m.slice(0, m.length - k);
  const dec = k ? m.slice(m.length - k) : '';
  return `${signe}${grouper(ent)}${dec ? `,${dec}` : ''}`;
}

/** Comme `ecrire`, entre parenthèses si le nombre est négatif : « (−3) ». */
export function par(a) {
  const s = ecrire(a);
  return a.n < 0 ? `(${s})` : s;
}

/** Fraction écrite avec une barre : « 3/4 », « −3/4 » (même si elle est décimale). */
export function barre(a) {
  return `${a.n < 0 ? MOINS : ''}${Math.abs(a.n)}/${a.d}`;
}

/**
 * Lit la réponse tapée par l'élève : entier, décimal (virgule OU point), fraction « a/b »,
 * signe « - », « − » ou « + », espaces ignorés. Renvoie une fraction, ou null si ce
 * n'est pas un nombre.
 */
export function lireNombre(texte) {
  if (typeof texte !== 'string') return null;
  const s = texte.replace(/[\s  ]/g, '').replace(/[−–‐]/g, '-');
  const m = /^([+-]?)(\d+(?:[.,]\d+)?|[.,]\d+)(?:\/(\d+(?:[.,]\d+)?))?$/.exec(s);
  if (!m) return null;
  const decimal = (t) => {
    const [e, f = ''] = t.replace(',', '.').split('.');
    if ((e + f).length > 15) return null;
    return q(Number(`${e || '0'}${f}`), 10 ** f.length);
  };
  let v = decimal(m[2]);
  if (!v) return null;
  if (m[3] !== undefined) {
    const d = decimal(m[3]);
    if (!d || d.n === 0) return null;
    v = divise(v, d);
  }
  return m[1] === '-' ? q(-v.n, v.d) : v;
}
