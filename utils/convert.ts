/**
 * Lógica pura de conversión JSON → CSV (sin APIs del navegador, así se puede
 * probar con vitest). Pasos: `parseJsonInput` → `toTable` → `tableToCsv`.
 */

export type JsonRecord = Record<string, unknown>;

// ---------------------------------------------------------------------------
// Delimitadores y opciones
// ---------------------------------------------------------------------------

export type Delimiter = 'comma' | 'semicolon' | 'tab' | 'pipe';

export const DELIMITERS: Record<Delimiter, { char: string; label: string }> = {
  comma: { char: ',', label: 'Coma ( , )' },
  semicolon: { char: ';', label: 'Punto y coma ( ; )' },
  tab: { char: '\t', label: 'Tabulación' },
  pipe: { char: '|', label: 'Barra vertical ( | )' },
};

export const DELIMITER_KEYS = Object.keys(DELIMITERS) as Delimiter[];

export function isDelimiter(value: unknown): value is Delimiter {
  return typeof value === 'string' && value in DELIMITERS;
}

export interface TableOptions {
  /** `true`: `{a:{b:1}}` → columna `a.b`. `false`: `a` con el objeto como texto JSON. */
  flatten: boolean;
  /** Antepone `'` a los textos que empiezan con `= + - @` para que Excel no los ejecute como fórmulas. */
  protectFormulas: boolean;
}

// ---------------------------------------------------------------------------
// Lectura del JSON
// ---------------------------------------------------------------------------

export interface ParseSuccess {
  ok: true;
  records: JsonRecord[];
  /** Avisos sobre cómo se interpretó la entrada (se muestran al usuario). */
  notices: string[];
}

export interface ParseFailure {
  ok: false;
  error: string;
}

export type ParseResult = ParseSuccess | ParseFailure;

export function isPlainObject(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const fail = (error: string): ParseFailure => ({ ok: false, error });

/** JSON Lines / NDJSON: un valor JSON por línea. Devuelve `null` si no lo es. */
function parseJsonLines(text: string): unknown[] | null {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length < 2) return null;
  try {
    return lines.map((line) => JSON.parse(line) as unknown);
  } catch {
    return null;
  }
}

function fromData(data: unknown, notices: string[]): ParseResult {
  if (Array.isArray(data)) {
    if (data.length === 0) return fail('El array JSON está vacío');

    let nonObjects = 0;
    const records = data.map((item): JsonRecord => {
      if (isPlainObject(item)) return item;
      nonObjects++;
      return { value: item };
    });
    if (nonObjects > 0) {
      notices.push(
        `${nonObjects} ${nonObjects === 1 ? 'elemento no era un objeto' : 'elementos no eran objetos'}: se guardaron en la columna "value"`,
      );
    }
    return { ok: true, records, notices };
  }

  if (isPlainObject(data)) {
    // Respuestas típicas de APIs: { "data": [ ... ], "total": 10 }
    const lists = Object.entries(data).filter(
      ([, value]) => Array.isArray(value) && value.length > 0 && value.every(isPlainObject),
    );
    const only = lists.length === 1 ? lists[0] : undefined;
    if (only) {
      const [key, list] = only;
      const others = Object.keys(data).length > 1;
      return fromData(list, [
        ...notices,
        `Se usó la propiedad "${key}" como lista de registros${others ? ' (las demás propiedades se omitieron)' : ''}`,
      ]);
    }
    return { ok: true, records: [data], notices: [...notices, 'El JSON es un objeto: se convirtió en 1 fila'] };
  }

  return fail('El JSON debe ser un array de objetos (también se acepta un objeto o JSON Lines)');
}

/** Interpreta el texto como JSON (array, objeto con una lista, objeto suelto o JSON Lines). */
export function parseJsonInput(text: string): ParseResult {
  const clean = text.replace(/^﻿/, '').trim();
  if (!clean) return fail('El contenido está vacío');

  let data: unknown;
  try {
    data = JSON.parse(clean);
  } catch (error) {
    const lines = parseJsonLines(clean);
    if (lines) return fromData(lines, ['Se detectó formato JSON Lines (un objeto por línea)']);
    return fail(`JSON inválido: ${error instanceof Error ? error.message : String(error)}`);
  }
  return fromData(data, []);
}

// ---------------------------------------------------------------------------
// Tabla
// ---------------------------------------------------------------------------

export interface Table {
  columns: string[];
  /** Celdas ya convertidas a texto (todavía sin escapar para CSV). */
  rows: string[][];
}

/**
 * Convierte un registro a pares clave → valor. Se usa `Map` (y no un objeto)
 * para que claves como `__proto__` no rompan nada.
 */
function toEntries(record: JsonRecord, flatten: boolean): Map<string, unknown> {
  const out = new Map<string, unknown>();
  const walk = (obj: JsonRecord, prefix: string) => {
    for (const [key, value] of Object.entries(obj)) {
      const path = prefix + key;
      if (flatten && isPlainObject(value) && Object.keys(value).length > 0) {
        walk(value, `${path}.`);
      } else {
        out.set(path, value);
      }
    }
  };
  walk(record, '');
  return out;
}

/** Evita la "inyección de fórmulas": Excel/Sheets ejecutan celdas que empiezan con = + - @. */
export function guardFormula(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

export function stringifyCell(value: unknown, protectFormulas: boolean): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return protectFormulas ? guardFormula(value) : value;
  if (typeof value === 'object') return JSON.stringify(value); // objetos y arrays
  return String(value); // números y booleanos
}

export function toTable(records: JsonRecord[], options: TableOptions): Table {
  const entries = records.map((record) => toEntries(record, options.flatten));

  // Todas las claves de todos los registros, en orden de aparición.
  const columnSet = new Set<string>();
  for (const map of entries) for (const key of map.keys()) columnSet.add(key);
  const columns = [...columnSet];

  const rows = entries.map((map) =>
    columns.map((column) => stringifyCell(map.get(column), options.protectFormulas)),
  );

  return {
    columns: options.protectFormulas ? columns.map(guardFormula) : columns,
    rows,
  };
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/** Campo entre comillas solo si hace falta (delimitador, comillas o saltos de línea). */
export function escapeCsvField(text: string, delimiter: string, onlyColumn = false): string {
  const needsQuotes =
    text.includes(delimiter) ||
    text.includes('"') ||
    text.includes('\n') ||
    text.includes('\r') ||
    // Una fila con una sola columna vacía sería una línea en blanco y se perdería.
    (onlyColumn && text === '');
  return needsQuotes ? `"${text.replace(/"/g, '""')}"` : text;
}

export function tableToCsv(table: Table, delimiter: Delimiter): string {
  const char = DELIMITERS[delimiter].char;
  const single = table.columns.length === 1;
  const line = (cells: string[]) => cells.map((cell) => escapeCsvField(cell, char, single)).join(char);
  return [line(table.columns), ...table.rows.map(line)].join('\n') + '\n';
}

export const UTF8_BOM = '﻿';

/**
 * Blob listo para descargar. El BOM hace que Excel detecte UTF-8 y muestre bien
 * las tildes y la ñ.
 */
export function csvToBlob(csv: string, withBom: boolean): Blob {
  return new Blob([withBom ? UTF8_BOM : '', csv], { type: 'text/csv;charset=utf-8' });
}

// ---------------------------------------------------------------------------
// Archivos
// ---------------------------------------------------------------------------

export const DEFAULT_CSV_NAME = 'output.csv';

/** Quita caracteres inválidos y asegura la extensión `.csv`. */
export function sanitizeFileName(name: string, fallback = DEFAULT_CSV_NAME): string {
  // eslint-disable-next-line no-control-regex
  let clean = name.replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').trim().replace(/[. ]+$/, '');
  const base = clean.replace(/\.csv$/i, '');
  if (!base) return fallback;
  clean = `${base.slice(0, 200)}.csv`;
  return clean;
}

/** `datos.json` → `datos.csv` (sin importar mayúsculas ni otras extensiones comunes). */
export function suggestFileName(sourceName: string): string {
  return sanitizeFileName(sourceName.replace(/\.(json|jsonl|ndjson|txt)$/i, ''));
}

export function isSupportedFile(file: { name: string; type: string }): boolean {
  return (
    /\.(json|jsonl|ndjson|txt)$/i.test(file.name) ||
    file.type === 'application/json' ||
    file.type === 'application/x-ndjson'
  );
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
