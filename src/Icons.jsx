import React from 'react';

const illustrations = {
  vision: <><path d="M9 5 7 8H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-3l-2-3Z"/><path d="M12 10c2 0 4 1.6 4 4-2.5 0-4 1.7-4 3.7-2.2-1-4-2.5-4-4.3A3.7 3.7 0 0 1 12 10Z"/></>,
  scale: <><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 9a4 4 0 0 1 8 0l-1 3H9Zm4 1 1-2m-5 9h8"/></>,
  breakfast: <><path d="M3 12h13v4a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Zm13 1h2a2.5 2.5 0 0 1 0 5h-2M8 9c-2-1.7 2-2.4 0-4m4 4c-2-2 2-3 0-5"/></>,
  meal: <><circle cx="13" cy="12" r="6"/><circle cx="13" cy="12" r="3"/><path d="M2 5v5a2 2 0 0 0 4 0V5m-2 0v15m18-15c-2 3-2 6 0 7v8"/></>,
  snack: <><path d="M12 8c-4-4-9-1-9 4 0 4 2 8 5 8 2 0 2-1 4-1s2 1 4 1c3 0 5-4 5-8 0-5-5-8-9-4Zm0 0c0-3 1.5-5 4-6"/></>,
  dinner: <><path d="M3 17h18M5 16a7 7 0 0 1 14 0m-7-9V5m-7 8-2-1m16 1 2-1M5 20h14"/></>,
  water: <><path d="M12 2c-2 4-7 8-7 13a7 7 0 0 0 14 0c0-5-5-9-7-13Z"/><path d="M8 15a4 4 0 0 0 4 4"/></>,
  glass: <path d="M4 3h16l-2.3 16a2 2 0 0 1-2 1.8H8.3a2 2 0 0 1-2-1.8Z"/>,
  calories: <path d="M12 2c1 5 5 6 6 10a6.5 6.5 0 1 1-12 0c0 3 2 3 2 3 3-4 2-7 4-13Z"/>,
  macro: <><path d="m12 3 9 5-9 5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/></>,
  recipe: <><path d="M6 21v-4a5 5 0 1 1 2-9 4 4 0 0 1 8 0 5 5 0 1 1 2 9v4Zm0-5h12"/></>,
  history: <><path d="M3 20h18M5 16v-4m5 4V8m5 8v-6m5 6V4"/><path d="m4 8 5-4 5 2 6-4"/></>,
};

export function FoodIcon({ name, size = 22, ...props }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{illustrations[name]}</svg>;
}

export function Mark({ size = 41 }) {
  return <svg width={size} height={size} viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><path d="M8 35C1 22 10 15 22 8c-1 11-5.5 20-14 27Zm14-9C24 14 31 8 39 4c.5 12-5.5 19-17 22Z"/></svg>;
}
