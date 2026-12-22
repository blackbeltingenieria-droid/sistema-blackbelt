import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Los datos del Excel solo sirven para trabajar sin conexión:
 * al compilar se reemplazan por listas vacías, y la compilación se detiene si alguno llega al paquete.
 */
function sinDatosDelExcel(): Plugin {
  const vacias = ['CLIENTS', 'INVESTMENTS', 'LABOR_CONTRACTS', 'MOVEMENTS', 'PAYMENTS', 'PROJECTS', 'SPECIALISTS'].map((n) => `export const XLS_${n} = [];`).join('\n');
  return {
    name: 'sin-datos-del-excel', apply: 'build', enforce: 'pre',
    load: (id) => (/[\\/]excel-dataset\.ts$/.test(id) ? vacias : null),
    generateBundle(_, paquete) {
      for (const parte of Object.values(paquete)) if (parte.type === 'chunk' && Object.keys(parte.modules).some((m) => /[\\/]excel-raw\.ts$/.test(m))) this.error('El paquete incluye los datos locales del Excel.');
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), sinDatosDelExcel()],
  build: {
    // supabase-js is ~500 kB; raise warning threshold so CI doesn't fail on this
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
});
