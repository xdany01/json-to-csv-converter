import { DELIMITERS, DELIMITER_KEYS, isDelimiter } from '@/utils/convert';
import type { Settings } from '@/utils/settings';

interface Props {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  fileName: string;
  onFileName: (name: string) => void;
}

interface CheckboxProps {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function Checkbox({ label, hint, checked, onChange }: CheckboxProps) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="check-text">
        <span className="check-label">{label}</span>
        <span className="check-hint">{hint}</span>
      </span>
    </label>
  );
}

export function OptionsPanel({ settings, onChange, fileName, onFileName }: Props) {
  return (
    <section className="panel options" aria-label="Opciones de conversión">
      <div className="field-row">
        <label className="field grow">
          <span className="label-text">Nombre del archivo CSV</span>
          <input
            type="text"
            value={fileName}
            onChange={(e) => onFileName(e.target.value)}
            placeholder="nombre-archivo.csv"
            spellCheck={false}
          />
        </label>
        <label className="field">
          <span className="label-text">Separador</span>
          <select
            value={settings.delimiter}
            onChange={(e) => {
              if (isDelimiter(e.target.value)) onChange({ delimiter: e.target.value });
            }}
          >
            {DELIMITER_KEYS.map((key) => (
              <option key={key} value={key}>
                {DELIMITERS[key].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Checkbox
        label="Aplanar objetos anidados"
        hint="Columnas como origin.url en lugar de un texto JSON"
        checked={settings.flatten}
        onChange={(flatten) => onChange({ flatten })}
      />
      <Checkbox
        label="Incluir BOM UTF-8"
        hint="Excel muestra bien las tildes y la ñ"
        checked={settings.includeBom}
        onChange={(includeBom) => onChange({ includeBom })}
      />
      <Checkbox
        label="Proteger contra fórmulas"
        hint="Antepone ' a los textos que empiezan con = + - @"
        checked={settings.protectFormulas}
        onChange={(protectFormulas) => onChange({ protectFormulas })}
      />
    </section>
  );
}
