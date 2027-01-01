// Transforma rascunhos em questões: verifica a resposta, evita repetições
// recentes e monta as alternativas.
import * as Q from './rational.js';
import { evaluate, layout, piecesToText, promptPieces } from './expression.js';
import { draft } from './generators.js';

const RECENT_WINDOW = 60;
const MAX_TRIES = 60;
const SAMPLES = [-3, -2, -1, 0, 1, 2, 3].map((v) => Q.R(v));

/** Diferença entre os lados da equação em um ponto. */
const gap = (q, env) => Q.sub(evaluate(q.left, env), evaluate(q.right, env));

/** Confere a resposta recalculando a própria expressão exibida e exige solução única. */
export function verify(q) {
  const { answer } = q;
  if (q.kind === 'value') return Q.eq(evaluate(q.left, { x: q.given }), answer);

  if (q.kind === 'solve') {
    // esquerda − direita precisa ser uma função afim não constante: zero único.
    const [g0, g1, g2] = [0, 1, 2].map((v) => gap(q, { x: Q.R(v) }));
    const slope = Q.sub(g1, g0);
    return slope.n !== 0 && Q.eq(Q.sub(g2, g1), slope) && gap(q, { x: answer }).n === 0;
  }

  // 'blank': a identidade vale para todo x (grau ≤ 2, 7 pontos) e só com esta resposta.
  const holds = (blank) => SAMPLES.every((x) => gap(q, { x, blank }).n === 0);
  return holds(answer) && !holds(Q.add(answer, Q.R(1))) && !holds(Q.neg(Q.add(answer, Q.R(1))));
}

function build(topicId, difficulty) {
  const raw = draft(topicId, difficulty);
  if (!verify(raw)) return null;
  const given = raw.given ? `; x = ${Q.format(raw.given)}` : '';
  return {
    style: 'int',
    ...raw,
    topic: topicId,
    difficulty,
    text: piecesToText(promptPieces(raw)) + given,
  };
}

/** Fonte de questões com memória das últimas exibidas. */
export function createQuestionSource() {
  const seen = new Map(); // texto -> ordem de exibição
  let order = 0;

  return function next({ topics, difficulty }) {
    let oldest = null;
    for (let i = 0; i < MAX_TRIES; i++) {
      const topic = topics[Math.floor(Math.random() * topics.length)];
      const q = build(topic, difficulty);
      if (!q) continue;
      const last = seen.get(q.text) ?? -Infinity;
      if (!oldest || last < oldest.last) oldest = { q, last };
      if (order - last > RECENT_WINDOW) break;
    }
    if (!oldest) throw new Error('Não foi possível gerar uma questão válida');
    const { q } = oldest;
    seen.delete(q.text);
    seen.set(q.text, ++order);
    if (seen.size > 400) seen.delete(seen.keys().next().value);
    return q;
  };
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Quatro valores distintos, sendo exatamente um deles a resposta correta. */
export function buildChoices(q) {
  const { answer } = q;
  const wrong = [];
  const allowNegative = answer.n < 0 || q.kind !== 'value' || /−\d|\(−/.test(q.text) || q.difficulty > 1;
  const accept = (candidate) => {
    const v = Q.toR(candidate);
    if (wrong.length >= 3 || Q.eq(v, answer) || wrong.some((w) => Q.eq(w, v))) return;
    if (q.style === 'int' && !Q.isInt(v)) return;
    if (q.style === 'dec' && Q.decimalPlaces(v) === null) return;
    if (v.n < 0 && !allowNegative) return;
    wrong.push(v);
  };
  shuffle([...q.traps]).forEach(accept);

  const step = q.style === 'int' || Q.isInt(answer) ? Q.R(1) : Q.R(1, answer.d);
  for (let k = 1; wrong.length < 3; k++) {
    accept(Q.add(answer, Q.mul(step, Q.R(k))));
    accept(Q.sub(answer, Q.mul(step, Q.R(k))));
  }
  return shuffle([answer, ...wrong]);
}

/** Resposta por extenso, para o retorno ao usuário: "x = 17", "6 × 7 = 42". */
export function solutionText(q) {
  const value = Q.format(q.answer, q.style);
  if (q.kind === 'solve') return `x = ${value}`;
  if (q.kind === 'blank') return `termo = ${value}`;
  return `${piecesToText(layout(q.left))} = ${value}`;
}
