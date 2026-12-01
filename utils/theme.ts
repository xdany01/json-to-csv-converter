import { storage } from '#imports';

/** Preferencia de tema: seguir al sistema operativo o forzar claro/oscuro. */
export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

/** Preferencia guardada en `storage.sync` (se sincroniza entre dispositivos). */
export const themeItem = storage.defineItem<ThemePreference>('sync:theme', {
  fallback: 'system',
});

export async function loadThemePreference(): Promise<ThemePreference> {
  const saved = await themeItem.getValue();
  return isThemePreference(saved) ? saved : 'system';
}

const DARK_QUERY = '(prefers-color-scheme: dark)';

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference !== 'system') return preference;
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

/** Llama a `callback` cuando cambia el tema del sistema operativo. */
export function watchSystemTheme(callback: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

/** Aplica el tema al documento (lo usa el CSS mediante `data-theme`). */
export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}
