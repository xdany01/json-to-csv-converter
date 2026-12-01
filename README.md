# JSON to CSV Converter - Extensión de navegador

Convierte archivos JSON (arrays de objetos) a CSV de forma rápida y sencilla, con vista previa y opciones para que el resultado abra bien en Excel.

Construida con [WXT](https://wxt.dev), TypeScript y React. Funciona en Chrome, Edge, Brave y Firefox.

| Tema claro | Tema oscuro |
| --- | --- |
| ![Tema claro](docs/screenshot-light.png) | ![Tema oscuro](docs/screenshot-dark.png) |

## 📋 Características

- ✅ Convierte arrays de objetos JSON a CSV
- ✅ Arrastrar y soltar, seleccionar archivo o **pegar el JSON** directamente
- ✅ **Vista previa** de las primeras filas, tal como quedarán en el CSV
- ✅ Acepta también **JSON Lines / NDJSON**, un objeto suelto y respuestas de API como `{ "total": 2, "data": [ ... ] }`
- ✅ Objetos anidados como texto JSON escapado (como siempre) o **aplanados** en columnas (`origin.url`)
- ✅ **Separador** a elegir: coma, punto y coma, tabulación o barra vertical
- ✅ **BOM UTF-8** opcional para que Excel muestre bien las tildes y la ñ
- ✅ Protección opcional contra **inyección de fórmulas** (`=`, `+`, `-`, `@`)
- ✅ Botón **Copiar** el CSV al portapapeles
- ✅ **Tema Sistema / Claro / Oscuro**, sincronizado entre dispositivos
- ✅ Recuerda tus opciones
- ✅ Sin permisos innecesarios: solo `storage` para guardar tus preferencias

## 🚀 Instalación

Requisitos: **Node.js 20 o superior**.

```bash
git clone https://github.com/tuusuario/json-to-csv-converter.git
cd json-to-csv-converter
npm install
npm run build          # Chrome / Edge / Brave → .output/chrome-mv3
npm run build:firefox  # Firefox → .output/firefox-mv2
```

**Chrome, Edge o Brave**

1. Abre `chrome://extensions/` (o `edge://extensions/`, `brave://extensions/`)
2. Activa el **Modo de desarrollador**
3. Haz clic en **Cargar extensión sin empaquetar**
4. Selecciona la carpeta `.output/chrome-mv3`

**Firefox**

1. Abre `about:debugging#/runtime/this-firefox`
2. Haz clic en **Cargar complemento temporal**
3. Selecciona `.output/firefox-mv2/manifest.json`

## 💡 Uso

1. Haz clic en el icono de la extensión
2. Arrastra tu archivo JSON, haz clic para seleccionarlo o usa la pestaña **Pegar JSON**
3. Revisa la vista previa y ajusta las opciones (nombre, separador, aplanado, etc.)
4. Haz clic en **Convertir a CSV**: el archivo se descarga solo (o usa **Copiar**)

## 📝 Formatos de entrada

**Array de objetos** (el caso principal):

```json
[
  {
    "origin": {"url": "https://example.com"},
    "store": {"countryCode": "BR", "extra": {"currency": "BRL"}}
  },
  {
    "origin": {"url": "https://another.com"},
    "store": {"countryCode": "US", "extra": {"currency": "USD"}}
  }
]
```

También se aceptan (la extensión avisa de cómo interpretó cada caso):

| Entrada | Resultado |
| --- | --- |
| `{ "total": 2, "data": [ {...}, {...} ] }` | Usa la única lista de objetos (`data`) como registros |
| `{ "a": 1, "b": 2 }` | Una sola fila |
| Un objeto JSON por línea (JSON Lines / NDJSON) | Una fila por línea |
| `[ {...}, null, "texto", 3 ]` | Los elementos que no son objetos van a la columna `value` |

Si los objetos no tienen las mismas claves, el CSV incluye la unión de todas ellas (en orden de aparición) y deja vacías las celdas que falten.

## 📤 Formato de salida

Por defecto los objetos anidados se convierten a JSON strings escapados:

```csv
origin,store
"{""url"":""https://example.com""}","{""countryCode"":""BR"",""extra"":{""currency"":""BRL""}}"
"{""url"":""https://another.com""}","{""countryCode"":""US"",""extra"":{""currency"":""USD""}}"
```

Con **Aplanar objetos anidados**:

```csv
origin.url,store.countryCode,store.extra.currency
https://example.com,BR,BRL
https://another.com,US,USD
```

Los campos se entrecomillan solo cuando hace falta (separador, comillas o saltos de línea dentro del valor). Los valores `null` o ausentes quedan vacíos.

## 🛠️ Desarrollo

```bash
npm run dev            # Abre Chrome con la extensión cargada y recarga en caliente
npm run dev:firefox    # Lo mismo en Firefox
npm run build          # Build de producción para Chrome (.output/chrome-mv3)
npm run build:firefox  # Build de producción para Firefox (.output/firefox-mv2)
npm run zip            # .zip listo para subir a la Chrome Web Store
npm run zip:firefox    # .zip para addons.mozilla.org
npm run compile        # Chequeo de tipos con TypeScript
npm test               # Pruebas de la lógica de conversión (vitest)
```

Si `npm run dev` no encuentra tu navegador, crea un `web-ext.config.ts`
(está en `.gitignore`) con la ruta:

```ts
import { defineWebExtConfig } from 'wxt';

export default defineWebExtConfig({
  binaries: {
    chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  },
});
```

### Estructura del proyecto

```
json-to-csv-converter/
├── entrypoints/
│   └── popup/
│       ├── index.html            # HTML del popup
│       ├── main.tsx              # Arranque: lee tema y opciones antes de pintar
│       ├── App.tsx               # Estado y acciones (cargar, descargar, copiar)
│       ├── style.css             # Estilos y tokens de tema claro / oscuro
│       ├── components/
│       │   ├── DropZone.tsx      # Arrastrar y soltar / seleccionar archivo
│       │   ├── PreviewTable.tsx  # Vista previa
│       │   ├── OptionsPanel.tsx  # Nombre, separador y casillas
│       │   ├── ThemeSwitcher.tsx # Selector Sistema / Claro / Oscuro
│       │   └── icons.tsx         # Íconos SVG
│       └── hooks/
│           ├── useTheme.ts       # Preferencia de tema
│           └── useSettings.ts    # Opciones de conversión
├── utils/
│   ├── convert.ts                # Lógica pura: parseo, aplanado, CSV, nombres de archivo
│   ├── settings.ts               # Opciones guardadas en storage.sync
│   └── theme.ts                  # Tema guardado en storage.sync
├── tests/convert.test.ts         # Pruebas de la conversión
├── public/icons/                 # Íconos PNG de la extensión
├── assets/icon-source.png        # Ícono original (100×100)
├── docs/                         # Capturas del README
├── wxt.config.ts                 # Configuración de WXT (genera el manifest)
├── tsconfig.json
└── package.json
```

## 🔒 Permisos

- **`storage`**: para recordar el tema y tus opciones.

No pide `downloads` (la descarga se hace desde el propio popup), ni acceso a sitios web. El archivo se procesa localmente: no se envía nada a ningún servidor.

## 🐛 Solución de problemas

**Excel muestra mal las tildes o la ñ**: deja activada la opción **Incluir BOM UTF-8**.

**Excel abre todo en una sola columna**: según la configuración regional (por ejemplo, español de Argentina o España), Excel espera **punto y coma** como separador. Elígelo en la lista **Separador**.

**El popup se cierra al elegir el archivo (puede pasar en Firefox)**: usa el botón de la esquina superior derecha para **abrir la extensión en una pestaña**, o arrastra el archivo al popup.

**Un número largo pierde dígitos**: `JSON.parse` lee los números como decimales de 64 bits, así que los enteros de más de 15–16 dígitos no son exactos. Si es un identificador, guárdalo como texto (entre comillas) en el JSON.

## 📄 Licencia

Este proyecto es de código abierto y está disponible bajo la licencia MIT.

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Si encuentras algún bug o tienes alguna sugerencia, por favor abre un issue.
