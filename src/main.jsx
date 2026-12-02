import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces/index.css';
import '@fontsource-variable/dm-sans/index.css';
import './styles.css';
import App from './App.jsx';
import { defaults } from './data.js';
import { loadState } from './storage.js';
import { registerServiceWorker } from './updates.js';

// The opening screen in index.html stays until the diary is loaded, drawn and its fonts are ready.
const fontsReady = Promise.race([document.fonts?.ready, new Promise((resolve) => setTimeout(resolve, 1500))]);

loadState().catch(() => defaults).then(async (initialState) => {
  createRoot(document.getElementById('root')).render(<App initialState={initialState}/>);
  await fontsReady;
  requestAnimationFrame(() => requestAnimationFrame(() => window.gramaLaunchReady?.()));
});
if (import.meta.env.PROD) registerServiceWorker();
