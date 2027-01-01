// Telas de números: resultado da sessão e desempenho acumulado.
import { $, el, mathNode, formatClock, formatCount, formatPercent, formatSeconds } from './dom.js';
import { promptPieces } from '../core/expression.js';
import { format } from '../core/rational.js';
import { TOPICS, DIFFICULTIES, topicById } from '../core/generators.js';
import { MODES, METHODS } from '../core/settings.js';
import { getStats, totals, accuracy, averageMs } from '../core/stats.js';
import { storageFailed } from '../core/storage.js';

const figures = (tally) => [
  ['Questões', formatCount(tally.answered)],
  ['Certas', formatCount(tally.correct)],
  ['Acerto', formatPercent(accuracy(tally))],
  ['Tempo médio', formatSeconds(averageMs(tally))],
].map(([name, value]) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: value })));

export function renderResults(summary, outcome) {
  const { mode, config, completed, correct } = summary;
  $('result-mode').textContent = mode === 'sprint' ? `Sprint de ${formatClock(config.seconds)}` : MODES[mode];
  const [figure, caption] = mode === 'precision'
    ? [formatPercent(accuracy(summary)), 'de acerto']
    : [formatCount(correct), correct === 1 ? 'certa' : 'certas'];
  $('result-title').replaceChildren(el('b', { textContent: figure }), ` ${caption}`);

  const note = $('result-note');
  note.className = outcome?.record ? 'result-note record' : 'result-note';
  if (!completed && mode !== 'infinite') note.textContent = mode === 'sprint' ? 'Encerrado antes do fim. Não conta para recorde.' : `Encerrado com ${formatCount(summary.answered)} de ${formatCount(config.count)} questões.`;
  else if (outcome?.record) note.textContent = outcome.previous ? `Novo recorde. O anterior era ${formatCount(outcome.previous.correct)}.` : 'Primeiro recorde nesta configuração.';
  else if (outcome?.previous) note.textContent = `Recorde nesta configuração: ${formatCount(outcome.previous.correct)}.`;
  else note.textContent = '';

  $('result-figures').replaceChildren(...figures(summary));
  $('mistakes-block').hidden = !summary.mistakes.length;
  $('mistakes').replaceChildren(...summary.mistakes.map(({ question, given }) =>
    el('li', {},
      el('span', {}, mathNode(promptPieces(question), question.text),
        ...(question.given ? [el('small', { textContent: `  para x = ${format(question.given)}` })] : [])),
      el('small', { className: 'solution' },
        el('span', { textContent: given ? `Você: ${format(given, question.style)}` : 'Pulada' }),
        el('span', {}, 'Certo: ', el('b', { textContent: format(question.answer, question.style) }))))));
}

export function renderStats() {
  const stats = getStats();
  const all = totals(stats);
  $('storage-warning').hidden = !storageFailed();
  $('stats-empty').hidden = all.answered > 0;
  $('stats-content').hidden = all.answered === 0;
  $('stats-totals').replaceChildren(...figures(all));

  $('stats-topics').replaceChildren(...TOPICS.map(({ id, name }) => {
    const t = stats.topics[id];
    return el('tr', { className: t.answered ? '' : 'untouched' },
      el('th', { scope: 'row', textContent: name }),
      el('td', { textContent: formatCount(t.answered) }),
      el('td', { textContent: formatPercent(accuracy(t)) }),
      el('td', { textContent: formatSeconds(averageMs(t)) }));
  }));

  const records = Object.values(stats.records).sort((a, b) => a.config.seconds - b.config.seconds || b.correct - a.correct);
  $('records-empty').hidden = records.length > 0;
  $('records').replaceChildren(...records.map((r) => {
    const { seconds, difficulty, method, topics } = r.config;
    return el('li', {},
      el('span', { textContent: `${formatClock(seconds)}, ${DIFFICULTIES.find((d) => d.id === difficulty).name.toLowerCase()}, ${METHODS[method].toLowerCase()}` }),
      el('small', { textContent: `${topics.map((id) => topicById(id).name).join(', ')}. Acerto ${formatPercent(accuracy(r))}` }),
      el('b', { textContent: formatCount(r.correct) }));
  }));

  $('last-session-block').hidden = !stats.last;
  if (stats.last) {
    $('last-session-title').textContent = `Última sessão: ${MODES[stats.last.mode].toLowerCase()}`;
    $('last-session').replaceChildren(...figures(stats.last));
  }
}
