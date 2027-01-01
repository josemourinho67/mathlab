// Estatísticas persistentes: totais por tópico, recordes de sprint e última sessão.
import { load, save } from './storage.js';
import { TOPICS, DIFFICULTIES } from './generators.js';
import { METHODS, MODES } from './settings.js';

const count = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
const tally = (t) => {
  const answered = Math.floor(count(t?.answered));
  return { answered, correct: Math.min(Math.floor(count(t?.correct)), answered), timeMs: count(t?.timeMs) };
};

export const accuracy = (t) => (t.answered ? t.correct / t.answered : null);
export const averageMs = (t) => (t.answered ? t.timeMs / t.answered : null);

function read() {
  const raw = load('stats') ?? {};
  const topics = {};
  for (const { id } of TOPICS) topics[id] = tally(raw.topics?.[id]);
  const records = {};
  for (const [key, r] of Object.entries(raw.records ?? {})) {
    const { seconds, topics: ids, difficulty, method } = r?.config ?? {};
    const valid = Number.isInteger(seconds) && seconds > 0 && Array.isArray(ids) && ids.length > 0
      && ids.every((id) => TOPICS.some((t) => t.id === id))
      && DIFFICULTIES.some((d) => d.id === difficulty) && method in METHODS;
    if (valid) records[key] = { ...tally(r), config: { seconds, topics: ids, difficulty, method }, at: count(r.at) };
  }
  const last = raw.last && raw.last.mode in MODES ? { ...tally(raw.last), mode: raw.last.mode, at: count(raw.last.at) } : null;
  return { topics, records, last };
}

export const getStats = read;

/** Total geral: soma dos tópicos, para nunca divergir deles. */
export const totals = (stats) =>
  Object.values(stats.topics).reduce((sum, t) => ({
    answered: sum.answered + t.answered,
    correct: sum.correct + t.correct,
    timeMs: sum.timeMs + t.timeMs,
  }), { answered: 0, correct: 0, timeMs: 0 });

export function recordAnswer({ topic, correct, ms }) {
  const stats = read();
  const t = stats.topics[topic];
  t.answered += 1;
  t.correct += correct ? 1 : 0;
  t.timeMs += ms;
  save('stats', stats);
}

/** Cada combinação de duração, tópicos, dificuldade e resposta tem seu recorde. */
export const recordKey = ({ seconds, topics, difficulty, method }) =>
  [seconds, [...topics].sort().join('+'), difficulty, method].join('|');

export const getRecord = (config) => read().records[recordKey(config)] ?? null;

/** Salva o fim da sessão; devolve { record, previous } quando for um sprint completo. */
export function recordSession(summary) {
  const stats = read();
  const { answered, correct, timeMs, mode, config, completed } = summary;
  stats.last = { answered, correct, timeMs, mode, at: Date.now() };
  let result = null;
  if (mode === 'sprint' && completed) {
    const key = recordKey(config);
    const previous = stats.records[key] ?? null;
    const better = correct > 0 && (!previous || correct > previous.correct
      || (correct === previous.correct && answered < previous.answered));
    if (better) {
      const { seconds, topics, difficulty, method } = config;
      stats.records[key] = { answered, correct, timeMs, config: { seconds, topics: [...topics], difficulty, method }, at: Date.now() };
    }
    result = { record: better, previous };
  }
  save('stats', stats);
  return result;
}

export const resetStats = () => save('stats', {});
