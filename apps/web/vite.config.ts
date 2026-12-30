import { readFile } from 'node:fs/promises';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const proxy = { '/api': 'http://127.0.0.1:3000' };
const privatePaths = new Set(['/inregistrare', '/confirma-adresa', '/autentificare', '/cont', '/profil', '/administrare', '/materiale/publica', '/discipline', '/materiale', '/anunturile-mele', '/lista-de-dorinte', '/notificari', '/rezervari', '/mesaje', '/schimburi']);
const privateDetail = new RegExp('^/(administrare/(utilizatori|anunturi|raportari|discipline|configurari|jurnal|profil)|discipline/[0-9A-Fa-f]{8}(-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}|mesaje/[0-9A-Fa-f]{8}(-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}|materiale/[0-9A-Fa-f]{8}(-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}(/editare)?)/?$');

function localDelivery(): Plugin {
  return {
    name: 'ubook-livrare-locala',
    configurePreviewServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next();
        const path = new URL(request.url ?? '/', 'http://localhost').pathname;
        if (path === '/' || path.startsWith('/assets/') || path === '/api' || path.startsWith('/api/')) return next();
        const isPrivate = privatePaths.has(path) || privateDetail.test(path);
        try {
          const content = await readFile(new URL(isPrivate ? './dist/app.html' : './dist/404.html', import.meta.url));
          response.statusCode = isPrivate ? 200 : 404;
          response.setHeader('X-Robots-Tag', 'noindex');
          response.setHeader('Content-Type', 'text/html; charset=utf-8');
          response.end(request.method === 'HEAD' ? undefined : content);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

export default defineConfig(({ isPreview }) => ({
  appType: isPreview ? 'mpa' : 'spa',
  plugins: [react(), localDelivery()],
  server: { proxy },
  preview: { proxy },
}));
