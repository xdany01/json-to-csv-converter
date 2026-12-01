import { defineConfig } from 'wxt';

// Configuración de WXT: https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Lee el archivo que elige el usuario y lo descarga con un enlace <a download>
  // desde el popup, así que no necesita el permiso `downloads` (la versión
  // anterior lo pedía sin usarlo). Solo `storage`, para recordar tema y opciones.
  manifest: ({ browser }) => ({
    name: 'JSON to CSV Converter',
    description: 'Convierte JSON (array de objetos, objeto o JSON Lines) a CSV.',
    permissions: ['storage'],
    icons: {
      16: 'icons/icon16.png',
      32: 'icons/icon32.png',
      48: 'icons/icon48.png',
      128: 'icons/icon128.png',
    },
    // Firefox exige declarar qué datos recolecta la extensión: ninguno.
    // Solo se agrega en el build de Firefox (Chrome no reconoce esta clave).
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          data_collection_permissions: { required: ['none'] },
        },
      },
    }),
    action: {
      default_title: 'JSON to CSV Converter',
      default_icon: {
        16: 'icons/icon16.png',
        32: 'icons/icon32.png',
        48: 'icons/icon48.png',
        128: 'icons/icon128.png',
      },
    },
  }),
});
