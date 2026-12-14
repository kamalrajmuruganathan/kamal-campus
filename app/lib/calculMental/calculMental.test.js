/**
 * Calcul mental : chaque réponse est RECALCULÉE à partir du seul texte de l'énoncé,
 * par un évaluateur indépendant (fractions en BigInt), sur des milliers de tirages
 * par classe et par niveau. On vérifie aussi les règles du programme (pas de négatif
 * avant la 5e, pas de décimal avant le CM1), la lecture des réponses, les records,
 * l'XP et la fusion entre appareils.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASSES, DIFFICULTES, PROGRAMME, genererSerie, creerTirage, questionDeFamille, juger, lireNombre, ecrire,
  tapable, xpPartie, enregistrerPartie, etatVide, fusionnerCalculMental, meilleur, recordDe, choisirDifficulte,
  difficulteDe, formaterTemps, resumeAccueil, TAILLE_SERIE, MAX_HISTORIQUE,
} from './index.js';

// ── Hasard reproductible ────────────────────────────────────────────────────
function rng(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Fractions exactes (BigInt), indépendantes de lib/calculMental/nombres.js ─
const babs = (x) => (x < 0n ? -x : x);
function bpgcd(a, b) { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a || 1n; }
function R(n, d = 1n) {
  n = BigInt(n); d = BigInt(d);
  if (d === 0n) throw new Error('division par zéro');
  if (d < 0n) { n = -n; d = -d; }
  const g = bpgcd(n, d);
  return { n: n / g, d: d / g };
}
const add = (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a, b) => R(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a, b) => R(a.n * b.n, a.d * b.d);
const div = (a, b) => R(a.n * b.d, a.d * b.n);
function pow(a, e) {
  let r = R(1);
  for (let i = 0; i < Math.abs(e); i += 1) r = mul(r, a);
  return e < 0 ? div(R(1), r) : r;
}
const eq = (a, b) => a.n === b.n && a.d === b.d;
const versR = (v) => R(v.n, v.d);
const txt = (r) => `${r.n}/${r.d}`;

// ── Lecture des nombres de l'énoncé ─────────────────────────────────────────
const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUBS = '₀₁₂₃₄₅₆₇₈₉';
const supEnNombre = (s) => Number(s.replace('⁻', '-').split('').map((c) => (SUPS.includes(c) ? SUPS.indexOf(c) : c)).join(''));
const subEnNombre = (s) => Number(s.split('').map((c) => SUBS.indexOf(c)).join(''));
const NB = '[\\d\\u00a0]+(?:,\\d+)?';
const NBS = `−?${NB}`;
function nombre(s) {
  const t = s.replace(/ /g, '').replace('−', '-');
  assert.match(t, /^-?\d+(,\d+)?$/, `nombre mal écrit : « ${s} »`);
  const [e, f = ''] = t.replace('-', '').split(',');
  const r = R(BigInt(e + f), 10n ** BigInt(f.length));
  return t.startsWith('-') ? R(-r.n, r.d) : r;
}

// ── Évaluateur d'expressions : + − × ÷, ( ), | |, √, exposants, !, fractions a/b ─
function evaluer(texte) {
  const s = texte.replace(/ (?=\d)/g, '');
  let i = 0;
  const espaces = () => { while (s[i] === ' ') i += 1; };
  const lireEntierDec = () => {
    const m = /^\d+(?:,\d+)?/.exec(s.slice(i));
    if (!m) throw new Error(`nombre attendu dans « ${texte} » en ${i}`);
    i += m[0].length;
    return nombre(m[0]);
  };
  function primaire() {
    espaces();
    const c = s[i];
    if (c === '(') { i += 1; const v = expr(); espaces(); assert.equal(s[i], ')', texte); i += 1; return v; }
    if (c === '|') { i += 1; const v = expr(); espaces(); assert.equal(s[i], '|', texte); i += 1; return R(babs(v.n), v.d); }
    if (c === '√') {
      i += 1;
      const v = lireEntierDec();
      const r = BigInt(Math.round(Math.sqrt(Number(v.n))));
      assert.ok(v.d === 1n && r * r === v.n, `racine non entière : ${texte}`);
      return R(r);
    }
    const a = lireEntierDec();
    if (s[i] === '/') { i += 1; const b = lireEntierDec(); return div(a, b); }
    return a;
  }
  function postfixe() {
    let v = primaire();
    for (;;) {
      const m = /^⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/.exec(s.slice(i));
      if (m) { i += m[0].length; v = pow(v, supEnNombre(m[0])); continue; }
      if (s[i] === '!') {
        i += 1;
        let f = 1n;
        for (let k = 2n; k <= v.n; k += 1n) f *= k;
        v = R(f);
        continue;
      }
      return v;
    }
  }
  function unaire() {
    espaces();
    if (s[i] === '−') { i += 1; const v = unaire(); return R(-v.n, v.d); }
    return postfixe();
  }
  function terme() {
    let v = unaire();
    for (;;) {
      espaces();
      if (s[i] === '×') { i += 1; v = mul(v, unaire()); } else if (s[i] === '÷') { i += 1; v = div(v, unaire()); } else return v;
    }
  }
  function expr() {
    let v = terme();
    for (;;) {
      espaces();
      if (s[i] === '+') { i += 1; v = add(v, terme()); } else if (s[i] === '−' && s[i + 1] === ' ') { i += 1; v = sub(v, terme()); } else return v;
    }
  }
  const v = expr();
  espaces();
  assert.equal(i, s.length, `expression non lue en entier : « ${texte} »`);
  return v;
}

/** « 2x³ − x + 4 » → Map(degré → coefficient). */
function lirePolynome(texte) {
  const coefs = new Map();
  const s = texte.replace(/\s/g, '');
  const re = /([+−]?)(\d*)(x([⁰¹²³⁴⁵⁶⁷⁸⁹]*))?/gy;
  let pos = 0;
  while (pos < s.length) {
    re.lastIndex = pos;
    const m = re.exec(s);
    assert.ok(m && m[0].length > 0 && (m[2] || m[3]), `polynôme illisible : « ${texte} » en ${pos}`);
    if (pos > 0) assert.ok(m[1], `signe manquant : « ${texte} »`);
    assert.ok(!(m[3] && m[2] === '1'), `coefficient 1 écrit : « ${texte} »`);
    const c = (m[1] === '−' ? -1n : 1n) * (m[2] ? BigInt(m[2]) : 1n);
    const p = m[3] ? (m[4] ? supEnNombre(m[4]) : 1) : 0;
    assert.ok(!coefs.has(p), `degré répété : « ${texte} »`);
    coefs.set(p, c);
    pos = re.lastIndex;
  }
  return coefs;
}
const evalPoly = (coefs, x) => [...coefs].reduce((s, [p, c]) => add(s, mul(R(c), pow(x, p))), R(0));
const derivePoly = (coefs) => new Map([...coefs].filter(([p]) => p > 0).map(([p, c]) => [p - 1, c * BigInt(p)]));
const C = (n, k) => { let r = 1n; for (let i = 0n; i < k; i += 1n) r = (r * (n - i)) / (i + 1n); return r; };

const NOMS = { 'La moitié': 2n, 'Le tiers': 3n, 'Le quart': 4n, 'Le cinquième': 5n, 'Le sixième': 6n, 'Le huitième': 8n, 'Le dixième': 10n, 'Le centième': 100n };

/** La réponse, recalculée à partir du seul énoncé. */
function recalculer(qn) {
  const e = qn.enonce;
  let m;
  switch (qn.type) {
    case 'calcul': return evaluer(e);
    case 'complement':
      m = new RegExp(`^Complète : (${NB}) \\+ … = (${NB})$`).exec(e);
      return sub(nombre(m[2]), nombre(m[1]));
    case 'double':
      m = new RegExp(`^Le double de (${NB})$`).exec(e);
      return mul(R(2), nombre(m[1]));
    case 'moitie':
      m = new RegExp(`^La moitié de (${NB})$`).exec(e);
      return div(nombre(m[1]), R(2));
    case 'fractionDe':
      m = new RegExp(`^(La moitié|Le tiers|Le quart|Le cinquième|Le sixième|Le huitième|Le dixième|Le centième) de (${NB})$`).exec(e);
      if (m) return div(nombre(m[2]), R(NOMS[m[1]]));
      m = new RegExp(`^Les (\\d+)/(\\d+) de (${NB})$`).exec(e);
      assert.ok(BigInt(m[1]) < BigInt(m[2]) && bpgcd(BigInt(m[1]), BigInt(m[2])) === 1n, `fraction non irréductible ou ≥ 1 : ${e}`);
      return mul(R(BigInt(m[1]), BigInt(m[2])), nombre(m[3]));
    case 'pourcentage':
      m = new RegExp(`^(\\d+)\\u00a0% de (${NB})$`).exec(e);
      return mul(R(BigInt(m[1]), 100n), nombre(m[2]));
    case 'exposant': {
      m = new RegExp(`^Trouve n : (${NB}) = (${NB}) × 10ⁿ$`).exec(e);
      const val = m ? div(nombre(m[1]), nombre(m[2])) : evaluer(/^Trouve n : (.+) = 10ⁿ$/.exec(e)[1]);
      if (m) { const man = nombre(m[2]); assert.ok(man.n >= man.d && man.n < 10n * man.d, `mantisse hors de [1 ; 10[ : ${e}`); }
      for (let n = -40; n <= 40; n += 1) if (eq(val, pow(R(10), n))) return R(n);
      throw new Error(`pas une puissance de 10 : ${e}`);
    }
    case 'equation': {
      const [g, d] = /^Résous : (.+)$/.exec(e)[1].split(' = ');
      const pg = lirePolynome(g); const pd = lirePolynome(d);
      for (const p of [...pg.keys(), ...pd.keys()]) assert.ok(p <= 1, `équation non affine : ${e}`);
      const a = (pg.get(1) ?? 0n) - (pd.get(1) ?? 0n);
      const b = (pd.get(0) ?? 0n) - (pg.get(0) ?? 0n);
      assert.ok(a !== 0n, e);
      return R(b, a);
    }
    case 'evolution': {
      const P = `(\\d+)\\u00a0%`;
      const E = `(${NB})\\u00a0€`;
      const coef = (sens, t) => R(sens === 'hausse' || sens === 'augmente' ? 100n + BigInt(t) : 100n - BigInt(t), 100n);
      if ((m = new RegExp(`^Un prix de ${E} (augmente|baisse) de ${P}\\. Quel est le nouveau prix \\?$`).exec(e))) {
        assert.equal(qn.unite, '€'); return mul(nombre(m[1]), coef(m[2], m[3]));
      }
      if ((m = new RegExp(`^Coefficient multiplicateur d’une (hausse|baisse) de ${P}$`).exec(e))) return coef(m[1], m[2]);
      if ((m = new RegExp(`^Une (hausse|baisse) de ${P} puis une (hausse|baisse) de ${P} : coefficient multiplicateur global \\?$`).exec(e))) {
        return mul(coef(m[1], m[2]), coef(m[3], m[4]));
      }
      if ((m = new RegExp(`^Un prix passe de ${E} à ${E}\\. De quel pourcentage (augmente|baisse)-t-il \\?$`).exec(e))) {
        const x = nombre(m[1]); const y = nombre(m[2]);
        assert.equal(m[3] === 'augmente', y.n * x.d > x.n * y.d, `sens de l’évolution faux : ${e}`);
        assert.equal(qn.unite, '%');
        const t = mul(div(sub(y, x), x), R(100));
        return R(babs(t.n), t.d);
      }
      if ((m = new RegExp(`^Un prix (augmente|baisse) de ${P}\\. De quel pourcentage doit-il ensuite (baisser|augmenter) pour revenir à sa valeur de départ \\?$`).exec(e))) {
        assert.notEqual(m[1] === 'augmente', m[3] === 'augmenter', e);
        assert.equal(qn.unite, '%');
        const c = coef(m[1], m[2]);
        const t = mul(sub(div(R(1), c), R(1)), R(100));
        return R(babs(t.n), t.d);
      }
      if ((m = new RegExp(`^Après une (hausse|baisse) de ${P}, un article coûte ${E}\\. Quel était son prix avant la (hausse|baisse) \\?$`).exec(e))) {
        assert.equal(m[1], m[4]); assert.equal(qn.unite, '€');
        return div(nombre(m[3]), coef(m[1], m[2]));
      }
      throw new Error(`évolution non reconnue : ${e}`);
    }
    case 'suite': {
      m = new RegExp(`^\\(uₙ\\) est la suite (arithmétique|géométrique) de premier terme u₀ = (${NBS}) et de raison (${NBS})\\. Calcule u([₀₁₂₃₄₅₆₇₈₉]+)\\.$`).exec(e);
      const u0 = nombre(m[2]); const r = nombre(m[3]); const n = subEnNombre(m[4]);
      let u = u0;
      for (let k = 0; k < n; k += 1) u = m[1] === 'arithmétique' ? add(u, r) : mul(u, r);
      return u;
    }
    case 'discriminant': {
      const p = lirePolynome(/^Calcule le discriminant Δ du trinôme (.+)\.$/.exec(e)[1]);
      assert.ok(p.has(2) && [...p.keys()].every((k) => k <= 2), e);
      const a = p.get(2); const b = p.get(1) ?? 0n; const c = p.get(0) ?? 0n;
      return R(b * b - 4n * a * c);
    }
    case 'derivee': {
      m = new RegExp(`^f\\(x\\) = (.+)\\. Calcule f′\\((${NBS})\\)\\.$`).exec(e);
      return evalPoly(derivePoly(lirePolynome(m[1])), nombre(m[2]));
    }
    case 'somme': {
      m = new RegExp(`^Calcule 1 \\+ 2 \\+ 3 \\+ … \\+ (${NB})$`).exec(e);
      const n = nombre(m[1]).n;
      let s = 0n;
      for (let k = 1n; k <= n; k += 1n) s += k;
      return R(s);
    }
    case 'ln': {
      if (e === 'ln(1)') return R(0);
      if (e === 'ln(e)') return R(1);
      if ((m = /^e\^\(ln (\d+)\)$/.exec(e))) return R(BigInt(m[1]));
      if ((m = /^ln\(e(⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)\)$/.exec(e))) return R(supEnNombre(m[1]));
      m = /^ln\(e([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\) ([+−]) ln\(e([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\)$/.exec(e);
      const a = supEnNombre(m[1]); const b = supEnNombre(m[3]);
      return R(m[2] === '+' ? a + b : a - b);
    }
    case 'log': {
      const arg = /^log\((.+)\)$/.exec(e)[1];
      const v = arg.startsWith('10') && /[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(arg) ? evaluer(arg) : nombre(arg);
      for (let n = -20; n <= 20; n += 1) if (eq(v, pow(R(10), n))) return R(n);
      throw new Error(`log non entier : ${e}`);
    }
    case 'combinaison': {
      m = /^Nombre de combinaisons de (\d+) éléments? parmi (\d+)$/.exec(e);
      assert.equal(m[1] === '1', !/éléments/.test(e), `accord de « élément » : ${e}`);
      return R(C(BigInt(m[2]), BigInt(m[1])));
    }
    case 'integrale': {
      m = /^∫₀([⁰¹²³⁴⁵⁶⁷⁸⁹]+) (?:\((.+)\)|(\S+)) dx$/.exec(e);
      const b = R(supEnNombre(m[1]));
      const p = lirePolynome(m[2] ?? m[3]);
      // Primitive F(x) = Σ c xᵖ⁺¹ / (p + 1), F(0) = 0.
      return [...p].reduce((s, [deg, c]) => add(s, div(mul(R(c), pow(b, deg + 1)), R(deg + 1))), R(0));
    }
    default: throw new Error(`type inconnu : ${qn.type}`);
  }
}

const rangDe = (c) => CLASSES.indexOf(c);
const avant = (c, ref) => rangDe(c) < rangDe(ref);

/** Contrôles de forme et de programme sur une question. */
function controler(qn, classe, contexte) {
  const v = versR(qn.valeur);
  let attendu;
  try { attendu = recalculer(qn); } catch (err) { throw new Error(`${contexte} : énoncé non relu « ${qn.enonce} » (${err.message})`); }
  assert.ok(eq(v, attendu), `${contexte} : « ${qn.enonce} » donne ${txt(qn.valeur)}, recalculé ${txt(attendu)}`);
  // La réponse écrite se relit à l'identique ; la correction la contient.
  const ecrite = ecrire(qn.valeur);
  assert.ok(eq(versR(lireNombre(ecrite)), v), `${contexte} : réponse mal écrite ${ecrite}`);
  assert.ok(qn.correction.includes(ecrite), `${contexte} : correction sans la réponse : ${qn.correction}`);
  for (const t of [qn.enonce, qn.correction]) {
    assert.doesNotMatch(t, /NaN|undefined|Infinity|null|\[object|  |\+ −|− −|\+ \+|\d\.\d|-\d|\d-/, `${contexte} : texte suspect « ${t} »`);
    assert.doesNotMatch(t, /(^|[^\d])1x|[+−] 0x|\(\+/, `${contexte} : écriture maladroite « ${t} »`);
  }
  assert.ok(tapable(qn, classe), `${contexte} : réponse ${ecrite} impossible à taper au clavier de la classe`);
  // Pas de résultat ni de nombre négatif avant la 5e.
  if (avant(classe, 'cinquieme')) {
    assert.ok(v.n >= 0n, `${contexte} : résultat négatif avant la 5e : ${qn.enonce}`);
    assert.doesNotMatch(qn.enonce, /\(−|^−|= −/, `${contexte} : nombre négatif avant la 5e : ${qn.enonce}`);
  }
  // Pas de décimal avant le CM1 ; résultats entiers.
  if (avant(classe, 'cm1')) {
    assert.equal(v.d, 1n, `${contexte} : résultat non entier : ${qn.enonce}`);
    assert.doesNotMatch(qn.enonce, /,/, `${contexte} : décimal avant le CM1 : ${qn.enonce}`);
  }
  // Réponses de taille raisonnable pour du calcul mental.
  assert.ok(babs(v.n) <= 1_000_000n && v.d <= 10_000n, `${contexte} : réponse trop grande ${ecrite}`);
}

test('chaque famille de chaque classe et de chaque niveau : 300 tirages recalculés', () => {
  const r = rng(11);
  let n = 0;
  for (const classe of CLASSES) {
    for (const d of DIFFICULTES) {
      const familles = PROGRAMME[classe][d];
      assert.ok(familles.length >= 4, `${classe} ${d} : au moins 4 sortes de questions`);
      familles.forEach(([nom], k) => {
        for (let i = 0; i < 300; i += 1) {
          controler(questionDeFamille(classe, d, k, r), classe, `${classe}/${d}/${nom}`);
          n += 1;
        }
      });
    }
  }
  assert.ok(n > 60_000);
});

test('séries de 10 : énoncés tous différents, 3 000 séries recalculées', () => {
  const r = rng(12);
  for (let s = 0; s < 3000; s += 1) {
    const classe = CLASSES[s % CLASSES.length];
    const d = DIFFICULTES[Math.floor(s / CLASSES.length) % 3];
    const serie = genererSerie(classe, d, TAILLE_SERIE, r);
    assert.equal(serie.length, TAILLE_SERIE);
    assert.equal(new Set(serie.map((x) => x.enonce)).size, TAILLE_SERIE, `${classe} ${d} : doublon dans une série`);
    serie.forEach((x, i) => { assert.equal(x.id, i + 1); controler(x, classe, `${classe}/${d}`); });
  }
});

test('mode 60 secondes : 50 questions à la suite, toutes justes et variées', () => {
  const r = rng(13);
  for (const classe of CLASSES) {
    for (const d of DIFFICULTES) {
      const suivante = creerTirage(classe, d, r);
      const l = Array.from({ length: 50 }, () => suivante());
      for (const x of l) controler(x, classe, `${classe}/${d}`);
      assert.ok(new Set(l.map((x) => x.famille)).size >= Math.min(4, PROGRAMME[classe][d].length));
      assert.ok(new Set(l.map((x) => x.enonce)).size >= 30, `${classe} ${d} : trop de répétitions`);
    }
  }
});

test('le niveau Expert est plus dur que le niveau Débutant (réponses plus grandes ou plus variées)', () => {
  // Contrôle de bon sens sur le primaire : la taille moyenne des réponses augmente.
  const r = rng(14);
  for (const classe of ['cp', 'ce1', 'ce2']) {
    const moy = (d) => {
      let s = 0;
      for (let i = 0; i < 2000; i += 1) { const x = genererSerie(classe, d, 1, r)[0]; s += Number(x.valeur.n) / Number(x.valeur.d); }
      return s / 2000;
    };
    assert.ok(moy('expert') > moy('debutant'), classe);
  }
});

test('classe ou niveau inconnus : valeurs par défaut, sans plantage', () => {
  const s = genererSerie('inconnue', 'bizarre', 5, rng(15));
  assert.equal(s.length, 5);
  assert.equal(s[0].classe, 'sixieme');
  assert.equal(s[0].difficulte, 'debutant');
});

// ── Lecture des réponses ────────────────────────────────────────────────────

test('réponses : virgule ou point, signe moins, espaces, fractions équivalentes', () => {
  const v = (t) => { const x = lireNombre(t); return x && `${x.n}/${x.d}`; };
  assert.equal(v('3,5'), '7/2');
  assert.equal(v('3.5'), '7/2');
  assert.equal(v(' 3,50 '), '7/2');
  assert.equal(v(',5'), '1/2');
  assert.equal(v('-4'), '-4/1');
  assert.equal(v('−4'), '-4/1');
  assert.equal(v('+4'), '4/1');
  assert.equal(v('1 000'), '1000/1');
  assert.equal(v('1 000'), '1000/1');
  assert.equal(v('3/4'), '3/4');
  assert.equal(v('6/8'), '3/4');
  assert.equal(v('-3/4'), '-3/4');
  assert.equal(v('0'), '0/1');
  for (const mauvais of ['', ' ', 'abc', '3,,4', '3,4,5', '1/0', '/4', '3/', '--3', '3-', '3 x', '1e3', null, undefined]) {
    assert.equal(lireNombre(mauvais), null, String(mauvais));
  }
});

test('juger : 7 × 8 → 56 ; 3,5 = 3.5 = 7/2 ; mauvaise réponse ; texte illisible', () => {
  assert.deepEqual(juger({ valeur: { n: 56, d: 1 } }, '56'), { lisible: true, juste: true });
  assert.deepEqual(juger({ valeur: { n: 56, d: 1 } }, '54'), { lisible: true, juste: false });
  for (const t of ['3,5', '3.5', '7/2', '3,50']) assert.equal(juger({ valeur: { n: 7, d: 2 } }, t).juste, true, t);
  assert.deepEqual(juger({ valeur: { n: 7, d: 2 } }, 'trois'), { lisible: false, juste: false });
  assert.equal(juger({ valeur: { n: -8, d: 1 } }, '−8').juste, true);
  assert.equal(juger({ valeur: { n: -8, d: 1 } }, '8').juste, false);
  // Chaque bonne réponse tirée au hasard, tapée avec une virgule ou un point, est acceptée.
  const r = rng(16);
  for (const classe of CLASSES) {
    for (const x of genererSerie(classe, 'expert', 10, r)) {
      const e = ecrire(x.valeur).replace(/ /g, '');
      assert.equal(juger(x, e).juste, true, `${x.enonce} : ${e}`);
      assert.equal(juger(x, e.replace(',', '.').replace('−', '-')).juste, true, `${x.enonce} : ${e} (point)`);
    }
  }
});

test('écriture française des nombres', () => {
  assert.equal(ecrire({ n: 1000, d: 1 }), '1 000');
  assert.equal(ecrire({ n: 76000, d: 1 }), '76 000');
  assert.equal(ecrire({ n: 7, d: 2 }), '3,5');
  assert.equal(ecrire({ n: 1, d: 10000 }), '0,0001');
  assert.equal(ecrire({ n: -3, d: 1 }), '−3');
  assert.equal(ecrire({ n: 2, d: 3 }), '2/3');
  assert.equal(ecrire({ n: 0, d: 1 }), '0');
});

// ── XP, records, historique ─────────────────────────────────────────────────

test('XP : 1, 2 ou 3 par bonne réponse, +5 si 10/10 ; 60 secondes plafonné à 30 bonnes réponses', () => {
  assert.equal(xpPartie({ mode: 'serie', difficulte: 'debutant', justes: 7, total: 10 }), 7);
  assert.equal(xpPartie({ mode: 'serie', difficulte: 'expert', justes: 10, total: 10 }), 35);
  assert.equal(xpPartie({ mode: 'serie', difficulte: 'intermediaire', justes: 0, total: 10 }), 0);
  assert.equal(xpPartie({ mode: 'chrono', difficulte: 'intermediaire', justes: 12, total: 14 }), 24);
  assert.equal(xpPartie({ mode: 'chrono', difficulte: 'debutant', justes: 80, total: 80 }), 30);
});

test('records : plus de bonnes réponses, puis moins de temps ; nouveau record signalé', () => {
  const partie = (id, justes, temps, mode = 'serie') => ({
    id, date: `2026-12-1${id}T10:00:00.000Z`, classe: 'cm1', difficulte: 'expert', mode, justes, total: 10, temps, points: justes,
  });
  let e = etatVide();
  let r = enregistrerPartie(e, partie(1, 7, 50_000)); e = r.etat;
  assert.equal(r.nouveauRecord, true);
  r = enregistrerPartie(e, partie(2, 6, 20_000)); e = r.etat;
  assert.equal(r.nouveauRecord, false);
  assert.equal(recordDe(e, 'cm1', 'expert', 'serie').justes, 7);
  r = enregistrerPartie(e, partie(3, 7, 40_000)); e = r.etat;
  assert.equal(r.nouveauRecord, true);
  assert.equal(recordDe(e, 'cm1', 'expert', 'serie').temps, 40_000);
  r = enregistrerPartie(e, partie(4, 7, 40_000)); e = r.etat;
  assert.equal(r.nouveauRecord, false, 'égalité : le premier record reste');
  r = enregistrerPartie(e, partie(5, 0, 1000, 'chrono')); e = r.etat;
  assert.equal(r.nouveauRecord, false, '0 bonne réponse n’est jamais un record');
  assert.equal(e.parties, 5);
  assert.deepEqual(e.historique.map((h) => h.id), [5, 4, 3, 2, 1]);
  for (let i = 6; i < 50; i += 1) e = enregistrerPartie(e, partie(i, 1, 1000)).etat;
  assert.equal(e.historique.length, MAX_HISTORIQUE);
  assert.equal(e.historique[0].id, 49);
});

test('niveau choisi mémorisé ; temps et sous-titre lisibles', () => {
  const e = choisirDifficulte(etatVide(), 'expert', 1000);
  assert.equal(difficulteDe(e), 'expert');
  assert.equal(difficulteDe(choisirDifficulte(e, 'nimporte', 2000)), 'expert');
  assert.equal(difficulteDe(undefined), 'debutant');
  assert.equal(formaterTemps(43_210), '43,2 s');
  assert.equal(formaterTemps(5_000), '5 s');
  assert.equal(formaterTemps(75_000), '1 min 15 s');
  assert.equal(formaterTemps(119_990), '2 min');
  assert.match(resumeAccueil(undefined), /série de 10 ou 60 secondes/);
  const un = enregistrerPartie(etatVide(), { id: 'a', date: '2026-12-11T10:00:00Z', classe: 'cp', difficulte: 'debutant', mode: 'serie', justes: 8, total: 10, temps: 30_000, points: 8 }).etat;
  assert.equal(resumeAccueil(un), '1 partie jouée · dernière : 8/10');
});

// ── Fusion entre appareils ──────────────────────────────────────────────────

function etatAuHasard(r) {
  const e = etatVide();
  e.difficulte = DIFFICULTES[Math.floor(r() * 3)];
  e.majDifficulte = 1_790_000_000_000 + Math.floor(r() * 4) * 1000;
  e.parties = Math.floor(r() * 30);
  for (const cle of ['cp|debutant|serie', 'cp|debutant|chrono', 'troisieme|expert|serie']) {
    if (r() < 0.6) {
      e.records[cle] = { id: `r${Math.floor(r() * 5)}`, justes: Math.floor(r() * 11), total: 10, temps: 1000 * Math.floor(r() * 5), date: `2026-12-0${1 + Math.floor(r() * 3)}T00:00:00Z` };
    }
  }
  // Une partie a un id unique : même id → même contenu sur les deux appareils.
  e.historique = Array.from({ length: 40 }, (_, i) => i).filter(() => r() < 0.5).map((i) => ({
    id: `p${i}`, date: `2026-12-${String(1 + (i % 28)).padStart(2, '0')}T10:00:${String(i).padStart(2, '0')}Z`, classe: 'cp', difficulte: 'debutant', mode: 'serie', justes: i % 11, total: 10, temps: 1000 * i, points: i % 11,
  })).sort((x, y) => y.date.localeCompare(x.date)).slice(0, MAX_HISTORIQUE);
  return e;
}

test('fusion : commutative, associative, idempotente ; aucun record perdu', () => {
  const r = rng(17);
  const canon = (x) => JSON.stringify(x, Object.keys(x ?? {}).length ? undefined : undefined);
  for (let i = 0; i < 400; i += 1) {
    const a = etatAuHasard(r); const b = etatAuHasard(r); const c = etatAuHasard(r);
    const ab = fusionnerCalculMental(a, b);
    assert.deepEqual(ab, fusionnerCalculMental(b, a), `commutativité ${i}`);
    assert.deepEqual(fusionnerCalculMental(ab, c), fusionnerCalculMental(a, fusionnerCalculMental(b, c)), `associativité ${i}`);
    assert.deepEqual(canon(fusionnerCalculMental(ab, ab)), canon(ab), `idempotence ${i}`);
    assert.equal(ab.parties, Math.max(a.parties, b.parties));
    for (const src of [a, b]) {
      for (const [k, rec] of Object.entries(src.records)) assert.equal(meilleur(ab.records[k], rec), ab.records[k], `record ${k} perdu`);
    }
    assert.ok(ab.historique.length <= MAX_HISTORIQUE);
    for (let k = 1; k < ab.historique.length; k += 1) assert.ok(ab.historique[k - 1].date >= ab.historique[k].date);
  }
  assert.equal(fusionnerCalculMental(undefined, undefined), undefined);
  assert.deepEqual(fusionnerCalculMental(etatVide(), null), etatVide());
  assert.ok(fusionnerCalculMental({ records: null, historique: 'x' }, { records: { k: null }, historique: [null] }));
});
