// Acesso seguro ao localStorage. Se o navegador bloquear ou a cota acabar,
// o app continua funcionando com os dados em memória.
const PREFIX = 'mathlab:';
const memory = new Map();
let failed = false;

export const storageFailed = () => failed;

export function load(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    memory.delete(key);
    failed = false;
  } catch {
    memory.set(key, value);
    failed = true;
  }
}
