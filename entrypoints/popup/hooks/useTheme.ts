import { useEffect, useState } from 'react';
import {
  applyTheme,
  isThemePreference,
  resolveTheme,
  themeItem,
  watchSystemTheme,
  type ThemePreference,
} from '@/utils/theme';

/**
 * Preferencia de tema (sistema / claro / oscuro) persistida en storage.sync.
 * Si es "sistema", sigue los cambios del sistema operativo en vivo.
 */
export function useTheme(initial: ThemePreference) {
  const [preference, setPreferenceState] = useState<ThemePreference>(initial);

  // Cambios hechos desde otro contexto (otra ventana o dispositivo sincronizado).
  useEffect(
    () =>
      themeItem.watch((value) => {
        if (isThemePreference(value)) setPreferenceState(value);
      }),
    [],
  );

  useEffect(() => {
    const update = () => applyTheme(resolveTheme(preference));
    update();
    if (preference !== 'system') return;
    return watchSystemTheme(update);
  }, [preference]);

  const setPreference = (value: ThemePreference) => {
    setPreferenceState(value);
    void themeItem.setValue(value);
  };

  return { preference, setPreference };
}
