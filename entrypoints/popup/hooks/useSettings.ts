import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeSettings, settingsItem, type Settings } from '@/utils/settings';

/** Opciones de conversión persistidas en storage.sync. */
export function useSettings(initial: Settings) {
  const [settings, setSettings] = useState<Settings>(initial);
  const latest = useRef(settings);
  latest.current = settings;

  useEffect(
    () =>
      settingsItem.watch((value) => {
        setSettings(normalizeSettings(value));
      }),
    [],
  );

  const update = useCallback((patch: Partial<Settings>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setSettings(next);
    void settingsItem.setValue(next);
  }, []);

  return { settings, update };
}
