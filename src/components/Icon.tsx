import { memo } from 'react';

/**
 * Иконки — инлайновые SVG-глифы на цветной плитке. Один компонент вместо 102 файлов:
 * меньше бандл, мгновенная отрисовка, легко перекрашивать. Чтобы заменить на
 * растровые картинки, достаточно подменить рендер по id.
 */
type Glyph = { d: string | string[]; c: string; bg: string; fill?: boolean };

const C = { green: '#4ade80', cyan: '#22d3ee', purple: '#a78bfa', warn: '#fbbf24', red: '#fb7185', slate: '#94a3b8', pink: '#f472b6' };
const BG = { blue: '#151d3b', deep: '#1a2444', teal: '#0f2a2e', plum: '#241a3f', amber: '#2b2210', rose: '#2b1420' };

const G: Record<string, Glyph> = {
  // навыки
  'sk-html': { d: 'M8 12l-4 4 4 4M16 12l4 4-4 4M14 8l-4 16', c: C.warn, bg: BG.blue },
  'sk-git': { d: ['M9 6v20', 'M9 12c0 4 6 3 8 6', 'M20 8a3 3 0 1 0 0 .1', 'M9 4a2 2 0 1 0 0 .1', 'M9 26a2 2 0 1 0 0 .1'], c: C.red, bg: BG.blue },
  'sk-js': { d: 'M11 10v10a3 3 0 0 1-6 0M22 12c-4-2-7 0-6 2s7 1 6 4-5 3-8 1', c: C.warn, bg: BG.blue },
  'sk-debug': { d: ['M16 10a5 5 0 0 1 5 5v5a5 5 0 0 1-10 0v-5a5 5 0 0 1 5-5z', 'M11 15H6M26 15h-5M8 24l3-3M24 24l-3-3M13 10l-2-3M19 10l2-3'], c: C.green, bg: BG.blue },
  'sk-ts': { d: ['M6 6h20v20H6z', 'M10 13h7M13.5 13v9', 'M25 14c-3-1-6 0-5 2s5 1 5 3-3 2-6 1'], c: C.cyan, bg: BG.blue },
  'sk-prompt': { d: ['M6 8h20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H14l-6 5v-5H6a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z', 'M10 15h4M17 15h7'], c: C.cyan, bg: BG.blue },
  'sk-context': { d: ['M6 8h20v16H6z', 'M10 13h12M10 17h8M10 21h5', 'M22 21l4 4'], c: C.purple, bg: BG.blue },
  'sk-terminal': { d: ['M5 7h22v18H5z', 'M9 13l4 3-4 3M15 19h7'], c: C.green, bg: BG.blue },
  'sk-api': { d: ['M10 16a6 6 0 1 1 12 0 6 6 0 0 1-12 0z', 'M16 4v4M16 24v4M4 16h4M24 16h4', 'M8 8l3 3M21 21l3 3M8 24l3-3M21 11l3-3'], c: C.cyan, bg: BG.blue },
  'sk-deploy': { d: ['M16 26V12', 'M10 18l6-6 6 6', 'M6 26h20', 'M6 6h20'], c: C.green, bg: BG.blue },
  'sk-rag': { d: ['M6 7h12v18H6z', 'M9 12h6M9 16h6M9 20h4', 'M22 18a4 4 0 1 0 0 .1', 'M25 21l4 4'], c: C.warn, bg: BG.blue },
  'sk-agents': { d: ['M16 5v5', 'M8 10h16v12H8z', 'M12 15h.1M20 15h.1M12 19h8', 'M5 14v4M27 14v4', 'M12 22v4M20 22v4'], c: C.purple, bg: BG.blue },
  'sk-testing': { d: ['M6 16l6 6 14-14', 'M6 8l3 3M22 22l4 4'], c: C.green, bg: BG.blue },
  // железо
  'hw-laptop-used': { d: ['M7 8h18v12H7z', 'M4 22h24l-2 3H6z', 'M12 13l3 3-3 3'], c: C.slate, bg: BG.deep },
  'hw-keyboard': { d: ['M4 10h24v12H4z', 'M8 14h2M12 14h2M16 14h2M20 14h2M8 18h16'], c: C.cyan, bg: BG.deep },
  'hw-monitor': { d: ['M4 7h14v12H4zM14 11h14v12H14z', 'M18 27h6M21 23v4'], c: C.cyan, bg: BG.deep },
  'hw-macbook': { d: ['M6 7h20v13H6z', 'M3 22h26', 'M16 13.5a1.5 1.5 0 1 0 0 .1'], c: C.slate, bg: BG.deep },
  'hw-rtx': { d: ['M4 10h24v12H4z', 'M9 16a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM18 16a3 3 0 1 0 6 0 3 3 0 0 0-6 0z', 'M8 22v3M24 22v3'], c: C.green, bg: BG.deep },
  'hw-cluster': { d: ['M5 6h22v6H5zM5 13h22v6H5zM5 20h22v6H5z', 'M9 9h.1M9 16h.1M9 23h.1', 'M14 9h8M14 16h8M14 23h8'], c: C.purple, bg: BG.deep },
  'hw-ups': { d: ['M8 5h16v22H8z', 'M13 17l4-7v5h3l-4 7v-5z'], c: C.warn, bg: BG.deep },
  'hw-lambda': { d: ['M8 26l6-16h4l6 16', 'M11 26l4-10', 'M8 6h16'], c: C.cyan, bg: BG.deep },
  'hw-tpu': { d: ['M8 8h16v16H8z', 'M12 12h8v8h-8z', 'M12 4v4M20 4v4M12 24v4M20 24v4M4 12h4M4 20h4M24 12h4M24 20h4'], c: C.pink, bg: BG.deep },
  // жильё
  'ho-coworking': { d: ['M4 26h24', 'M6 26V14h20v12', 'M10 18h4v8h-4zM18 18h4v8h-4z', 'M12 14V9l4-3 4 3v5'], c: C.cyan, bg: BG.teal },
  'ho-hostel': { d: ['M5 27V9h22v18', 'M9 13h4v4H9zM19 13h4v4h-4zM9 20h4v7H9zM19 20h4v4h-4z', 'M3 9l13-5 13 5'], c: C.slate, bg: BG.teal },
  'ho-flat': { d: ['M4 15l12-9 12 9', 'M7 13v13h18V13', 'M13 26v-8h6v8'], c: C.green, bg: BG.teal },
  'ho-loft': { d: ['M4 27h24', 'M6 27V11l10-6 10 6v16', 'M10 15h4v5h-4zM18 15h4v5h-4zM13 27v-6h6v6'], c: C.purple, bg: BG.teal },
  'ho-villa': { d: ['M3 26c4-2 8-2 13 0s9 2 13 0', 'M6 22V13l10-7 10 7v9', 'M13 22v-6h6v6', 'M23 4c-2 2-2 6 0 8'], c: C.warn, bg: BG.teal },
  'ho-campus': { d: ['M3 27h26', 'M5 27V12h8v15M13 27V6h6v21M19 27V14h8v13', 'M8 16h2M8 20h2M15 10h2M15 15h2M15 20h2M22 18h2M22 22h2'], c: C.cyan, bg: BG.teal },
  // образ
  'st-hoodie': { d: ['M11 7a5 5 0 0 1 10 0l5 3-2 6-3-1v11H11V15l-3 1-2-6z', 'M13 7c0 3 1 4 3 4s3-1 3-4'], c: C.cyan, bg: BG.plum },
  'st-cap': { d: ['M6 18a10 9 0 0 1 20 0z', 'M6 18h20c3 0 4 1 4 2H4c0-1 1-2 2-2z', 'M16 9v-3'], c: C.purple, bg: BG.plum },
  'st-merch': { d: ['M12 6l-6 3 2 5 3-1v13h10V13l3 1 2-5-6-3', 'M12 6c0 2 2 3 4 3s4-1 4-3', 'M13 16h6v5h-6z'], c: C.green, bg: BG.plum },
  'st-chair': { d: ['M9 5h14v13H9z', 'M6 18h20v3H6z', 'M16 21v6M11 27h10'], c: C.cyan, bg: BG.plum },
  'st-glasses': { d: ['M4 16a5 5 0 1 0 10 0 5 5 0 0 0-10 0zM18 16a5 5 0 1 0 10 0 5 5 0 0 0-10 0z', 'M14 16h4M4 14l-2-2M28 14l2-2'], c: C.warn, bg: BG.plum },
  'st-watch': { d: ['M10 8h12v16H10z', 'M12 4h8v4h-8zM12 24h8v4h-8z', 'M16 12v4l3 2'], c: C.purple, bg: BG.plum },
  // заказы
  'or-landing': { d: ['M4 6h24v20H4z', 'M4 11h24', 'M8 17h10v4H8z'], c: C.cyan, bg: BG.blue },
  'or-bugfix': { d: ['M16 9a5 5 0 0 1 5 5v5a5 5 0 0 1-10 0v-5a5 5 0 0 1 5-5z', 'M11 15H6M26 15h-5M8 24l3-3M24 24l-3-3', 'M13 6l3 3 3-3'], c: C.red, bg: BG.blue },
  'or-parser': { d: ['M5 6h22v20H5z', 'M5 12h22M12 12v14', 'M8 9h.1'], c: C.green, bg: BG.blue },
  'or-tgbot': { d: ['M27 6L5 15l7 3 3 7 4-5 6 3z', 'M12 18l15-12'], c: C.cyan, bg: BG.blue },
  'or-crm': { d: ['M6 5h20v22H6z', 'M10 10h12M10 15h12M10 20h7', 'M4 8h4M4 16h4M4 24h4'], c: C.purple, bg: BG.blue },
  'or-mvp': { d: ['M16 4c5 4 7 10 5 17l-5 5-5-5c-2-7 0-13 5-17z', 'M16 13a2 2 0 1 0 0 .1', 'M9 20l-4 4h6M23 20l4 4h-6'], c: C.warn, bg: BG.blue },
  'or-integration': { d: ['M5 12a4 4 0 0 1 4-4h5v8H9a4 4 0 0 1-4-4zM27 20a4 4 0 0 1-4 4h-5v-8h5a4 4 0 0 1 4 4z', 'M14 12h4v8h-4z'], c: C.green, bg: BG.blue },
  'or-rag': { d: ['M6 6h12v20H6z', 'M9 11h6M9 15h6M9 19h4', 'M21 17a4 4 0 1 0 0 .1', 'M24 20l4 4'], c: C.warn, bg: BG.blue },
  'or-agent': { d: ['M8 11h16v12H8z', 'M12 16h.1M20 16h.1', 'M16 5v6', 'M5 15v4M27 15v4', 'M12 23v4h8v-4'], c: C.purple, bg: BG.blue },
  'or-audit': { d: ['M8 5h16v22H8z', 'M12 11h8M12 15h8', 'M14 22l2 2 4-4'], c: C.cyan, bg: BG.blue },
  // продукты
  'pr-template': { d: ['M5 6h22v20H5z', 'M5 11h22M11 11v15', 'M15 16h8M15 20h6'], c: C.cyan, bg: BG.deep },
  'pr-plugin': { d: ['M10 12V7M22 12V7', 'M7 12h18v6a9 9 0 0 1-18 0z', 'M16 27v-6'], c: C.green, bg: BG.deep },
  'pr-bot': { d: ['M27 6L5 15l7 3 3 7 4-5 6 3z', 'M12 18l15-12', 'M22 24a3 3 0 1 0 0 .1'], c: C.cyan, bg: BG.deep },
  'pr-saas': { d: ['M9 22a5 5 0 0 1 0-10 7 7 0 0 1 13-1 5 5 0 0 1 1 11z', 'M12 26h8M16 22v4'], c: C.purple, bg: BG.deep },
  'pr-course': { d: ['M4 10l12-5 12 5-12 5z', 'M8 12v7c0 2 4 4 8 4s8-2 8-4v-7', 'M28 10v8'], c: C.warn, bg: BG.deep },
  'pr-neuro': { d: ['M8 16a8 8 0 1 1 16 0 8 8 0 0 1-16 0z', 'M16 8v16M8 16h16', 'M10 10l12 12M22 10L10 22'], c: C.pink, bg: BG.deep },
  'pr-platform': { d: ['M4 20l12 6 12-6', 'M4 15l12 6 12-6', 'M4 10l12-6 12 6-12 6z'], c: C.cyan, bg: BG.deep },
  // события
  'ev-api-down': { d: ['M9 22a5 5 0 0 1 0-10 7 7 0 0 1 13-1 5 5 0 0 1 1 11', 'M4 4l24 24'], c: C.red, bg: BG.rose },
  'ev-client-gone': { d: ['M16 14a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M7 26c1-5 4-8 9-8s8 3 9 8', 'M22 8l6 6M28 8l-6 6'], c: C.red, bg: BG.rose },
  'ev-hackathon': { d: ['M16 4l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z'], c: C.warn, bg: BG.amber },
  'ev-viral': { d: ['M6 24c8 2 14-2 18-10', 'M18 12l6 2 2-6', 'M6 8h6M6 13h4'], c: C.green, bg: BG.teal },
  'ev-gpu-bill': { d: ['M8 4h16v24l-4-3-4 3-4-3-4 3z', 'M12 10h8M12 15h8M12 20h5'], c: C.warn, bg: BG.amber },
  'ev-review': { d: ['M5 6h22v14H5z', 'M11 20l-4 6v-6', 'M9 11h14M9 15h9'], c: C.cyan, bg: BG.blue },
  'ev-coffee': { d: ['M6 12h16v8a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z', 'M22 14h2a3 3 0 0 1 0 6h-2', 'M10 4c-1 2 1 3 0 5M15 4c-1 2 1 3 0 5'], c: C.warn, bg: BG.amber },
  'ev-bug-prod': { d: ['M16 10a5 5 0 0 1 5 5v5a5 5 0 0 1-10 0v-5a5 5 0 0 1 5-5z', 'M11 15H6M26 15h-5M8 24l3-3M24 24l-3-3', 'M4 4l4 4M28 4l-4 4'], c: C.red, bg: BG.rose },
  'ev-copy': { d: ['M6 6h14v14H6z', 'M12 12h14v14H12z'], c: C.purple, bg: BG.plum },
  'ev-offer': { d: ['M4 10h24v16H4z', 'M11 10V6h10v4', 'M4 17h24', 'M14 17v3h4v-3'], c: C.cyan, bg: BG.blue },
  'ev-troll': { d: ['M6 8h20v12H6z', 'M12 20l-4 6', 'M11 13h.1M16 13h.1M21 13h.1'], c: C.red, bg: BG.rose },
  'ev-idea': { d: ['M11 20a7 7 0 1 1 10 0v3H11z', 'M12 26h8', 'M16 3v2M5 12h2M25 12h2'], c: C.warn, bg: BG.amber },
  'ev-leak': { d: ['M20 6a6 6 0 0 0-6 6c0 1 0 2 .5 3L5 24v3h3v-3h3v-3h3l1.5-1.5c1 .5 2 .5 3 .5a6 6 0 0 0 0-12z', 'M21 11h.1', 'M24 22l4 4M28 22l-4 4'], c: C.red, bg: BG.rose },
  'ev-hallucination': { d: ['M6 8h20v14H6z', 'M11 22l-3 5', 'M11 13h10M11 17h6', 'M23 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1z'], c: C.purple, bg: BG.plum },
  // ачивки
  'ac-code': { d: 'M11 10l-6 6 6 6M21 10l6 6-6 6M18 7l-4 18', c: C.green, bg: BG.blue },
  'ac-check': { d: ['M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24z', 'M10 16l4 4 8-8'], c: C.green, bg: BG.blue },
  'ac-fire': { d: 'M16 4c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4 0-7 1-10z', c: C.warn, bg: BG.amber },
  'ac-book': { d: ['M6 6h9a3 3 0 0 1 3 3v17a3 3 0 0 0-3-3H6z', 'M26 6h-9a3 3 0 0 0-3 3v17a3 3 0 0 1 3-3h9z'], c: C.cyan, bg: BG.blue },
  'ac-medal': { d: ['M16 27a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M11 14L7 4h6l3 6 3-6h6l-4 10'], c: C.warn, bg: BG.amber },
  'ac-trophy': { d: ['M10 5h12v8a6 6 0 0 1-12 0z', 'M10 8H5a4 4 0 0 0 5 5M22 8h5a4 4 0 0 1-5 5', 'M13 27h6M16 19v8'], c: C.warn, bg: BG.amber },
  'ac-bug': { d: ['M16 10a5 5 0 0 1 5 5v5a5 5 0 0 1-10 0v-5a5 5 0 0 1 5-5z', 'M11 15H6M26 15h-5M8 24l3-3M24 24l-3-3'], c: C.red, bg: BG.rose },
  'ac-rocket': { d: ['M16 4c5 4 7 10 5 17l-5 5-5-5c-2-7 0-13 5-17z', 'M9 20l-4 4h6M23 20l4 4h-6'], c: C.cyan, bg: BG.blue },
  'ac-money': { d: ['M4 8h24v16H4z', 'M16 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M8 12h.1M24 20h.1'], c: C.green, bg: BG.teal },
  'ac-star': { d: 'M16 4l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z', c: C.warn, bg: BG.amber },
  'ac-skull': { d: ['M16 4a10 9 0 0 0-6 16v5h12v-5a10 9 0 0 0-6-16z', 'M12 14h.1M20 14h.1', 'M14 25v3M18 25v3'], c: C.slate, bg: BG.rose },
  'ac-dice': { d: ['M6 6h20v20H6z', 'M11 11h.1M21 11h.1M16 16h.1M11 21h.1M21 21h.1'], c: C.purple, bg: BG.plum },
  'ac-clock': { d: ['M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24z', 'M16 9v7l5 3'], c: C.cyan, bg: BG.blue },
  'ac-target': { d: ['M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24z', 'M16 22a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M16 17a1 1 0 1 0 0-2'], c: C.red, bg: BG.rose },
  'ac-heart': { d: 'M16 27S4 19 4 11a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 8-12 16-12 16z', c: C.pink, bg: BG.rose },
  'ac-spark': { d: ['M16 3l3 9 9 3-9 3-3 9-3-9-9-3 9-3z', 'M25 22l1 3 3 1-3 1-1 3-1-3-3-1 3-1z'], c: C.warn, bg: BG.amber },
  // ui
  'ui-code': { d: 'M11 10l-6 6 6 6M21 10l6 6-6 6', c: C.green, bg: BG.blue },
  'ui-orders': { d: ['M8 5h16v22H8z', 'M12 11h8M12 16h8M12 21h5'], c: C.cyan, bg: BG.blue },
  'ui-products': { d: ['M16 4l12 6-12 6L4 10z', 'M4 16l12 6 12-6M4 22l12 6 12-6'], c: C.purple, bg: BG.blue },
  'ui-bank': { d: ['M4 12l12-7 12 7z', 'M7 12v10M13 12v10M19 12v10M25 12v10', 'M4 26h24'], c: C.warn, bg: BG.blue },
  'ui-profile': { d: ['M16 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10z', 'M6 27c1-6 5-9 10-9s9 3 10 9'], c: C.slate, bg: BG.blue },
  'ui-check': { d: ['M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24z', 'M10 16l4 4 8-8'], c: C.green, bg: BG.teal },
  'ui-cross': { d: ['M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24z', 'M11 11l10 10M21 11L11 21'], c: C.red, bg: BG.rose },
  'ui-clock': { d: ['M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24z', 'M16 9v7l5 3'], c: C.cyan, bg: BG.blue },
  'ui-energy': { d: 'M18 3L7 18h8l-1 11 11-15h-8z', c: C.green, bg: BG.teal, fill: true },
  'ui-focus': { d: ['M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24z', 'M16 22a6 6 0 1 0 0-12 6 6 0 0 0 0 12z'], c: C.cyan, bg: BG.blue },
  'ui-mood': { d: ['M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24z', 'M11 13h.1M21 13h.1', 'M10 19c2 3 10 3 12 0'], c: C.warn, bg: BG.amber },
  'ui-gpu': { d: 'M18 3L7 18h8l-1 11 11-15h-8z', c: C.warn, bg: BG.amber, fill: true },
  'ui-token': { d: ['M16 4l12 12-12 12L4 16z', 'M16 10l6 6-6 6-6-6z'], c: C.green, bg: BG.teal },
  'ui-star': { d: 'M16 4l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z', c: C.warn, bg: BG.amber, fill: true },
  'ui-info': { d: ['M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24z', 'M16 14v8M16 10h.1'], c: C.cyan, bg: BG.blue },
  'ui-warning': { d: ['M16 5l12 21H4z', 'M16 13v6M16 22h.1'], c: C.warn, bg: BG.amber },
  'ui-reset': { d: ['M6 16a10 10 0 1 0 3-7', 'M6 5v5h5'], c: C.slate, bg: BG.blue },
  'ui-lock': { d: ['M8 14h16v13H8z', 'M11 14v-4a5 5 0 0 1 10 0v4'], c: C.slate, bg: BG.blue },
  'ui-dice': { d: ['M6 6h20v20H6z', 'M11 11h.1M21 11h.1M16 16h.1M11 21h.1M21 21h.1'], c: C.purple, bg: BG.plum },
  'ui-empty': { d: ['M6 10h20v14H6z', 'M6 14h20'], c: C.slate, bg: BG.blue },
};

export const hasIcon = (id: string) => id in G;

export const Icon = memo(function Icon({ id, size = 48, radius, className, style }: { id?: string; size?: number; radius?: number; className?: string; style?: React.CSSProperties }) {
  const g = (id && G[id]) || G['ui-empty'];
  const paths = Array.isArray(g.d) ? g.d : [g.d];
  const r = radius ?? Math.round(size * 0.28);
  const sw = size >= 40 ? 2.2 : 2.5;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true"
      style={{ width: size, height: size, flex: `0 0 ${size}px`, display: 'block', ...style }}>
      <rect width="32" height="32" rx={(r / size) * 32} fill={g.bg} />
      <rect x="0.5" y="0.5" width="31" height="31" rx={(r / size) * 32} fill="none" stroke="rgba(255,255,255,0.06)" />
      {paths.map((d, i) => (
        <path key={i} d={d} fill={g.fill ? g.c : 'none'} stroke={g.c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
});
