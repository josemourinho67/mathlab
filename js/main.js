// Ponto de entrada: navegação entre telas e ligação entre os módulos.
import { $ } from './ui/dom.js';
import { initHome, renderHome, sessionConfig } from './ui/home.js';
import { initTraining, startTraining, endTraining, isTraining } from './ui/training.js';
import { renderResults, renderStats } from './ui/reports.js';
import { initPreferences, renderPreferences, renderInstall } from './ui/preferences.js';
import { initPwa, applyUpdate } from './pwa.js';

const VIEWS = ['home', 'training', 'results', 'stats', 'prefs'];
const RENDER = { home: renderHome, stats: renderStats, prefs: renderPreferences };
let updateReady = false;

function show(view) {
  for (const name of VIEWS) $(`view-${name}`).hidden = name !== view;
  const inSession = view === 'training' || view === 'results';
  document.body.classList.toggle('in-session', inSession);
  document.body.classList.toggle('in-training', view === 'training');
  $('tabs').hidden = inSession;
  for (const tab of $('tabs').children) {
    if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
  RENDER[view]?.();
  renderUpdateNotice();
}

/** O aviso de versão nova nunca aparece durante uma sessão. */
function renderUpdateNotice() {
  $('update-notice').hidden = !updateReady || isTraining() || !$('view-training').hidden;
}

/* ---------- sessão ---------- */
function begin(config) {
  // Uma entrada no histórico faz o botão Voltar do Android encerrar a sessão, não o app.
  if (!history.state?.session) history.pushState({ session: true }, '');
  show('training');
  startTraining(config);
}

const leaveSession = () => {
  if (history.state?.session) history.back();
  else show('home');
};

initHome({ onStart: begin });
initTraining({
  onFinish(summary, outcome) {
    if (!summary.answered && !summary.completed) { leaveSession(); return; }
    renderResults(summary, outcome);
    show('results');
    $('result-title').focus({ preventScroll: true });
  },
});
initPreferences({ onInstallChange: renderInstall });

addEventListener('popstate', () => {
  if (isTraining()) endTraining();
  else show('home');
});
$('result-back').addEventListener('click', leaveSession);
$('result-again').addEventListener('click', () => begin(sessionConfig()));
for (const tab of $('tabs').children) tab.addEventListener('click', () => show(tab.dataset.view));
$('update-apply').addEventListener('click', applyUpdate);
addEventListener('resize', () => { if (!$('view-home').hidden) renderHome(); });

// Recarregar no meio de uma sessão volta ao início, sem entrada sobrando no histórico.
if (history.state?.session) history.replaceState(null, '');
show('home');
document.fonts?.ready.then(() => { if (!$('view-home').hidden) renderHome(); });

initPwa({
  onInstallChange: renderInstall,
  onUpdateReady() { updateReady = true; renderUpdateNotice(); },
});
