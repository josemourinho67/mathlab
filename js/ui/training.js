// Tela da sessão: exibe a questão, recebe respostas e mostra o retorno.
import { $, el, mathNode, valuePieces, fitMath, inlineMath, formatClock, formatCount, formatPercent, formatSeconds } from './dom.js';
import { Session } from '../core/session.js';
import { createQuestionSource, buildChoices, solutionText } from '../core/questions.js';
import { promptPieces } from '../core/expression.js';
import { parseAnswer, needsFraction } from '../core/answers.js';
import { format } from '../core/rational.js';
import { recordAnswer, recordSession, accuracy, averageMs } from '../core/stats.js';
import { updateSettings } from '../core/settings.js';

// Ignora o segundo toque de um toque duplo, que cairia na questão seguinte.
const GHOST_TAP_MS = 120;
const URGENT_SECONDS = 10;

const nextQuestion = createQuestionSource();
let session = null;
let method = 'typed';
let choicesShownAt = 0;
let handlers = {};

export const isTraining = () => session !== null;

const INSTRUCTIONS = { value: 'Calcule', solve: 'Resolva para x', blank: 'Complete o termo que falta' };

/* ---------- exibição ---------- */
function feedback(text = '', tone = '') {
  $('feedback').replaceChildren(...inlineMath(text));
  $('feedback').className = `feedback ${tone}`;
}

function renderLive() {
  const { tally, config } = session;
  $('live-correct').textContent = formatCount(tally.correct);
  $('live-accuracy').textContent = formatPercent(accuracy(tally));
  $('live-average').textContent = formatSeconds(averageMs(tally));
  if (config.mode === 'precision') {
    $('train-main').textContent = `${Math.min(tally.answered + (session.phase === 'asking' ? 1 : 0), config.count)}/${config.count}`;
  } else if (config.mode === 'infinite') {
    $('train-main').textContent = formatCount(tally.answered);
  }
}

function renderClock(ms) {
  const seconds = Math.ceil(ms / 1000);
  const text = formatClock(seconds);
  if ($('train-main').textContent !== text) $('train-main').textContent = text;
  $('train-main').classList.toggle('urgent', seconds <= URGENT_SECONDS);
}

function fitProblem() {
  const box = $('problem');
  const used = $('instruction').offsetHeight + ($('given').hidden ? 0 : $('given').offsetHeight + 8) + 24;
  fitMath($('expression'), box.clientWidth, Math.max(40, box.clientHeight - used));
}

function renderAnswerArea() {
  const q = session.question;
  const typed = method === 'typed';
  $('typed-form').hidden = !typed;
  $('choices').hidden = typed;
  $('key-sign').hidden = !typed;
  $('key-fraction').hidden = !typed || q.style !== 'frac';
  $('switch-method').textContent = typed ? 'Alternativas' : 'Digitar';

  if (typed) {
    const prefix = q.kind === 'solve' ? [{ x: true }, { op: '=' }] : q.kind === 'blank' ? [{ blank: true }, { op: '=' }] : [{ text: '= ' }];
    $('answer-prefix').replaceChildren(mathNode(prefix, 'Sua resposta'));
    $('answer-input').focus({ preventScroll: true });
    return;
  }
  q.choices ??= buildChoices(q);
  $('choices').replaceChildren(...q.choices.map((value) => {
    const pieces = valuePieces(value, q.style);
    const button = el('button', { type: 'button', className: 'choice' }, mathNode(pieces, format(value, q.style)));
    button.addEventListener('click', () => choose(button, value));
    return button;
  }));
  choicesShownAt = performance.now();
}

function renderActions() {
  const solved = session.phase === 'solved';
  $('skip').hidden = solved;
  $('continue').hidden = !solved;
  $('switch-method').disabled = solved;
}

function goOn() {
  feedback();
  session?.next();
}

function showQuestion(q) {
  $('instruction').textContent = INSTRUCTIONS[q.kind];
  $('expression').replaceChildren(mathNode(promptPieces(q), q.text));
  $('given').hidden = !q.given;
  if (q.given) $('given').replaceChildren(mathNode([{ x: true }, { op: '=' }, { text: format(q.given) }], `x = ${format(q.given)}`));
  $('answer-input').value = '';
  $('typed-form').className = 'answer-line';
  renderAnswerArea();
  renderActions();
  renderLive();
  fitProblem();
}

/* ---------- respostas ---------- */
function handleResult(result, question, shown) {
  if (!session) return; // a sessão terminou com esta resposta
  if (result === 'correct') {
    feedback(`Correto: ${solutionText(question)}`, 'good');
    if (session.phase === 'solved') {
      $('typed-form').className = 'answer-line right';
      renderActions();
      renderLive();
      if (method === 'choice') $('continue').focus({ preventScroll: true });
    }
  } else if (result === 'wrong') {
    feedback(`${shown} está incorreto. Tente de novo ou pule.`, 'bad');
    renderLive();
  }
}

function submitTyped() {
  if (session.phase === 'solved') { goOn(); return; }
  const input = $('answer-input');
  const text = input.value.trim();
  if (!text) return;
  const q = session.question;
  const value = parseAnswer(text);
  if (!value) {
    feedback(q.style === 'frac' ? 'Digite um número ou uma fração, como 3/4.' : 'Digite um número válido.', 'bad');
    return;
  }
  if (needsFraction(q, text)) {
    feedback('Este resultado não cabe em um decimal exato. Responda em fração, como 3/4.', 'bad');
    return;
  }
  const result = session.submit(value);
  if (result === 'wrong' && session) {
    input.value = '';
    $('typed-form').className = 'answer-line wrong';
  }
  handleResult(result, q, text.replace('-', '−'));
}

function choose(button, value) {
  if (performance.now() - choicesShownAt < GHOST_TAP_MS) return;
  const q = session.question;
  const result = session.submit(value);
  if (!session) return;
  if (result === 'wrong') {
    button.classList.add('wrong');
    button.disabled = true;
  } else if (result === 'correct' && session.phase === 'solved') {
    button.classList.add('right');
    for (const b of $('choices').children) b.disabled = true;
  }
  handleResult(result, q, format(value, q.style));
}

/* ---------- ciclo da sessão ---------- */
export function startTraining(config) {
  method = config.method;
  const current = new Session(config, {
    nextQuestion,
    onAnswer: recordAnswer,
    onQuestion: showQuestion,
    onTick: renderClock,
    onFinish(summary) {
      session = null;
      $('answer-input').blur();
      const outcome = summary.answered || summary.completed ? recordSession(summary) : null;
      handlers.onFinish(summary, outcome);
    },
  });
  session = current;
  feedback();
  $('train-main').classList.remove('urgent');
  // Em sprint a alternância fica fora da sessão, pois a forma de resposta faz parte do recorde.
  $('switch-method').style.visibility = config.mode === 'sprint' ? 'hidden' : '';
  current.start();
  if (config.mode === 'sprint') renderClock(current.remainingMs);
}

export const endTraining = () => session?.finish(false);

export function initTraining(callbacks) {
  handlers = callbacks;
  const input = $('answer-input');

  $('typed-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (session) submitTyped();
  });
  $('end-session').addEventListener('click', endTraining);
  $('continue').addEventListener('click', goOn);
  $('skip').addEventListener('click', () => {
    if (!session) return;
    const q = session.question;
    if (session.skip() && session) feedback(`Resposta anterior: ${solutionText(q)}`);
  });
  $('switch-method').addEventListener('click', () => {
    if (!session) return;
    method = method === 'typed' ? 'choice' : 'typed';
    updateSettings({ method });
    feedback();
    input.value = '';
    $('typed-form').className = 'answer-line';
    renderAnswerArea();
    fitProblem();
  });

  $('key-sign').addEventListener('click', () => {
    input.value = /^[-−–]/.test(input.value) ? input.value.slice(1) : `-${input.value}`;
    input.focus({ preventScroll: true });
  });
  $('key-fraction').addEventListener('click', () => {
    if (!input.value.includes('/')) input.setRangeText('/', input.selectionStart, input.selectionEnd, 'end');
    input.focus({ preventScroll: true });
  });
  // Mantém o foco no campo para o teclado do celular não fechar a cada toque.
  for (const button of document.querySelectorAll('#typed-form button, .answer-actions button')) {
    button.addEventListener('pointerdown', (event) => event.preventDefault());
    button.addEventListener('mousedown', (event) => event.preventDefault());
  }

  document.addEventListener('visibilitychange', () => {
    if (!session) return;
    if (document.hidden) session.pause();
    else session.resume();
  });
  new ResizeObserver(() => { if (session?.question) fitProblem(); }).observe($('problem'));
}
