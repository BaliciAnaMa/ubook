import { readFile, writeFile } from 'node:fs/promises';
import { render } from '../dist-ssr/prerender.js';

const output = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', output), 'utf8');
if (!template.includes('<div id="root"></div>')) throw new Error('Lipsește punctul de montare React.');
function metadataPublica() {
  const origine = process.env.PUBLIC_ORIGIN;
  if (!origine) return '';
  const adresa = new URL(origine);
  if (adresa.protocol !== 'https:' || adresa.pathname !== '/' ||
      adresa.username || adresa.password || adresa.search || adresa.hash) {
    throw new Error('PUBLIC_ORIGIN trebuie să fie o origine HTTPS.');
  }
  return `<link rel="canonical" href="${adresa.origin}/" />
    <meta property="og:url" content="${adresa.origin}/" />
  `;
}

const page = (path, title = '') => {
  const html = title
    ? template.replace(/<title>.*?<\/title>/, '<title>' + title + '</title>')
    : template.replace('</head>', metadataPublica() + '</head>');
  return html.replace('<div id="root"></div>', () => '<div id="root" data-prerandat>' + render(path) + '</div>');
};
await Promise.all([
  writeFile(new URL('app.html', output), template),
  writeFile(new URL('index.html', output), page('/')),
  writeFile(new URL('404.html', output), page('/ruta-necunoscuta', 'Pagină indisponibilă – UBook')),
]);
