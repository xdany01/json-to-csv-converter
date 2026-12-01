import { storage } from '#imports';
import { isDelimiter, type Delimiter } from './convert';

export interface Settings {
  delimiter: Delimiter;
  /** Aplanar objetos anidados en columnas `a.b`. */
  flatten: boolean;
  /** Agregar BOM UTF-8 al descargar (Excel lo necesita para las tildes). */
  includeBom: boolean;
  /** Antepone `'` a textos que empiezan con `= + - @`. */
  protectFormulas: boolean;
}

/**
 * Los valores por defecto reproducen la salida de la versión anterior
 * (coma, objetos anidados como JSON, sin protección); solo se agrega el BOM.
 */
export const DEFAULT_SETTINGS: Settings = {
  delimiter: 'comma',
  flatten: false,
  includeBom: true,
  protectFormulas: false,
};

export const settingsItem = storage.defineItem<Settings>('sync:settings', {
  fallback: DEFAULT_SETTINGS,
});

/** Completa y valida lo guardado (por si faltan campos o el valor está corrupto). */
export function normalizeSettings(value: unknown): Settings {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const bool = (key: keyof Settings) =>
    typeof raw[key] === 'boolean' ? (raw[key] as boolean) : (DEFAULT_SETTINGS[key] as boolean);
  return {
    delimiter: isDelimiter(raw.delimiter) ? raw.delimiter : DEFAULT_SETTINGS.delimiter,
    flatten: bool('flatten'),
    includeBom: bool('includeBom'),
    protectFormulas: bool('protectFormulas'),
  };
}

export async function loadSettings(): Promise<Settings> {
  return normalizeSettings(await settingsItem.getValue());
}
