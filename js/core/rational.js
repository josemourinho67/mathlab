// Aritmética racional exata. Todo valor matemático do app passa por aqui,
// então 0,1 + 0,2 é exatamente 0,3 e nenhum arredondamento de ponto flutuante aparece.

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Cria um racional n/d irredutível, com denominador positivo. */
export function R(n, d = 1) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new RangeError('Valor fora do intervalo seguro');
  if (d === 0) throw new RangeError('Divisão por zero');
  const g = gcd(n, d) || 1;
  const s = d < 0 ? -1 : 1;
  return Object.freeze({ n: (s * n) / g || 0, d: (s * d) / g });
}

export const toR = (v) => (typeof v === 'number' ? R(v) : v);
export const add = (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a, b) => R(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a, b) => R(a.n * b.n, a.d * b.d);
export const div = (a, b) => R(a.n * b.d, a.d * b.n);
export const neg = (a) => R(-a.n, a.d);
export const eq = (a, b) => a.n === b.n && a.d === b.d;
export const isInt = (a) => a.d === 1;
export const sign = (a) => Math.sign(a.n);
export const toNumber = (a) => a.n / a.d;

export function pow(a, k) {
  const base = k < 0 ? div(R(1), a) : a;
  let out = R(1);
  for (let i = 0; i < Math.abs(k); i++) out = mul(out, base);
  return out;
}

/** Raiz n-ésima exata; lança erro se o resultado não for racional. */
export function root(a, k) {
  const int = (v) => {
    const r = Math.round(Math.pow(v, 1 / k));
    if (Math.pow(r, k) !== v) throw new RangeError('Raiz não exata');
    return r;
  };
  if (a.n < 0) throw new RangeError('Raiz de número negativo');
  return R(int(a.n), int(a.d));
}

/** Casas decimais necessárias para escrever o valor exatamente, ou null se for dízima. */
export function decimalPlaces(a) {
  let d = a.d;
  let twos = 0;
  let fives = 0;
  while (d % 2 === 0) { d /= 2; twos++; }
  while (d % 5 === 0) { d /= 5; fives++; }
  return d === 1 ? Math.max(twos, fives) : null;
}

/** Escreve o valor em pt-BR: inteiro, decimal com vírgula ou fração a/b. */
export function format(a, style = 'int') {
  const minus = a.n < 0 ? '−' : '';
  const n = Math.abs(a.n);
  if (a.d === 1) return minus + n;
  const places = decimalPlaces(a);
  if (style === 'frac' || places === null) return `${minus}${n}/${a.d}`;
  const digits = String(n * (10 ** places / a.d)).padStart(places + 1, '0');
  return `${minus}${digits.slice(0, -places)},${digits.slice(-places)}`;
}
