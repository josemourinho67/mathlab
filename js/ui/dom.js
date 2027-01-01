// Utilidades de interface: seleção, formatação pt-BR e composição matemática.
import * as Q from '../core/rational.js';

export const $ = (id) => document.getElementById(id);

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/* ---------- formatação ---------- */
const integer = new Intl.NumberFormat('pt-BR');
const oneDecimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const fixedDecimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatCount = (n) => integer.format(n);
// 100% só aparece quando não houve nenhum erro, mesmo que o arredondamento chegasse lá.
export function formatPercent(ratio) {
  if (ratio === null) return '–';
  const rounded = Math.round(ratio * 1000) / 10;
  return `${oneDecimal.format(ratio < 1 ? Math.min(rounded, 99.9) : rounded)}%`;
}
export const formatSeconds = (ms) => (ms === null ? '–' : `${fixedDecimal.format(ms / 1000)} s`);
export function formatClock(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/* ---------- matemática ---------- */
const SVG = 'http://www.w3.org/2000/svg';

function radicalSign() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 10 20');
  svg.setAttribute('preserveAspectRatio', 'none');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', 'M0 12 L2.4 10.6 L5.6 19.4 L10 0.4');
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(path);
  return svg;
}

function pieceNode(p) {
  if (p.op) return el('span', { className: 'op', textContent: p.op });
  if (p.x) return el('i', { textContent: 'x' });
  if (p.blank) return el('span', { className: 'blank' });
  if (p.sup) return el('sup', { textContent: p.sup });
  if (p.frac) {
    return el('span', { className: 'frac' }, ...p.frac.map((part) => el('span', {}, ...part.map(pieceNode))));
  }
  if (p.root) {
    const node = el('span', { className: p.k === 2 ? 'root' : 'root indexed' }, radicalSign(), el('span', {}, ...p.root.map(pieceNode)));
    if (p.k !== 2) node.append(el('span', { className: 'index', textContent: String(p.k) }));
    return node;
  }
  return el('span', { textContent: p.text });
}

/** Elemento com a expressão composta; o rótulo serve aos leitores de tela. */
export function mathNode(pieces, label) {
  const node = el('span', { className: 'math' }, ...pieces.map(pieceNode));
  node.setAttribute('role', 'math');
  node.setAttribute('aria-label', label.replace(/\?/g, 'espaço em branco'));
  return node;
}

/** Texto corrido com os expoentes ("^2") sobrescritos. */
export const inlineMath = (text) =>
  text.split(/\^(−?\d+)/).map((part, i) => (i % 2 ? el('sup', { textContent: part }) : part));

/** Valor numérico como peças (frações empilhadas quando o estilo pedir). */
export function valuePieces(value, style) {
  if (style !== 'frac' || Q.isInt(value)) return [{ text: Q.format(value, style) }];
  const fraction = { frac: [[{ text: String(Math.abs(value.n)) }], [{ text: String(value.d) }]] };
  return value.n < 0 ? [{ text: '−' }, fraction] : [fraction];
}

/** Reduz a fonte até a expressão caber na largura e na altura disponíveis. */
export function fitMath(holder, width, height) {
  holder.style.fontSize = '';
  const math = holder.firstElementChild;
  if (!math || !width) return;
  const scale = Math.min(1, width / math.offsetWidth, height / math.offsetHeight);
  if (scale < 1) holder.style.fontSize = `${Math.max(18, Math.floor(parseFloat(getComputedStyle(holder).fontSize) * scale * 10) / 10)}px`;
}
