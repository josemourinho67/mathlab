// Geradores por tópico e dificuldade. Cada gerador devolve um rascunho:
//   { kind, left, right?, given?, answer, style?, traps }
// kind: 'value' (calcular), 'solve' (achar x) ou 'blank' (completar a identidade).
// traps: erros comuns, usados como alternativas incorretas.
import * as Q from './rational.js';
import { num, X, BLANK, bin, frac, power, radical, coef, plus, plusTerm, juxtapose } from './expression.js';

const { R } = Q;

/* ---------- sorteio ---------- */
const int = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const pick = (list) => list[int(0, list.length - 1)];
const nonZero = (min, max) => { for (;;) { const v = int(min, max); if (v) return v; } };
/** Sorteia até a condição valer; todas as condições usadas são fáceis de satisfazer. */
function until(make, ok) {
  for (let i = 0; i < 2000; i++) { const v = make(); if (ok(v)) return v; }
  throw new Error('Gerador sem solução');
}
const coprime = (a, b) => R(a, b).d === b;
const properFraction = (dens) => {
  const d = pick(dens);
  return R(until(() => int(1, d - 1), (n) => coprime(n, d)), d);
};
/** Decimal com exatamente `places` casas (último dígito diferente de zero). */
const decimal = (min, max, places) =>
  R(until(() => int(min, max), (v) => v % 10 !== 0), 10 ** places);

/* ---------- montagem ---------- */
const value = (left, answer, traps = [], extra = {}) => ({ kind: 'value', left, answer: Q.toR(answer), traps, ...extra });
const solve = (left, right, x, traps = []) => ({ kind: 'solve', left, right, answer: Q.toR(x), traps: [-x, ...traps] });
const blank = (left, right, answer, traps = []) => ({ kind: 'blank', left, right, answer: Q.toR(answer), traps });
const op = (sym, a, b, answer, traps) => value(bin(sym, num(a), num(b)), answer, traps);

/* ---------- 1. aritmética ---------- */
const sum = (min, max) => () => {
  const a = int(min, max), b = int(min, max);
  return op('+', a, b, a + b, [a + b + 10, a + b - 10, a + b + 1, a + b - 1]);
};
const difference = (min, max, allowNegative) => () => {
  const [a, b] = until(() => [int(min, max), int(min, max)], ([p, q]) => (allowNegative ? p !== q : p > q));
  return op('−', a, b, a - b, [b - a, a - b + 10, a - b - 10, a - b + 1]);
};
const product = (a0, a1, b0, b1) => () => {
  let a = int(a0, a1), b = int(b0, b1);
  if (Math.random() < 0.5) [a, b] = [b, a];
  return op('×', a, b, a * b, [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a * b + 10]);
};
const quotient = (d0, d1, q0, q1) => () => {
  const d = int(d0, d1), q = int(q0, q1);
  return op('÷', d * q, d, q, [q + 1, q - 1, q + 2, q + 10]);
};
const precedence = () => {
  const b = int(3, 12), c = int(3, 12), a = int(5, 99);
  const s = pick(['+', '−']);
  const answer = s === '+' ? a + b * c : a - b * c;
  return value(bin(s, num(a), bin('×', num(b), num(c))), answer,
    [s === '+' ? (a + b) * c : (a - b) * c, -answer, answer + c, answer - c]);
};
const signedOperation = () => {
  const a = int(4, 60), b = int(4, 60), p = int(3, 15), q = int(3, 12);
  return pick([
    () => op('+', -a, b, b - a, [a - b, a + b, -a - b]),
    () => op('−', -a, b, -a - b, [a + b, b - a, a - b]),
    () => op('−', a, -b, a + b, [a - b, b - a, -a - b]),
    () => op('×', -p, q, -p * q, [p * q, -p * (q + 1), -p * (q - 1)]),
    () => op('×', -p, -q, p * q, [-p * q, p * (q + 1), p * (q - 1)]),
    () => op('÷', -p * q, q, -p, [p, -p - 1, -p + 1]),
  ])();
};

/* ---------- 2. equações do 1º grau ---------- */
/** Equação a·x + b = c, com c calculado a partir da solução. */
const oneSide = (a, b, x) =>
  solve(plus(coef(a, X), b), num(a * x + b), x, [x + 1, x - 1, x + 2, ...((2 * b) % a === 0 ? [x + (2 * b) / a] : [])]);

const linearEasy = () => {
  const [a, b, x] = until(
    () => [Math.random() < 0.2 ? 1 : int(2, 6), nonZero(-20, 20), int(1, 12)],
    ([p, q, r]) => p * r + q >= 0);
  return oneSide(a, b, x);
};
const linearMedium = () => oneSide(int(3, 12), nonZero(-40, 40), nonZero(-12, 12));
const linearReversed = () => {
  const a = int(2, 9), b = int(2, 40), x = nonZero(-10, 12);
  return solve(bin('−', num(b), coef(a, X)), num(b - a * x), x, [x + 1, x - 1, x - 2]);
};
const bothSides = (coefs, xs, bMax, dMax) => () => {
  const [a, c, x, b, d] = until(() => {
    const p = nonZero(...coefs), q = nonZero(...coefs), r = nonZero(...xs), s = nonZero(-bMax, bMax);
    return [p, q, r, s, p * r + s - q * r];
  }, ([p, q, , , t]) => p !== q && t !== 0 && Math.abs(t) <= dMax);
  const traps = [x + 1, x - 1, x + 2];
  if (a + c !== 0 && (d - b) % (a + c) === 0) traps.unshift((d - b) / (a + c));
  if ((d + b) % (a - c) === 0) traps.unshift((d + b) / (a - c));
  return solve(plus(coef(a, X), b), plus(coef(c, X), d), x, traps);
};
const threeTerms = () => {
  const [a, c] = until(() => [nonZero(-12, 12), nonZero(-12, 12)], ([p, q]) => p + q !== 0);
  const b = nonZero(-60, 60), x = nonZero(-15, 15);
  return solve(plusTerm(plus(coef(a, X), b), c, X), num((a + c) * x + b), x, [x + 1, x - 1, x + 2]);
};

/* ---------- 3. frações e decimais ---------- */
const F = (v) => num(v, 'frac');
const D = (v) => num(v, 'dec');
const asFraction = { style: 'frac' };
const asDecimal = { style: 'dec' };

const fractionSum = (makePair) => () => {
  const [a, b] = makePair();
  const plusSign = Math.random() < 0.5;
  const answer = plusSign ? Q.add(a, b) : Q.sub(a, b);
  const traps = [
    R(plusSign ? a.n + b.n : Math.abs(a.n - b.n) || 1, a.d + b.d),
    R(plusSign ? a.n + b.n : a.n - b.n, a.d * b.d),
    Q.add(answer, R(1, a.d)),
    Q.sub(answer, R(1, b.d)),
    plusSign ? Q.sub(a, b) : Q.add(a, b),
  ];
  return value(bin(plusSign ? '+' : '−', F(a), F(b)), answer, traps, asFraction);
};
const sameDenominator = () => until(() => {
  const d = pick([3, 5, 7, 8, 9, 10, 11]);
  return [properFraction([d]), properFraction([d])];
}, ([a, b]) => a.n > b.n);
const unlikeDenominators = (dens, allowNegative) => () => until(
  () => [properFraction(dens), properFraction(dens)],
  ([a, b]) => a.d !== b.d && (allowNegative || Q.sign(Q.sub(a, b)) > 0));
const fractionOfInteger = () => {
  const f = properFraction([2, 3, 4, 5, 6, 8, 10]), k = int(2, 9);
  const whole = f.d * k;
  return value(bin('×', F(f), num(whole)), f.n * k, [k, f.n * k + k, f.n * k + f.n, f.n * k - 1], asFraction);
};
const fractionProduct = () => {
  const a = properFraction([2, 3, 4, 5, 6, 7, 8]), b = properFraction([2, 3, 4, 5, 6, 7, 8]);
  const answer = Q.mul(a, b);
  return value(bin('×', F(a), F(b)), answer,
    [Q.div(a, b), R(a.n * b.n, a.d + b.d), Q.div(b, a), R(a.n + b.n, a.d * b.d)], asFraction);
};
const fractionQuotient = () => {
  const [a, b] = until(() => [properFraction([2, 3, 4, 5, 6, 7, 8, 9]), properFraction([2, 3, 4, 5, 6, 7, 8, 9])], ([p, q]) => !Q.eq(p, q));
  return value(bin('÷', F(a), F(b)), Q.div(a, b),
    [Q.mul(a, b), Q.div(b, a), R(a.n * b.d, a.d * b.n + 1), R(a.n * b.d + 1, a.d * b.n)], asFraction);
};
const decimalSum = (min, max, places, allowNegative) => () => {
  const plusSign = Math.random() < 0.5;
  const [a, b] = until(() => [decimal(min, max, places), decimal(min, max, places)],
    ([p, q]) => plusSign || (allowNegative ? !Q.eq(p, q) : Q.sign(Q.sub(p, q)) > 0));
  const answer = plusSign ? Q.add(a, b) : Q.sub(a, b);
  const step = R(1, 10 ** places);
  return value(bin(plusSign ? '+' : '−', D(a), D(b)), answer,
    [Q.add(answer, R(1)), Q.sub(answer, R(1)), Q.add(answer, step), Q.sub(answer, step), Q.add(answer, R(1, 10))], asDecimal);
};
const decimalProduct = (makeB) => () => {
  const a = decimal(2, 99, 1), b = makeB();
  const answer = Q.mul(a, b);
  return value(bin('×', D(a), D(b)), answer,
    [Q.mul(answer, R(10)), Q.div(answer, R(10)), Q.add(answer, a), Q.sub(answer, a), Q.add(answer, R(1, 10))], asDecimal);
};
const decimalQuotient = () => {
  const d = decimal(2, 25, 1), q = Math.random() < 0.6 ? R(int(2, 20)) : decimal(11, 99, 1);
  return value(bin('÷', D(Q.mul(d, q)), D(d)), q,
    [Q.mul(q, R(10)), Q.div(q, R(10)), Q.add(q, R(1)), Q.sub(q, R(1))], asDecimal);
};

/* ---------- 4. potências e raízes ---------- */
const powerOf = (a0, a1, k0, k1) => () => {
  const a = int(a0, a1), k = int(k0, k1), v = a ** k;
  return value(power(num(a), k), v, [a * k, (a + 1) ** k, (a - 1) ** k, v + a, v - a]);
};
const rootOf = (r0, r1, k = 2) => () => {
  const r = int(r0, r1), v = r ** k;
  return value(radical(num(v), k), r, [r + 1, r - 1, r + 2, r + 10, ...(v % k === 0 ? [v / k] : [])]);
};
const squarePlus = (aMax, makeB) => () => {
  const a = int(2, aMax), b = makeB(), s = pick(['+', '−']);
  const answer = s === '+' ? a * a + b.v : a * a - b.v;
  return value(bin(s, power(num(a), 2), b.node), answer,
    [s === '+' ? 2 * a + b.v : 2 * a - b.v, s === '+' ? a * a - b.v : a * a + b.v, answer + 1, answer - 2]);
};
const smallInt = () => { const v = int(1, 20); return { v, node: num(v) }; };
const smallSquare = () => { const v = int(2, 10); return { v: v * v, node: power(num(v), 2) }; };
const smallRoot = () => { const v = int(2, 12); return { v, node: radical(num(v * v)) }; };
const negativeBase = () => {
  const k = int(2, 3), a = int(2, k === 2 ? 15 : 9), v = (-a) ** k;
  return value(power(num(-a), k), v, [-v, -a * k, (-(a + 1)) ** k, (-(a - 1)) ** k]);
};
const negativeExponent = () => {
  const k = int(1, 3), a = int(2, k === 1 ? 12 : k === 2 ? 10 : 5);
  return value(power(num(a), -k), R(1, a ** k), [R(-(a ** k)), R(1, a * (k + 1)), R(a ** k), R(-1, a ** k)], asFraction);
};
const powerQuotient = () => {
  const a = int(2, 9), low = int(2, 4), gap = int(1, 3);
  return value(bin('÷', power(num(a), low + gap), power(num(a), low)), a ** gap,
    [a * gap, a ** (gap + 1), a ** gap + a, a ** gap - 1]);
};
const powerProduct = () => {
  const a = int(2, 9), b = int(2, 9);
  return value(bin('×', num(a), power(num(b), 2)), a * b * b, [(a * b) ** 2, 2 * a * b, a * b * (b + 1), a * b * (b - 1)]);
};

/* ---------- 5. equações com parênteses ---------- */
const parenSimple = () => {
  const [a, b, x] = until(() => [int(2, 6), nonZero(-9, 9), int(1, 12)], ([, q, r]) => r + q > 0);
  return solve(coef(a, plus(X, b)), num(a * (x + b)), x, [x + b, x + 2 * b, x + 1, x - 1]);
};
const parenOffset = () => {
  const a = int(2, 9), b = nonZero(-9, 9), c = nonZero(-20, 20), x = nonZero(-10, 12);
  return solve(plus(coef(a, plus(X, b)), c), num(a * (x + b) + c), x, [x + b, x + 1, x - 1, x + 2]);
};
const parenCoefficient = () => {
  const a = int(2, 7), b = int(2, 6), c = nonZero(-12, 12), x = nonZero(-10, 12);
  return solve(coef(a, plus(coef(b, X), c)), num(a * (b * x + c)), x, [x + 1, x - 1, x + 2, x - 2]);
};
const parenBothSides = () => {
  const [a, b, c, d, x] = until(() => {
    const p = nonZero(-9, 9), q = nonZero(-12, 12), r = nonZero(-9, 9), s = nonZero(-15, 15);
    return [p, q, r, (p * (s + q)) / r - s, s];
  }, ([p, q, r, t]) => p !== r && t !== q && Math.abs(p) > 1 && Math.abs(r) > 1 && Number.isInteger(t) && t !== 0 && Math.abs(t) <= 40);
  return solve(coef(a, plus(X, b)), coef(c, plus(X, d)), x, [x + 1, x - 1, x + b, x + d]);
};
const parenDifference = () => {
  const [a, c] = until(() => [int(2, 9), int(2, 9)], ([p, q]) => p !== q);
  const b = nonZero(-12, 12), d = nonZero(-12, 12), x = nonZero(-12, 15);
  return solve(bin('−', coef(a, plus(X, b)), coef(c, plus(X, d))), num(a * (x + b) - c * (x + d)), x, [x + 1, x - 1, x + 2, x - 2]);
};

/* ---------- 6. equações com frações ---------- */
const xOver = (d, k = 1) => frac(coef(k, X), num(d));
const fractionSimple = () => {
  const a = int(2, 9), q = int(1, 12);
  return solve(xOver(a), num(q), a * q, [q + a, q, a * (q + 1), a * (q - 1)]);
};
const fractionOffset = (signed) => () => {
  const a = int(2, signed ? 12 : 9), q = signed ? nonZero(-10, 12) : int(1, 12), b = nonZero(-15, 15);
  return solve(plus(xOver(a), b), num(q + b), a * q, [a * (q + 1), a * (q - 1), a * (q + 2 * b), a * q + a * 2]);
};
const fractionGroup = () => {
  const b = int(2, 9), a = nonZero(-12, 12), c = nonZero(-9, 12), x = b * c - a;
  return solve(frac(plus(X, a), num(b)), num(c), x, [b * c + a, b * (c + 1) - a, b * (c - 1) - a, b * c]);
};
const fractionCoefficient = () => {
  const [p, q] = until(() => [int(2, 7), int(2, 9)], ([m, n]) => m !== n && coprime(m, n));
  const k = nonZero(-6, 8), b = nonZero(-15, 15), x = q * k;
  return solve(plus(xOver(q, p), b), num(p * k + b), x, [p * k, x + q, x - q, x + 1]);
};
const proportion = () => {
  const f = properFraction([2, 3, 4, 5, 6, 7, 8, 9]), k = int(2, 9);
  return solve(F(f), xOver(f.d * k), f.n * k, [f.n + k, f.n * (k + 1), f.n * (k - 1), f.n * k + 1]);
};
const fractionTwoTerms = () => {
  const [a, b] = until(() => [int(2, 10), int(2, 10)], ([p, q]) => p !== q);
  const lcm = (a * b) / (a / R(a, b).n), x = lcm * nonZero(-4, 5), s = pick(['+', '−']);
  const right = s === '+' ? x / a + x / b : x / a - x / b;
  return solve(bin(s, xOver(a), xOver(b)), num(right), x, [x + lcm, x - lcm, x + a, x + b]);
};
const fractionBothSides = () => {
  const [a, b, c, d, x] = until(() => {
    const p = nonZero(-12, 12), q = int(2, 9), r = int(2, 9), s = nonZero(-20, 20);
    return [p, q, (r * (s + p)) / q - s, r, s];
  }, ([p, q, t, r, s]) => q !== r && Number.isInteger(t) && t !== 0 && Math.abs(t) <= 30 && s + p !== 0);
  return solve(frac(plus(X, a), num(b)), frac(plus(X, c), num(d)), x, [x + 1, x - 1, x + a, x + c]);
};
const fractionNested = () => {
  const [p, q, r, s, x] = until(() => {
    const m = int(2, 7), n = nonZero(-15, 15), o = int(2, 8), y = nonZero(-12, 15);
    return [m, n, o, (m * y + n) / o, y];
  }, ([, , , t]) => Number.isInteger(t) && t !== 0);
  return solve(frac(plus(coef(p, X), q), num(r)), num(s), x, [x + 1, x - 1, x + 2, x - 2]);
};

/* ---------- 7. expressões algébricas ---------- */
const XX = power(X, 2);
const likeTerms = () => {
  const a = int(2, 12), b = int(2, 12);
  if (Math.random() < 0.5) return blank(bin('+', coef(a, X), coef(b, X)), coef(BLANK, X), a + b, [a * b, a + b + 1, a + b - 1, Math.abs(a - b)]);
  const big = a + b;
  return blank(bin('−', coef(big, X), coef(b, X)), coef(BLANK, X), a, [big + b, a + 1, a - 1, big]);
};
const likeTermsLong = () => {
  const [a, b, c] = until(() => [int(2, 15), nonZero(-15, 15), nonZero(-15, 15)], ([p, q, r]) => p + q + r !== 0);
  const s = a + b + c;
  return blank(plusTerm(plusTerm(coef(a, X), b, X), c, X), coef(BLANK, X), s, [a + b - c, a - b + c, -s, s + 1, s - 1]);
};
const evaluateLinear = (signed) => () => {
  const a = int(2, signed ? 9 : 6), b = nonZero(signed ? -20 : 1, signed ? 20 : 15), x = signed ? -int(1, 9) : int(2, 10);
  const v = a * x + b;
  return value(plus(coef(a, X), b), v, [a * (x + b), -a * x + b, a + x + b, v + a, v - a], { given: R(x) });
};
const evaluateQuadratic = () => {
  const a = int(1, 4), b = nonZero(-9, 9), c = nonZero(-15, 15), x = nonZero(-6, 6);
  const v = a * x * x + b * x + c;
  return value(plus(plusTerm(coef(a, XX), b, X), c), v,
    [a * x * x - b * x + c, -a * x * x + b * x + c, 2 * a * x + b * x + c, v + 1, v - 2], { given: R(x) });
};
const distribute = () => {
  const a = int(2, 9), b = nonZero(-9, 9);
  const right = bin(b < 0 ? '−' : '+', coef(a, X), BLANK);
  const v = a * Math.abs(b);
  return blank(coef(a, plus(X, b)), right, v, [Math.abs(b), a + Math.abs(b), v + a, v - a]);
};
const distributeCoefficient = () => {
  const a = int(2, 9), b = int(2, 9), c = nonZero(-9, 9);
  return blank(coef(a, plus(coef(b, X), c)), plus(coef(BLANK, X), a * c), a * b, [a + b, b, a * b + a, a * b - b]);
};
const monomials = () => {
  const a = int(2, 9), b = int(2, 9);
  return blank(bin('·', coef(a, X), coef(b, X)), coef(BLANK, XX), a * b, [a + b, a * b + a, a * b - b, 2 * a * b]);
};
const quadratic = (s, p) => plus(plusTerm(XX, s, X), p);
const roots = () => until(() => [nonZero(-9, 9), nonZero(-9, 9)], ([a, b]) => a + b !== 0);
const expandProduct = () => {
  const [a, b] = roots();
  return blank(juxtapose(plus(X, a), plus(X, b)), plus(bin('+', XX, coef(BLANK, X)), a * b), a + b, [a * b, a - b, b - a, -(a + b), a + b + 1]);
};
const factorize = () => {
  const [a, b] = roots();
  return blank(quadratic(a + b, a * b), juxtapose(plus(X, a), bin('+', X, BLANK)), b, [-b, a, a + b, b + 1, b - 1]);
};
const perfectSquare = () => {
  const a = nonZero(-12, 12);
  return blank(power(plus(X, a), 2), plus(bin('+', XX, coef(BLANK, X)), a * a), 2 * a, [a, -2 * a, a * a, 2 * a + 1, 2 * a - 1]);
};

/* ---------- catálogo ---------- */
export const DIFFICULTIES = [
  { id: 1, name: 'Fácil' },
  { id: 2, name: 'Médio' },
  { id: 3, name: 'Difícil' },
];

export const TOPICS = [
  {
    id: 'aritmetica', name: 'Aritmética básica', basic: true,
    levels: {
      1: [sum(2, 30), difference(2, 40), product(2, 10, 2, 10), quotient(2, 10, 2, 10)],
      2: [sum(15, 99), difference(11, 99, true), product(11, 29, 3, 9), quotient(3, 12, 6, 25)],
      3: [sum(120, 980), difference(110, 980, true), product(12, 39, 11, 25), quotient(6, 19, 12, 49), precedence, signedOperation],
    },
  },
  {
    id: 'equacoes', name: 'Equações do 1º grau', basic: true,
    levels: {
      1: [linearEasy],
      2: [linearMedium, linearReversed, bothSides([2, 9], [-10, 20], 20, 60)],
      3: [bothSides([-12, 12], [-20, 20], 60, 250), bothSides([-12, 12], [-20, 20], 60, 250), threeTerms],
    },
  },
  {
    id: 'fracoes', name: 'Frações e decimais', basic: false,
    levels: {
      1: [fractionSum(sameDenominator), fractionOfInteger, decimalSum(1, 99, 1)],
      2: [fractionSum(unlikeDenominators([2, 3, 4, 5, 6, 8, 10])), fractionProduct, decimalSum(5, 999, 2), decimalProduct(() => R(int(2, 9)))],
      3: [fractionSum(unlikeDenominators([3, 4, 5, 6, 7, 8, 9, 10, 12], true)), fractionQuotient, decimalSum(105, 4999, 2, true), decimalProduct(() => decimal(2, 25, 1)), decimalQuotient],
    },
  },
  {
    id: 'potencias', name: 'Potências e raízes', basic: false,
    levels: {
      1: [powerOf(2, 12, 2, 2), powerOf(2, 5, 3, 3), powerOf(10, 10, 2, 5), rootOf(2, 12), squarePlus(9, smallInt)],
      2: [powerOf(11, 20, 2, 2), powerOf(4, 9, 3, 3), powerOf(2, 3, 4, 6), rootOf(11, 20), rootOf(2, 8, 3), squarePlus(12, smallSquare)],
      3: [powerOf(21, 35, 2, 2), negativeBase, negativeExponent, powerQuotient, powerProduct, rootOf(21, 35), rootOf(2, 5, 4), squarePlus(15, smallRoot)],
    },
  },
  {
    id: 'parenteses', name: 'Equações com parênteses', basic: false,
    levels: { 1: [parenSimple], 2: [parenOffset, parenCoefficient], 3: [parenBothSides, parenDifference] },
  },
  {
    id: 'eqfracoes', name: 'Equações com frações', basic: false,
    levels: {
      1: [fractionSimple, fractionOffset(false), fractionOffset(false)],
      2: [fractionOffset(true), fractionGroup, fractionCoefficient, proportion],
      3: [fractionTwoTerms, fractionBothSides, fractionNested],
    },
  },
  {
    id: 'algebra', name: 'Expressões algébricas', basic: false,
    levels: {
      1: [likeTerms, evaluateLinear(false), distribute],
      2: [likeTermsLong, evaluateLinear(true), distributeCoefficient, monomials],
      3: [expandProduct, factorize, perfectSquare, evaluateQuadratic],
    },
  },
];

export const topicById = (id) => TOPICS.find((t) => t.id === id);

/** Gera um rascunho, ainda não verificado, para o tópico e a dificuldade. */
export const draft = (topicId, difficulty) => pick(topicById(topicId).levels[difficulty])();
