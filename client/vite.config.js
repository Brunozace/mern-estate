import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { fileURLToPath } from 'node:url'
import process from 'node:process'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const backendPort = process.env.PORT || loadEnv(mode, fileURLToPath(new URL('../', import.meta.url)), 'PORT').PORT || '3000';
  if (command === 'build') {
    const env = loadEnv(mode, fileURLToPath(new URL('./', import.meta.url)), 'VITE_');
    const required = ['VITE_FIREBASE_API_KEY', 'VITE_CLOUDINARY_CLOUD_NAME', 'VITE_CLOUDINARY_UPLOAD_PRESET'];
    const missing = required.filter(key => !env[key]?.trim());
    if (missing.length) throw new Error(`Missing public build configuration: ${missing.join(', ')}`);
  }
  return {
  server: {
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${backendPort}`,
        secure: false,
      },
    },
  },

  plugins: [react()],
  };
})
