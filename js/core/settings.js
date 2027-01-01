// Preferências do usuário, sempre validadas ao ler.
import { load, save } from './storage.js';
import { TOPICS, DIFFICULTIES } from './generators.js';

export const LIMITS = {
  sprintSeconds: { min: 5, max: 3 * 60 * 60 },
  precisionCount: { min: 1, max: 1000 },
};
export const MODES = { infinite: 'Infinito', sprint: 'Sprint', precision: 'Precisão' };
export const METHODS = { typed: 'Digitada', choice: 'Múltipla escolha' };

const DEFAULTS = {
  mode: 'infinite',
  topics: TOPICS.filter((t) => t.basic).map((t) => t.id),
  difficulty: 1,
  method: 'typed',
  autoAdvance: true,
  sprintValue: '60',
  sprintUnit: 's',
  precisionCount: '20',
};

const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

function sanitize(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const known = TOPICS.map((t) => t.id);
  return {
    mode: oneOf(s.mode, Object.keys(MODES), DEFAULTS.mode),
    topics: Array.isArray(s.topics) ? known.filter((id) => s.topics.includes(id)) : [...DEFAULTS.topics],
    difficulty: oneOf(s.difficulty, DIFFICULTIES.map((d) => d.id), DEFAULTS.difficulty),
    method: oneOf(s.method, Object.keys(METHODS), DEFAULTS.method),
    autoAdvance: typeof s.autoAdvance === 'boolean' ? s.autoAdvance : DEFAULTS.autoAdvance,
    sprintValue: typeof s.sprintValue === 'string' ? s.sprintValue.slice(0, 8) : DEFAULTS.sprintValue,
    sprintUnit: oneOf(s.sprintUnit, ['s', 'min'], DEFAULTS.sprintUnit),
    precisionCount: typeof s.precisionCount === 'string' ? s.precisionCount.slice(0, 6) : DEFAULTS.precisionCount,
  };
}

let current = sanitize(load('settings'));

export const getSettings = () => current;

export function updateSettings(patch) {
  current = sanitize({ ...current, ...patch });
  save('settings', current);
  return current;
}

/** Duração do sprint em segundos, ou null se o valor digitado for inválido. */
export function sprintSeconds({ sprintValue, sprintUnit }) {
  const text = sprintValue.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const seconds = Math.round(Number(text) * (sprintUnit === 'min' ? 60 : 1));
  const { min, max } = LIMITS.sprintSeconds;
  return seconds >= min && seconds <= max ? seconds : null;
}

/** Número de questões do modo precisão, ou null se inválido. */
export function precisionCount({ precisionCount: text }) {
  if (!/^\d+$/.test(text.trim())) return null;
  const n = Number(text);
  const { min, max } = LIMITS.precisionCount;
  return n >= min && n <= max ? n : null;
}
