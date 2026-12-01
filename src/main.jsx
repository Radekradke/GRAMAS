import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces/index.css';
import '@fontsource-variable/dm-sans/index.css';
import './styles.css';
import App from './App.jsx';
import { defaults } from './data.js';
import { loadState } from './storage.js';
import { registerServiceWorker } from './updates.js';

loadState().catch(() => defaults).then((initialState) => {
  createRoot(document.getElementById('root')).render(<App initialState={initialState}/>);
});
if (import.meta.env.PROD) registerServiceWorker();
