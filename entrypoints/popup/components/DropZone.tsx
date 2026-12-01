import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { formatBytes } from '@/utils/convert';
import { FileIcon, UploadIcon } from './icons';

interface Props {
  /** Archivo ya cargado: la zona se reduce a una fila con su nombre. */
  loaded: { name: string; size: number } | null;
  onFile: (file: File) => void;
}

export function DropZone({ loaded, onFile }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  // dragenter/dragleave se disparan también al pasar por los hijos: se cuenta para no parpadear.
  const depth = useRef(0);

  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');

  const open = () => inputRef.current?.click();

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  };

  const onDragEnter = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    depth.current++;
    setDragging(true);
  };

  const onDragLeave = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    depth.current = Math.max(0, depth.current - 1);
    if (depth.current === 0) setDragging(false);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    depth.current = 0;
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  };

  return (
    <div
      className={`dropzone${loaded ? ' compact' : ''}${dragging ? ' dragover' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={loaded ? `Archivo cargado: ${loaded.name}. Cambiar archivo` : 'Seleccionar archivo JSON'}
      onClick={open}
      onKeyDown={onKeyDown}
      onDragEnter={onDragEnter}
      onDragOver={(event) => {
        if (hasFiles(event)) event.preventDefault();
      }}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {loaded ? (
        <>
          <FileIcon className="dropzone-icon small" />
          <div className="dropzone-file">
            <span className="dropzone-file-name" title={loaded.name}>
              {loaded.name}
            </span>
            <span className="dropzone-file-size">{formatBytes(loaded.size)}</span>
          </div>
          <span className="dropzone-change">Cambiar</span>
        </>
      ) : (
        <>
          <UploadIcon className="dropzone-icon" />
          <p className="dropzone-text">Arrastra tu archivo JSON aquí o haz clic para seleccionar</p>
          <p className="dropzone-hint">.json · .jsonl · .ndjson · .txt</p>
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".json,.jsonl,.ndjson,.txt,application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Se limpia para poder volver a elegir el mismo archivo (antes no disparaba el evento).
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </div>
  );
}
