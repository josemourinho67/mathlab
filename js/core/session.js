// Máquina de estados de uma sessão de treino. Não conhece a interface.
//
// Fases: asking (sem resposta) → retry (errou, pode tentar de novo)
//        asking/retry → solved (acertou, avanço automático desligado)
//        qualquer → finished
//
// Cada questão conta uma vez só, pela primeira tentativa. Pular sem responder
// conta como erro; acertar depois de errar não altera a estatística.
import { isCorrect } from './answers.js';

const MAX_MISTAKES = 30;
const TICK_MS = 100;

export class Session {
  /**
   * config: { mode, topics, difficulty, method, autoAdvance, seconds?, count? }
   * hooks: { nextQuestion, onAnswer, onQuestion, onTick, onFinish }
   */
  constructor(config, hooks) {
    this.config = config;
    this.hooks = hooks;
    this.phase = 'idle';
    this.tally = { answered: 0, correct: 0, timeMs: 0 };
    this.mistakes = [];
    this.question = null;
    this.timer = null;
    this.activeMs = 0;
    this.activeSince = null;
  }

  start() {
    if (this.phase !== 'idle') return;
    if (this.config.mode === 'sprint') {
      // Relógio de parede: continua contando com a tela bloqueada.
      this.deadline = Date.now() + this.config.seconds * 1000;
      this.timer = setInterval(() => this.#tick(), TICK_MS);
    }
    this.#advance();
  }

  get remainingMs() {
    return Math.max(0, this.deadline - Date.now());
  }

  /** Envia um valor já validado. Devolve 'correct', 'wrong' ou null se for ignorado. */
  submit(value) {
    if (this.#expired() || (this.phase !== 'asking' && this.phase !== 'retry')) return null;
    const correct = isCorrect(this.question, value);
    if (this.phase === 'asking') this.#count(correct, value);

    if (correct) {
      this.phase = 'solved';
      if (this.config.autoAdvance) this.#advance();
      return 'correct';
    }
    if (this.#reachedCount()) this.finish(true);
    else this.phase = 'retry';
    return 'wrong';
  }

  skip() {
    if (this.#expired() || (this.phase !== 'asking' && this.phase !== 'retry')) return false;
    if (this.phase === 'asking') this.#count(false, null);
    this.#advance();
    return true;
  }

  /** Continuação manual, quando o avanço automático está desligado. */
  next() {
    if (this.#expired() || this.phase !== 'solved') return;
    this.#advance();
  }

  /** Suspende a medição de tempo da questão enquanto o app está em segundo plano. */
  pause() {
    if (this.activeSince === null) return;
    this.activeMs += performance.now() - this.activeSince;
    this.activeSince = null;
  }

  resume() {
    if (this.phase === 'finished' || this.#expired()) return;
    if (this.activeSince === null) this.activeSince = performance.now();
  }

  finish(completed = false) {
    if (this.phase === 'finished' || this.phase === 'idle') return;
    this.phase = 'finished';
    clearInterval(this.timer);
    this.timer = null;
    this.hooks.onFinish({
      ...this.tally,
      mode: this.config.mode,
      config: this.config,
      completed,
      mistakes: this.mistakes,
    });
  }

  #count(correct, given) {
    this.pause();
    const ms = Math.round(this.activeMs);
    this.activeSince = performance.now();
    this.tally.answered += 1;
    this.tally.correct += correct ? 1 : 0;
    this.tally.timeMs += ms;
    if (!correct) {
      this.mistakes.push({ question: this.question, given });
      if (this.mistakes.length > MAX_MISTAKES) this.mistakes.shift();
    }
    this.hooks.onAnswer({ topic: this.question.topic, correct, ms });
  }

  #reachedCount() {
    return this.config.mode === 'precision' && this.tally.answered >= this.config.count;
  }

  #advance() {
    if (this.#reachedCount()) {
      this.finish(true);
      return;
    }
    this.question = this.hooks.nextQuestion(this.config);
    this.phase = 'asking';
    this.activeMs = 0;
    this.activeSince = performance.now();
    this.hooks.onQuestion(this.question);
  }

  #expired() {
    if (this.config.mode !== 'sprint' || this.phase === 'finished' || Date.now() < this.deadline) return false;
    this.finish(true);
    return true;
  }

  #tick() {
    if (!this.#expired()) this.hooks.onTick(this.remainingMs);
  }
}
