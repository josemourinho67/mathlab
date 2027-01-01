// Tela "Ajustes": avanço automático, instalação, atualização e limpeza dos dados.
import { $ } from './dom.js';
import { getSettings, updateSettings } from '../core/settings.js';
import { resetStats } from '../core/stats.js';
import { isInstalled, canPromptInstall, promptInstall, checkForUpdate, currentVersion } from '../pwa.js';

const RESET_TEXT = $('reset-text').textContent;

export function renderInstall() {
  const installed = isInstalled();
  const available = !installed && canPromptInstall();
  $('install').hidden = !available;
  $('home-install').hidden = !available;
  $('install-text').textContent = installed
    ? 'O Mathlab já está instalado neste aparelho.'
    : available
      ? 'Abre em tela cheia e funciona sem internet.'
      : 'No Chrome do Android, toque no menu ⋮ e escolha "Instalar app" ou "Adicionar à tela inicial". Se a opção não aparecer, o app talvez já esteja instalado.';
}

function confirmReset(asking) {
  $('reset').hidden = asking;
  $('reset-confirm').hidden = $('reset-cancel').hidden = !asking;
  $('reset-text').textContent = asking ? 'Totais, desempenho por tópico e recordes serão apagados. Não há como desfazer.' : RESET_TEXT;
}

async function renderVersion(prefix = 'As atualizações são verificadas ao abrir o app.') {
  const version = await currentVersion();
  $('version-text').textContent = version ? `Versão ${version}. ${prefix}` : prefix;
}

export function renderPreferences() {
  $('auto-advance').checked = getSettings().autoAdvance;
  confirmReset(false);
  renderInstall();
  renderVersion();
}

export function initPreferences({ onInstallChange }) {
  $('auto-advance').addEventListener('change', (event) => updateSettings({ autoAdvance: event.target.checked }));
  for (const id of ['install', 'home-install']) {
    $(id).addEventListener('click', async () => { await promptInstall(); onInstallChange(); });
  }
  $('check-update').addEventListener('click', async () => {
    const ok = await checkForUpdate();
    renderVersion(ok ? 'Verificação feita. Se houver versão nova, um aviso aparece no topo.' : 'Não foi possível verificar agora. Confira a conexão.');
  });
  $('reset').addEventListener('click', () => { confirmReset(true); $('reset-cancel').focus(); });
  $('reset-cancel').addEventListener('click', () => confirmReset(false));
  $('reset-confirm').addEventListener('click', () => {
    resetStats();
    confirmReset(false);
    $('reset-text').textContent = 'Estatísticas apagadas.';
  });
}
