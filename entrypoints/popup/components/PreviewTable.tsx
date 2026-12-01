import type { Table } from '@/utils/convert';

interface Props {
  table: Table;
  maxRows?: number;
}

/** Primeras filas del resultado, tal como quedarán en el CSV. */
export function PreviewTable({ table, maxRows = 5 }: Props) {
  const rows = table.rows.slice(0, maxRows);
  return (
    <div className="preview">
      <div className="preview-scroll" tabIndex={0} role="region" aria-label="Vista previa de las primeras filas">
        <table className="preview-table">
          <thead>
            <tr>
              {table.columns.map((column, i) => (
                <th key={i} title={column}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} title={cell}>
                    {cell === '' ? <span className="cell-empty">—</span> : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.rows.length > maxRows && (
        <p className="preview-note">
          Mostrando {maxRows} de {table.rows.length.toLocaleString('es')} filas
        </p>
      )}
    </div>
  );
}
