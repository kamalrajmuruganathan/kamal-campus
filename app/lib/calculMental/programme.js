/**
 * Calcul mental — contenu par classe et par niveau (Débutant, Intermédiaire, Expert).
 *
 * Chaque entrée : [générateur, paramètres]. Repères suivis (programmes de l'Éducation nationale) :
 *  - CP : nombres jusqu'à 100, sommes et différences jusqu'à 20, compléments à 10, doubles ;
 *  - CE1 : tables de 2 à 5, compléments à 100, doubles et moitiés ;
 *  - CE2 : toutes les tables, × 10 et × 100 des entiers ;
 *  - CM1 : divisions par les tables, premiers décimaux, fraction d'une quantité ;
 *  - CM2 : × 10, × 100, × 1 000, ÷ 10, ÷ 100 des décimaux, fractions d'une quantité ;
 *  - 6e : × 0,1 et × 0,01, pourcentages simples (10, 25, 50, 75 %), fractions de même dénominateur ;
 *  - 5e : priorités opératoires, addition et soustraction de relatifs (premiers résultats négatifs) ;
 *  - 4e : produit et quotient de relatifs, carrés, racines carrées, puissances, équations ;
 *  - 3e : pourcentages d'évolution, opérations sur les fractions, puissances de 10 ;
 *  - 2de : coefficients multiplicateurs, évolutions successives et réciproques, valeur absolue,
 *    écriture scientifique ;
 *  - 1re : suites, dérivée d'un polynôme, discriminant (1re générale seulement), somme 1 + 2 + … + n ;
 *  - Terminale : logarithme népérien, dénombrement, intégrales simples ;
 *    Terminale technologique : logarithme décimal.
 * Aucun résultat négatif avant la 5e ; aucun décimal avant le CM1.
 */

const T25 = [2, 3, 4, 5];
const T29 = [2, 3, 4, 5, 6, 7, 8, 9];
const T69 = [6, 7, 8, 9];

export const PROGRAMME = {
  cp: {
    debutant: [
      ['addition', { a: [1, 9], b: [1, 9], max: 10 }],
      ['soustraction', { a: [2, 10], b: [1, 9] }],
      ['complement', { cible: 10 }],
      ['double', { a: [2, 6] }],
    ],
    intermediaire: [
      ['addition', { a: [2, 18], b: [2, 9], max: 20, min: 11 }],
      ['soustraction', { a: [11, 20], b: [1, 9] }],
      ['complement', { cible: 10 }],
      ['double', { a: [2, 10] }],
      ['addition', { a: [10, 90], b: [10, 90], pas: 10, max: 100 }],
    ],
    expert: [
      ['addition', { a: [6, 15], b: [5, 9], max: 20, min: 12 }],
      ['soustraction', { a: [11, 20], b: [2, 12] }],
      ['complement', { cible: 20 }],
      ['moitie', { a: [2, 20] }],
      ['addition', { a: [11, 89], b: [10, 10], max: 99 }],
      ['soustraction', { a: [20, 99], b: [10, 10] }],
    ],
  },
  ce1: {
    debutant: [
      ['addition', { a: [3, 15], b: [3, 9], max: 20 }],
      ['soustraction', { a: [10, 20], b: [2, 9] }],
      ['complement', { cible: 10 }],
      ['double', { a: [2, 10] }],
      ['moitie', { a: [2, 20] }],
      ['table', { tables: [2, 5] }],
    ],
    intermediaire: [
      ['addition', { a: [11, 89], b: [2, 9], max: 100 }],
      ['soustraction', { a: [21, 99], b: [2, 9] }],
      ['complement', { cible: 100, pas: 10 }],
      ['table', { tables: T25 }],
      ['double', { a: [11, 50] }],
      ['moitie', { a: [20, 100] }],
    ],
    expert: [
      ['addition', { a: [11, 79], b: [11, 49], max: 100 }],
      ['soustraction', { a: [30, 99], b: [11, 49] }],
      ['complement', { cible: 100 }],
      ['table', { tables: T25 }],
      ['double', { a: [26, 99] }],
      ['moitie', { a: [22, 100] }],
    ],
  },
  ce2: {
    debutant: [
      ['table', { tables: T25 }],
      ['addition', { a: [11, 79], b: [11, 49], max: 100 }],
      ['complement', { cible: 100, pas: 10 }],
      ['double', { a: [11, 50] }],
      ['moitie', { a: [20, 100] }],
      ['fois10', { ops: ['×10'], x: [2, 99] }],
    ],
    intermediaire: [
      ['table', { tables: T29 }],
      ['complement', { cible: 100 }],
      ['addition', { a: [100, 900], b: [10, 500], pas: 10, max: 1000 }],
      ['soustraction', { a: [200, 990], b: [10, 500], pas: 10 }],
      ['fois10', { ops: ['×10', '×100'], x: [2, 99] }],
      ['double', { a: [50, 250] }],
    ],
    expert: [
      ['table', { tables: T69 }],
      ['complement', { cible: 1000, pas: 10 }],
      ['addition', { a: [101, 899], b: [11, 99], max: 999 }],
      ['soustraction', { a: [150, 999], b: [11, 99] }],
      ['fois10', { ops: ['×10', '×100'], x: [11, 999] }],
      ['moitie', { a: [100, 200] }],
      ['produit', { a: [20, 30, 40, 50, 60, 70, 80, 90], b: [2, 9] }],
    ],
  },
  cm1: {
    debutant: [
      ['table', { tables: T29 }],
      ['fois10', { ops: ['×10', '×100'], x: [2, 999] }],
      ['complement', { cible: 100 }],
      ['double', { a: [50, 250] }],
      ['moitie', { a: [50, 300] }],
      ['division', { tables: T25 }],
    ],
    intermediaire: [
      ['division', { tables: T29 }],
      ['fois10', { ops: ['×10', '×100', '×1000', '÷10'], x: [2, 990], entierSeul: true }],
      ['decimaux', { op: '+', dec: 1, a: [1, 9], b: [1, 9] }],
      ['fractionDe', { dens: [2, 4, 10], max: 100 }],
      ['complement', { cible: 1000, pas: 10 }],
      ['produit', { a: [25, 50, 11], b: [2, 9] }],
    ],
    expert: [
      ['decimaux', { op: '+', dec: 1, a: [1, 20], b: [1, 20] }],
      ['decimaux', { op: '-', dec: 1, a: [2, 20], b: [1, 10] }],
      ['fois10', { ops: ['×10', '×100'], x: [1, 99], dec: 1 }],
      ['fractionDe', { dens: [2, 3, 4, 5, 10], numMax: 3, max: 100 }],
      ['moitie', { a: [11, 99], pair: false }],
      ['complement', { cible: 1, dec: 1 }],
      ['division', { tables: T69 }],
    ],
  },
  cm2: {
    debutant: [
      ['table', { tables: T69 }],
      ['division', { tables: T29 }],
      ['fois10', { ops: ['×10', '×100', '×1000'], x: [2, 999] }],
      ['decimaux', { op: '+', dec: 1, a: [1, 20], b: [1, 20] }],
      ['fractionDe', { dens: [2, 4, 10], max: 100 }],
    ],
    intermediaire: [
      ['fois10', { ops: ['×10', '×100', '×1000', '÷10', '÷100'], x: [1, 99], dec: 1 }],
      ['fractionDe', { dens: [2, 3, 4, 5, 10], numMax: 4, max: 100 }],
      ['complement', { cible: 1, dec: 2, pas: 5 }],
      ['complement', { cible: 10, dec: 1 }],
      ['decimaux', { op: '+', dec: 2, a: [0, 9], b: [0, 9] }],
      ['produit', { a: [25, 50, 11, 12, 15], b: [2, 9] }],
    ],
    expert: [
      ['fois10', { ops: ['×10', '×100', '×1000', '÷10', '÷100'], x: [1, 99], dec: 2 }],
      ['decimaux', { op: '-', dec: 2, a: [1, 20], b: [0, 9] }],
      ['fractionDe', { dens: [3, 4, 5, 10, 100], numMax: 9, max: 300 }],
      ['moitie', { a: [101, 999], pair: false }],
      ['produit', { a: [25, 50, 15, 12, 11], b: [4, 12] }],
      ['division', { tables: T69 }],
    ],
  },
  sixieme: {
    debutant: [
      ['table', { tables: T69 }],
      ['division', { tables: T29 }],
      ['fois10', { ops: ['×10', '×100', '÷10', '÷100'], x: [1, 99], dec: 1 }],
      ['decimaux', { op: '+', dec: 1, a: [1, 30], b: [1, 30] }],
      ['fractionDe', { dens: [2, 3, 4, 5, 10], numMax: 3, max: 100 }],
    ],
    intermediaire: [
      ['fois10', { ops: ['×0,1', '×0,01', '×1000', '÷1000'], x: [1, 999] }],
      ['produitDecimal', { b: [2, 9] }],
      ['pourcentage', { taux: [10, 25, 50, 75], max: 200 }],
      ['fractionDe', { dens: [3, 4, 5, 6, 10], numMax: 5, max: 120 }],
      ['decimaux', { op: '-', dec: 1, a: [2, 30], b: [1, 20] }],
      ['complement', { cible: 1, dec: 2 }],
    ],
    expert: [
      ['pourcentage', { taux: [1, 5, 10, 20, 25, 50, 75], max: 400 }],
      ['fractions', { ops: ['+meme', '-meme'] }],
      ['produitDecimal', { b: [3, 12] }],
      ['fois10', { ops: ['×0,1', '×0,01', '÷100', '÷1000'], x: [1, 99], dec: 1 }],
      ['produit', { a: [25, 50, 15, 12, 11, 99], b: [3, 12] }],
      ['decimaux', { op: '+', dec: 2, a: [0, 20], b: [0, 20] }],
    ],
  },
  cinquieme: {
    debutant: [
      ['relatifs', { max: 9 }],
      ['priorites', { formes: ['a+b×c', 'a×b+c', 'a×b−c'], max: 9 }],
      ['pourcentage', { taux: [10, 25, 50, 75], max: 200 }],
      ['fois10', { ops: ['×0,1', '×0,01', '÷10', '÷100'], x: [1, 99], dec: 1 }],
      ['fractionDe', { dens: [3, 4, 5, 10], numMax: 4, max: 100 }],
    ],
    intermediaire: [
      ['relatifs', { max: 20 }],
      ['priorites', { formes: ['a+b×c', 'a−b×c', '(a+b)×c', 'a×(b−c)', 'a+b÷c'], max: 10 }],
      ['fractions', { ops: ['+meme', '-meme'] }],
      ['pourcentage', { taux: [5, 10, 20, 25, 50, 75], max: 300 }],
      ['produitDecimal', { b: [2, 9] }],
    ],
    expert: [
      ['relatifs', { max: 15, termes: 3 }],
      ['priorites', { formes: ['a×b+c×d', '(a−b)×c', 'a×(b−c)', 'a−b×c'], max: 12, negatif: true }],
      ['fractions', { ops: ['+multiple'] }],
      ['pourcentage', { taux: [1, 5, 15, 20, 30, 40, 60], max: 500 }],
      ['relatifs', { max: 50 }],
    ],
  },
  quatrieme: {
    debutant: [
      ['relatifs', { max: 15 }],
      ['relatifsProduit', { max: 9 }],
      ['carre', { max: 12 }],
      ['puissance10', { min: 0, max: 6 }],
      ['priorites', { formes: ['a+b×c', '(a+b)×c', 'a−b×c'], max: 10, negatif: true }],
    ],
    intermediaire: [
      ['relatifsProduit', { max: 10, div: true }],
      ['exposant10', { ops: ['×', '÷'] }],
      ['puissance10', { min: -4, max: 6 }],
      ['racine', { max: 12 }],
      ['fractions', { ops: ['×', '+multiple'] }],
      ['equation', { formes: ['x+a', 'ax'] }],
      ['carre', { max: 15 }],
    ],
    expert: [
      ['priorites', { formes: ['a+b×c', 'a×b−c', '(a+b)×c', 'a×b+c×d'], max: 9, relatifs: true, negatif: true }],
      ['fractions', { ops: ['+diff', '÷'] }],
      ['puissance', { bases: [2, 3, 5], negatif: true }],
      ['equation', { formes: ['ax+b'], negatif: true }],
      ['racine', { max: 15 }],
      ['exposant10', { ops: ['×', '÷'], negatif: true }],
    ],
  },
  troisieme: {
    debutant: [
      ['carre', { max: 15, negatif: true }],
      ['racine', { max: 15 }],
      ['puissance10', { min: -4, max: 6 }],
      ['relatifsProduit', { max: 10, div: true }],
      ['priorites', { formes: ['a+b×c', 'a×b−c', '(a+b)×c'], max: 9, relatifs: true, negatif: true }],
    ],
    intermediaire: [
      ['equation', { formes: ['ax+b'], negatif: true }],
      ['fractions', { ops: ['+diff', '×', '÷'] }],
      ['evolution', { formes: ['prix'] }],
      ['puissance', { bases: [2, 3, 5, 10], negatif: true }],
      ['exposant10', { ops: ['×', '÷'], negatif: true }],
      ['pourcentage', { taux: [1, 5, 15, 20, 30, 40, 60], max: 500 }],
    ],
    expert: [
      ['equation', { formes: ['ax+b=cx+d'], negatif: true }],
      ['evolution', { formes: ['prix', 'initial'] }],
      ['exposant10', { ops: ['×', '÷', '^'], negatif: true }],
      ['fractions', { ops: ['+diff', '÷', '-meme'], negatif: true }],
      ['carre', { max: 20, negatif: true, decimal: true }],
      ['racine', { max: 20 }],
    ],
  },
  seconde: {
    debutant: [
      ['evolution', { formes: ['coef', 'prix'] }],
      ['puissance', { bases: [2, 3, 5, 10], negatif: true }],
      ['fractions', { ops: ['+diff', '×', '÷'] }],
      ['equation', { formes: ['ax+b'], negatif: true }],
      ['racine', { max: 20 }],
    ],
    intermediaire: [
      ['valeurAbsolue', {}],
      ['evolution', { formes: ['successives', 'taux'] }],
      ['puissance', { bases: [2, 3, 5, 10], negatif: true, expNegatif: true }],
      ['exposant10', { ops: ['×', '÷', '^'], negatif: true }],
      ['equation', { formes: ['ax+b=cx+d'], negatif: true }],
    ],
    expert: [
      ['evolution', { formes: ['reciproque', 'initial', 'successives'] }],
      ['scientifique', { min: -5, max: 7 }],
      ['fractions', { ops: ['+diff', '÷', '-meme'], negatif: true }],
      ['valeurAbsolue', {}],
      ['carre', { max: 25, negatif: true, decimal: true }],
    ],
  },
  premiere: {
    debutant: [
      ['suiteNum', { types: ['arith'] }],
      ['derivee', { deg: 2 }],
      ['evolution', { formes: ['coef', 'successives'] }],
      ['puissance', { bases: [2, 3, 5, 10], negatif: true, expNegatif: true }],
    ],
    intermediaire: [
      ['discriminant', {}],
      ['suiteNum', { types: ['arith', 'geo'] }],
      ['sommeEntiers', {}],
      ['derivee', { deg: 3 }],
      ['evolution', { formes: ['taux', 'reciproque'] }],
    ],
    expert: [
      ['discriminant', {}],
      ['derivee', { deg: 3 }],
      ['suiteNum', { types: ['geo'] }],
      ['sommeEntiers', {}],
      ['scientifique', { min: -6, max: 8 }],
    ],
  },
  'premiere-techno': {
    debutant: [
      ['suiteNum', { types: ['arith'] }],
      ['evolution', { formes: ['coef', 'prix'] }],
      ['derivee', { deg: 2 }],
      ['puissance10', { min: -4, max: 6 }],
    ],
    intermediaire: [
      ['suiteNum', { types: ['arith', 'geo'] }],
      ['derivee', { deg: 2 }],
      ['evolution', { formes: ['successives', 'taux'] }],
      ['equation', { formes: ['ax+b'], negatif: true }],
    ],
    expert: [
      ['derivee', { deg: 3 }],
      ['suiteNum', { types: ['geo'] }],
      ['evolution', { formes: ['reciproque', 'initial'] }],
      ['scientifique', { min: -5, max: 7 }],
    ],
  },
  terminale: {
    debutant: [
      ['logarithme', { formes: ['ln(e^n)', 'ln(1)', 'e^ln'] }],
      ['derivee', { deg: 3 }],
      ['suiteNum', { types: ['arith', 'geo'] }],
      ['evolution', { formes: ['coef', 'successives'] }],
    ],
    intermediaire: [
      ['logarithme', { formes: ['ln(e^n)', 'ln+ln', 'e^ln'] }],
      ['denombrement', {}],
      ['integrale', {}],
      ['discriminant', {}],
    ],
    expert: [
      ['integrale', {}],
      ['denombrement', {}],
      ['logarithme', { formes: ['ln+ln', 'e^ln', 'ln(e^n)'] }],
      ['derivee', { deg: 3 }],
      ['sommeEntiers', {}],
    ],
  },
  'terminale-techno': {
    debutant: [
      ['logDecimal', { negatif: false }],
      ['evolution', { formes: ['coef', 'prix'] }],
      ['suiteNum', { types: ['arith'] }],
      ['derivee', { deg: 2 }],
    ],
    intermediaire: [
      ['logDecimal', { negatif: true }],
      ['suiteNum', { types: ['arith', 'geo'] }],
      ['evolution', { formes: ['successives', 'taux'] }],
      ['derivee', { deg: 3 }],
    ],
    expert: [
      ['logDecimal', { negatif: true }],
      ['evolution', { formes: ['reciproque', 'initial'] }],
      ['suiteNum', { types: ['geo'] }],
      ['scientifique', { min: -5, max: 7 }],
    ],
  },
};
