import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import {
  DEFAULT_CSV_NAME,
  csvToBlob,
  isSupportedFile,
  parseJsonInput,
  sanitizeFileName,
  suggestFileName,
  tableToCsv,
  toTable,
} from '@/utils/convert';
import type { Settings } from '@/utils/settings';
import type { ThemePreference } from '@/utils/theme';
import { DropZone } from './components/DropZone';
import { CopyIcon, DownloadIcon, ExternalIcon, Logo, TrashIcon } from './components/icons';
import { OptionsPanel } from './components/OptionsPanel';
import { PreviewTable } from './components/PreviewTable';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { useSettings } from './hooks/useSettings';
import { useTheme } from './hooks/useTheme';

type Mode = 'file' | 'paste';

interface FileSource {
  name: string;
  size: number;
  text: string;
}

interface Status {
  type: 'success' | 'error';
  text: string;
}

interface Props {
  initialTheme: ThemePreference;
  initialSettings: Settings;
  inTab: boolean;
}

const EXAMPLE = JSON.stringify(
  [
    { id: 1, nombre: 'Ana Peña', ciudad: { nombre: 'Córdoba', pais: 'AR' }, etiquetas: ['a', 'b'] },
    { id: 2, nombre: 'Luis, "el Gato"', ciudad: { nombre: 'Madrid', pais: 'ES' }, activo: true },
  ],
  null,
  2,
);

const PASTE_CSV_NAME = 'datos.csv';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export default function App({ initialTheme, initialSettings, inTab }: Props) {
  const { preference, setPreference } = useTheme(initialTheme);
  const { settings, update } = useSettings(initialSettings);

  const [mode, setMode] = useState<Mode>('file');
  const [file, setFile] = useState<FileSource | null>(null);
  const [pasted, setPasted] = useState('');
  const deferredPasted = useDeferredValue(pasted);
  const [csvName, setCsvName] = useState(DEFAULT_CSV_NAME);
  const [status, setStatus] = useState<Status | null>(null);
  const statusTimer = useRef<number | undefined>(undefined);

  // --- Mensajes --------------------------------------------------------------

  const showStatus = useCallback((next: Status | null) => {
    window.clearTimeout(statusTimer.current);
    setStatus(next);
    if (next?.type === 'success') {
      statusTimer.current = window.setTimeout(() => setStatus(null), 4000);
    }
  }, []);

  useEffect(() => () => window.clearTimeout(statusTimer.current), []);

  // Si se suelta un archivo fuera de la zona, el navegador abriría el archivo y cerraría el popup.
  useEffect(() => {
    const prevent = (event: DragEvent) => event.preventDefault();
    window.addEventListener('dragover', prevent);
    window.addEventListener('drop', prevent);
    return () => {
      window.removeEventListener('dragover', prevent);
      window.removeEventListener('drop', prevent);
    };
  }, []);

  // --- Datos -----------------------------------------------------------------

  const activeText = mode === 'file' ? file?.text : deferredPasted;
  const parsed = useMemo(() => (activeText?.trim() ? parseJsonInput(activeText) : null), [activeText]);

  const table = useMemo(
    () =>
      parsed?.ok
        ? toTable(parsed.records, { flatten: settings.flatten, protectFormulas: settings.protectFormulas })
        : null,
    [parsed, settings.flatten, settings.protectFormulas],
  );

  const handleFile = useCallback(
    async (selected: File) => {
      if (!isSupportedFile(selected)) {
        showStatus({ type: 'error', text: 'Selecciona un archivo .json, .jsonl, .ndjson o .txt' });
        return;
      }
      try {
        const text = await selected.text();
        setFile({ name: selected.name, size: selected.size, text });
        setCsvName(suggestFileName(selected.name));
        setMode('file');
        showStatus(null);
      } catch (error) {
        console.error('Error leyendo el archivo:', error);
        showStatus({ type: 'error', text: 'No se pudo leer el archivo' });
      }
    },
    [showStatus],
  );

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    showStatus(null);
    // El nombre sugerido depende del origen: el del archivo cargado o "datos.csv" al pegar.
    setCsvName(next === 'paste' ? PASTE_CSV_NAME : file ? suggestFileName(file.name) : DEFAULT_CSV_NAME);
  };

  const clearAll = () => {
    setFile(null);
    setPasted('');
    setCsvName(DEFAULT_CSV_NAME);
    showStatus(null);
  };

  // --- Acciones --------------------------------------------------------------

  const buildCsv = () => (table ? tableToCsv(table, settings.delimiter) : '');

  const download = () => {
    if (!table) {
      showStatus({ type: 'error', text: 'No hay datos para convertir' });
      return;
    }
    try {
      const name = sanitizeFileName(csvName);
      setCsvName(name);
      const url = URL.createObjectURL(csvToBlob(buildCsv(), settings.includeBom));
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Se revoca después: hacerlo enseguida puede cancelar la descarga en algunos navegadores.
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      showStatus({
        type: 'success',
        text: `¡CSV descargado! ${table.rows.length.toLocaleString('es')} ${plural(table.rows.length, 'fila', 'filas')}, ${table.columns.length} ${plural(table.columns.length, 'columna', 'columnas')}`,
      });
    } catch (error) {
      showStatus({ type: 'error', text: `Error al convertir: ${error instanceof Error ? error.message : String(error)}` });
    }
  };

  const copy = async () => {
    if (!table) return;
    try {
      await navigator.clipboard.writeText(buildCsv());
      showStatus({ type: 'success', text: 'CSV copiado al portapapeles' });
    } catch (error) {
      console.error('Error copiando:', error);
      showStatus({ type: 'error', text: 'No se pudo copiar al portapapeles' });
    }
  };

  const openInTab = () => {
    void browser.tabs.create({ url: `${browser.runtime.getURL('/popup.html')}?tab=1` });
    window.close();
  };

  // --- Render ----------------------------------------------------------------

  const hasInput = mode === 'file' ? file !== null : pasted.trim() !== '';
  const error = parsed && !parsed.ok ? parsed.error : null;
  const notices = parsed?.ok ? parsed.notices : [];

  return (
    <div className="container">
      <header className="header">
        <div className="title">
          <Logo className="title-icon" />
          <h1>JSON to CSV Converter</h1>
        </div>
        <div className="header-actions">
          {!inTab && (
            <button
              type="button"
              className="icon-btn"
              title="Abrir en una pestaña (más espacio; útil si el selector de archivos cierra el popup)"
              aria-label="Abrir en una pestaña"
              onClick={openInTab}
            >
              <ExternalIcon />
            </button>
          )}
          <ThemeSwitcher value={preference} onChange={setPreference} />
        </div>
      </header>

      <p className="description">Convierte un array de objetos JSON (o JSON Lines) a CSV</p>

      <div className="tabs" role="tablist" aria-label="Origen de los datos">
        <button type="button" role="tab" aria-selected={mode === 'file'} className="tab" onClick={() => switchMode('file')}>
          Archivo
        </button>
        <button type="button" role="tab" aria-selected={mode === 'paste'} className="tab" onClick={() => switchMode('paste')}>
          Pegar JSON
        </button>
      </div>

      {mode === 'file' ? (
        <DropZone loaded={file} onFile={(f) => void handleFile(f)} />
      ) : (
        <div className="paste">
          <textarea
            className="paste-area"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder='[{"id": 1, "nombre": "Ana"}]'
            spellCheck={false}
            aria-label="JSON a convertir"
          />
          {!pasted && (
            <button type="button" className="link-btn" onClick={() => setPasted(EXAMPLE)}>
              Insertar ejemplo
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="status error" role="alert">
          {error}
        </div>
      )}

      {table && parsed?.ok && (
        <>
          <section className="panel summary" aria-label="Resumen">
            <p>
              <strong>{table.rows.length.toLocaleString('es')}</strong> {plural(table.rows.length, 'registro', 'registros')} ·{' '}
              <strong>{table.columns.length}</strong> {plural(table.columns.length, 'columna', 'columnas')}
            </p>
            {notices.map((notice) => (
              <p key={notice} className="notice">
                {notice}
              </p>
            ))}
          </section>

          <PreviewTable table={table} />

          <OptionsPanel settings={settings} onChange={update} fileName={csvName} onFileName={setCsvName} />
        </>
      )}

      <div className="actions">
        <button type="button" className="btn btn-convert" onClick={download} disabled={!table}>
          <DownloadIcon /> Convertir a CSV
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => void copy()} disabled={!table} title="Copiar el CSV al portapapeles">
          <CopyIcon /> Copiar
        </button>
        {hasInput && (
          <button type="button" className="btn btn-secondary btn-square" onClick={clearAll} title="Limpiar" aria-label="Limpiar">
            <TrashIcon />
          </button>
        )}
      </div>

      <div className="status-area" aria-live="polite">
        {status && <div className={`status ${status.type}`}>{status.text}</div>}
      </div>
    </div>
  );
}
