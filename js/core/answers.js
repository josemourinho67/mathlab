// Leitura e validação de respostas digitadas.
import { R, eq, decimalPlaces } from './rational.js';

const MAX_DIGITS = 12;

/**
 * Interpreta inteiro, decimal (vírgula ou ponto) ou fração a/b.
 * Devolve um racional exato, ou null se o texto não for um número.
 */
export function parseAnswer(text) {
  const s = String(text).replace(/\s+/g, '').replace(/[−–—]/g, '-').replace(/^x=/i, '');
  if (s.replace(/\D/g, '').length > MAX_DIGITS) return null;

  const fraction = /^([+-]?\d+)\/([+-]?\d+)$/.exec(s);
  if (fraction) {
    const d = Number(fraction[2]);
    return d === 0 ? null : R(Number(fraction[1]), d);
  }
  const decimal = /^([+-]?)(\d*)(?:[.,](\d*))?$/.exec(s);
  if (!decimal || !(decimal[2] || decimal[3])) return null;
  const places = decimal[3] ?? '';
  const n = Number(decimal[2] + places);
  return R(decimal[1] === '-' ? -n : n, 10 ** places.length);
}

export const isCorrect = (question, value) => eq(question.answer, value);

/** A resposta é dízima e foi digitado um decimal: só uma fração pode representá-la. */
export const needsFraction = (question, text) =>
  decimalPlaces(question.answer) === null && /[.,]/.test(text);
