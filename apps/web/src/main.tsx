import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/bricolage-grotesque';
import { App } from './app';
import './ubook.css';

const root = document.getElementById('root')!;
const application = <BrowserRouter><App /></BrowserRouter>;
if (root.hasAttribute('data-prerandat')) hydrateRoot(root, application);
else createRoot(root).render(application);
