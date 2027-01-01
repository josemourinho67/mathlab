// Árvores de expressão. A mesma árvore é usada para calcular e para exibir,
// portanto o que o usuário lê é exatamente o que foi verificado.
import * as Q from './rational.js';

export const num = (v, style = 'int') => ({ t: 'num', v: Q.toR(v), style });
export const X = { t: 'x' };
export const BLANK = { t: 'blank' };
export const bin = (op, a, b) => ({ t: 'bin', op, a, b });
export const frac = (a, b) => ({ t: 'frac', a, b });
export const power = (a, k) => ({ t: 'pow', a, k });
export const radical = (a, k = 2) => ({ t: 'root', a, k });
/** Coeficiente k (inteiro ou BLANK) multiplicando e: 3x, −x, 2(x + 1). */
export const coef = (k, e) => ({ t: 'coef', k, e });

/** Produto escrito sem sinal: (x + 2)(x − 3). */
export const juxtapose = (a, b) => bin('', a, b);

/** node + k, escrevendo "− 5" em vez de "+ −5". */
export const plus = (node, k) => bin(k < 0 ? '−' : '+', node, num(Math.abs(k)));
/** node + k·e, com o sinal incorporado ao operador. */
export const plusTerm = (node, k, e) => bin(k < 0 ? '−' : '+', node, coef(Math.abs(k), e));

/** Calcula a árvore de forma exata. env: { x, blank } */
export function evaluate(node, env = {}) {
  switch (node.t) {
    case 'num': return node.v;
    case 'x': return env.x;
    case 'blank': return env.blank;
    case 'frac': return Q.div(evaluate(node.a, env), evaluate(node.b, env));
    case 'pow': return Q.pow(evaluate(node.a, env), node.k);
    case 'root': return Q.root(evaluate(node.a, env), node.k);
    case 'coef': {
      const k = typeof node.k === 'number' ? Q.R(node.k) : evaluate(node.k, env);
      return Q.mul(k, evaluate(node.e, env));
    }
    case 'bin': {
      const a = evaluate(node.a, env);
      const b = evaluate(node.b, env);
      return { '+': Q.add, '−': Q.sub, '×': Q.mul, '·': Q.mul, '': Q.mul, '÷': Q.div }[node.op](a, b);
    }
    default: throw new Error(`Nó desconhecido: ${node.t}`);
  }
}

const isNegative = (n) => (n.t === 'num' && n.v.n < 0) || (n.t === 'coef' && typeof n.k === 'number' && n.k < 0);
const isSum = (n) => n.t === 'bin' && (n.op === '+' || n.op === '−');

function needsParens(node, parent, side) {
  if (parent.t === 'coef') return node.t === 'bin';
  if (parent.t === 'pow') {
    return !(node.t === 'x' || (node.t === 'num' && !isNegative(node) && Q.isInt(node.v)));
  }
  if (parent.t !== 'bin') return false;
  if (side === 'right' && isNegative(node)) return true;
  if (isSum(parent)) return side === 'right' && isSum(node);
  return node.t === 'bin' && (side === 'right' || isSum(node));
}

/**
 * Converte a árvore em peças de exibição:
 * { text } | { op } | { x } | { blank } | { frac: [peças, peças] } | { sup } | { root: peças, k }
 */
export function layout(node) {
  const child = (n, side) =>
    needsParens(n, node, side) ? [{ text: '(' }, ...layout(n), { text: ')' }] : layout(n);
  switch (node.t) {
    case 'num': {
      const { v } = node;
      if (node.style !== 'frac' || Q.isInt(v)) return [{ text: Q.format(v, node.style) }];
      const f = { frac: [[{ text: String(Math.abs(v.n)) }], [{ text: String(v.d) }]] };
      return v.n < 0 ? [{ text: '−' }, f] : [f];
    }
    case 'x': return [{ x: true }];
    case 'blank': return [{ blank: true }];
    case 'frac': return [{ frac: [layout(node.a), layout(node.b)] }];
    case 'pow': return [...child(node.a), { sup: String(node.k).replace('-', '−') }];
    case 'root': return [{ root: layout(node.a), k: node.k }];
    case 'coef': {
      const inner = child(node.e);
      if (typeof node.k !== 'number') return [...layout(node.k), ...inner];
      if (node.k === 1) return inner;
      return [{ text: node.k === -1 ? '−' : String(node.k).replace('-', '−') }, ...inner];
    }
    case 'bin': return [...child(node.a, 'left'), ...(node.op ? [{ op: node.op }] : []), ...child(node.b, 'right')];
    default: throw new Error(`Nó desconhecido: ${node.t}`);
  }
}

/** Versão em texto puro: serve de chave contra repetição e de rótulo acessível. */
export function piecesToText(pieces) {
  const group = (p) => {
    const s = piecesToText(p);
    return p.length > 1 ? `(${s})` : s;
  };
  return pieces.map((p) => {
    if (p.op) return ` ${p.op} `;
    if (p.x) return 'x';
    if (p.blank) return '?';
    if (p.frac) return `${group(p.frac[0])}/${group(p.frac[1])}`;
    if (p.sup) return `^${p.sup}`;
    if (p.root) return `${p.k === 2 ? '' : p.k}√(${piecesToText(p.root)})`;
    return p.text;
  }).join('');
}

/** Peças do enunciado completo (um ou dois lados). */
export const promptPieces = (q) =>
  q.right ? [...layout(q.left), { op: '=' }, ...layout(q.right)] : layout(q.left);
