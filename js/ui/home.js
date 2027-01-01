// Tela "Treinar": escolha de modo, tópicos, dificuldade e forma de resposta.
import { $, el, mathNode, fitMath, formatClock, formatCount } from './dom.js';
import { TOPICS, DIFFICULTIES } from '../core/generators.js';
import { promptPieces } from '../core/expression.js';
import { createQuestionSource } from '../core/questions.js';
import { getSettings, updateSettings, sprintSeconds, precisionCount, LIMITS } from '../core/settings.js';
import { getRecord } from '../core/stats.js';

const sampleSource = createQuestionSource();
let sampleFor = '';

/** Configuração pronta para a sessão, ou null se algo estiver inválido. */
export function sessionConfig() {
  const s = getSettings();
  const config = { mode: s.mode, topics: s.topics, difficulty: s.difficulty, method: s.method, autoAdvance: s.autoAdvance };
  if (!s.topics.length) return null;
  if (s.mode === 'sprint') {
    config.seconds = sprintSeconds(s);
    if (config.seconds === null) return null;
  }
  if (s.mode === 'precision') {
    config.count = precisionCount(s);
    if (config.count === null) return null;
  }
  return config;
}

function renderSample(s) {
  const key = `${s.topics}|${s.difficulty}`;
  const holder = $('sample');
  if (key !== sampleFor) {
    sampleFor = key;
    holder.replaceChildren();
    if (s.topics.length) {
      const q = sampleSource(s);
      holder.append(mathNode(promptPieces(q), q.text));
    }
  }
  fitMath(holder, holder.clientWidth, holder.clientHeight);
}

export function renderHome() {
  const s = getSettings();
  const form = $('setup');
  for (const name of ['mode', 'difficulty', 'method', 'sprintUnit']) form.elements[name].value = String(s[name]);
  for (const box of form.querySelectorAll('[name=topic]')) box.checked = s.topics.includes(box.value);
  for (const [id, text] of [['sprint-value', s.sprintValue], ['precision-count', s.precisionCount]]) {
    if ($(id).value !== text) $(id).value = text;
  }

  $('infinite-hint').hidden = s.mode !== 'infinite';
  $('sprint-options').hidden = $('sprint-hint').hidden = s.mode !== 'sprint';
  $('precision-options').hidden = $('precision-hint').hidden = s.mode !== 'precision';
  $('topics-hint').hidden = s.topics.length > 0;

  const config = sessionConfig();
  const seconds = sprintSeconds(s);
  const record = config?.seconds ? getRecord(config) : null;
  $('sprint-hint').classList.toggle('error', seconds === null);
  $('sprint-value').setAttribute('aria-invalid', String(seconds === null));
  $('sprint-hint').textContent = seconds === null
    ? `Use um valor entre ${LIMITS.sprintSeconds.min} segundos e ${LIMITS.sprintSeconds.max / 60} minutos.`
    : record ? `${formatClock(seconds)} no relógio. Recorde: ${formatCount(record.correct)} ${record.correct === 1 ? 'certa' : 'certas'}.`
      : `${formatClock(seconds)} no relógio. Ainda sem recorde nesta configuração.`;

  const count = precisionCount(s);
  $('precision-hint').classList.toggle('error', count === null);
  $('precision-count').setAttribute('aria-invalid', String(count === null));
  $('precision-hint').textContent = count === null
    ? `Use um número inteiro entre ${LIMITS.precisionCount.min} e ${LIMITS.precisionCount.max}.`
    : 'A sessão termina ao completar esse número.';

  $('start').disabled = !config;
  renderSample(s);
}

export function initHome({ onStart }) {
  for (const t of TOPICS) {
    $(t.basic ? 'topics-basic' : 'topics-optional').append(
      el('label', {}, el('input', { type: 'checkbox', name: 'topic', value: t.id }), el('span', { textContent: t.name })));
  }
  for (const d of DIFFICULTIES) {
    $('difficulties').append(
      el('label', {}, el('input', { type: 'radio', name: 'difficulty', value: String(d.id) }), el('span', { textContent: d.name })));
  }

  const form = $('setup');
  form.addEventListener('input', () => {
    const data = new FormData(form);
    updateSettings({
      mode: data.get('mode'),
      topics: data.getAll('topic'),
      difficulty: Number(data.get('difficulty')),
      method: data.get('method'),
      sprintUnit: data.get('sprintUnit'),
      sprintValue: data.get('sprintValue'),
      precisionCount: data.get('precisionCount'),
    });
    renderHome();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const config = sessionConfig();
    if (config) onStart(config);
  });
}
