// Instalação e atualização do app. Não altera o localStorage em nenhum momento.

const CHECK_INTERVAL_MS = 30 * 60 * 1000;

let registration = null;
let installPrompt = null;
let pendingUpdate = null; // 'worker' | 'content' | 'reload'
let applyRequested = false;
let reloading = false;
let lastCheck = 0;

/* ---------- instalação ---------- */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const canPromptInstall = () => installPrompt !== null;

export async function promptInstall() {
  const prompt = installPrompt;
  if (!prompt) return;
  installPrompt = null; // o evento só pode ser usado uma vez
  prompt.prompt();
  await prompt.userChoice;
}

/* ---------- atualização ---------- */
function reloadOnce() {
  if (reloading) return;
  reloading = true;
  location.reload();
}

/** Procura uma versão nova. Devolve false se não foi possível verificar. */
export async function checkForUpdate() {
  if (!registration) return false;
  lastCheck = Date.now();
  try {
    await registration.update();
  } catch {
    return false; // sem conexão
  }
  // O worker não mudou: confere se algum arquivo foi publicado sem trocar VERSION.
  if (!registration.installing && !registration.waiting) {
    navigator.serviceWorker.controller?.postMessage({ type: 'CHECK_CONTENT' });
  }
  return true;
}

export function applyUpdate() {
  applyRequested = true;
  if (registration?.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  else if (pendingUpdate === 'content') navigator.serviceWorker.controller?.postMessage({ type: 'APPLY_CONTENT' });
  else { reloadOnce(); return; }
  setTimeout(reloadOnce, 4000); // garantia, caso o worker não responda
}

export async function currentVersion() {
  try {
    const name = (await caches.keys()).find((k) => /^mathlab-v[\d.]+$/.test(k));
    return name ? name.replace('mathlab-v', '') : null;
  } catch {
    return null;
  }
}

/** hooks: { onInstallChange(), onUpdateReady() } */
export async function initPwa({ onInstallChange, onUpdateReady }) {
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    onInstallChange();
  });
  addEventListener('appinstalled', () => {
    installPrompt = null;
    onInstallChange();
  });

  if (!('serviceWorker' in navigator)) return;
  const ready = (kind) => { pendingUpdate = kind; onUpdateReady(); };
  const container = navigator.serviceWorker;
  let hadController = Boolean(container.controller);

  container.addEventListener('controllerchange', () => {
    if (!hadController) hadController = true; // primeira instalação: a página já está atual
    else if (applyRequested) reloadOnce();
    else ready('reload'); // outra aba aplicou a atualização
  });
  container.addEventListener('message', ({ data }) => {
    if (data?.type === 'CONTENT_READY') ready('content');
    if (data?.type === 'CONTENT_APPLIED') reloadOnce();
  });

  try {
    registration = await container.register('./service-worker.js', { scope: './', updateViaCache: 'none' });
  } catch {
    return; // sem service worker o app segue funcionando online
  }
  if (!registration) return;
  const watch = (worker) => worker?.addEventListener('statechange', () => {
    if (worker.state === 'installed' && container.controller) ready('worker');
  });
  if (registration.waiting && container.controller) ready('worker');
  watch(registration.installing);
  registration.addEventListener('updatefound', () => watch(registration.installing));

  checkForUpdate();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - lastCheck > CHECK_INTERVAL_MS) checkForUpdate();
  });
}
