import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadSettings } from '@/utils/settings';
import { applyTheme, loadThemePreference, resolveTheme } from '@/utils/theme';
import App from './App';
import './style.css';

/** El popup también puede abrirse en una pestaña (`?tab=1`) con más espacio. */
const IN_TAB = new URLSearchParams(location.search).has('tab');

async function boot() {
  // Se lee todo antes de pintar para que no haya parpadeo de tema ni de opciones.
  const [theme, settings] = await Promise.all([loadThemePreference(), loadSettings()]);
  applyTheme(resolveTheme(theme));
  document.documentElement.classList.toggle('in-tab', IN_TAB);

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App initialTheme={theme} initialSettings={settings} inTab={IN_TAB} />
    </StrictMode>,
  );
}

void boot();
