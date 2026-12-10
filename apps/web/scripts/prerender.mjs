import { readFile, writeFile } from 'node:fs/promises';
import { render } from '../dist-ssr/prerender.js';

const output = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', output), 'utf8');
if (!template.includes('<div id="root"></div>')) throw new Error('Lipsește punctul de montare React.');
const page = (path, title = '') => {
  const html = title ? template.replace(/<title>.*?<\/title>/, '<title>' + title + '</title>') : template;
  return html.replace('<div id="root"></div>', () => '<div id="root" data-prerandat>' + render(path) + '</div>');
};
await Promise.all([
  writeFile(new URL('app.html', output), template),
  writeFile(new URL('index.html', output), page('/')),
  writeFile(new URL('404.html', output), page('/ruta-necunoscuta', 'Pagină indisponibilă – UBook')),
]);
