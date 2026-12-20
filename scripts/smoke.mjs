import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { default: App } = await vite.ssrLoadModule('/src/App.tsx');

const routes = ['/', '/l', '/l/telefony-i-planshety', '/l/telefony-i-planshety/mobilnye-telefony', '/item/1101914071', '/add', '/login', '/registration', '/favorites', '/messages', '/account', '/account/my_ads/published', '/account/settings/security', '/account/wallet', '/help', '/help/moderation', '/nope'];

let failed = 0;
for (const route of routes) {
  try {
    const html = renderToString(
      React.createElement(MemoryRouter, { initialEntries: [route] }, React.createElement(App)),
    );
    console.log('OK  ', route, html.length);
  } catch (error) {
    failed++;
    console.log('FAIL', route, error.message);
  }
}
await vite.close();
process.exit(failed ? 1 : 0);
