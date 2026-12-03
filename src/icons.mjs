// Conjunto único de ícones de linha: viewBox 24, traço 1.6, currentColor, pontas arredondadas.
const P = {
  cart: '<path d="M3 4h2.2l2 11h10.4l1.9-8H6"/><circle cx="9" cy="19.2" r="1.3"/><circle cx="17" cy="19.2" r="1.3"/>',
  cube: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  ar: '<path d="M4 8V6.5A2.5 2.5 0 0 1 6.5 4H8M16 4h1.5A2.5 2.5 0 0 1 20 6.5V8M20 16v1.5a2.5 2.5 0 0 1-2.5 2.5H16M8 20H6.5A2.5 2.5 0 0 1 4 17.5V16"/><path d="M12 8.5 8.5 10.4v3.2L12 15.5l3.5-1.9v-3.2z"/>',
  ruler: '<rect x="3" y="8" width="18" height="8" rx="1.5"/><path d="M7 8v3M11 8v4M15 8v3M19 8v2"/>',
  pix: '<path d="M12 3.2 20.8 12 12 20.8 3.2 12z"/><path d="M8.2 12 12 8.2l3.8 3.8L12 15.8z"/>',
  truck: '<path d="M2.5 6.5h11v9h-11z"/><path d="M13.5 9.5h4l3 3v3h-7"/><circle cx="7" cy="17.2" r="1.7"/><circle cx="17" cy="17.2" r="1.7"/>',
  store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/>',
  whatsapp: '<path d="M4 20l1.3-4.2A8 8 0 1 1 8.2 18.7z"/><path d="M9.2 8.8c.2 2.6 3.2 5.6 5.8 5.8l1.2-1.3-2-1-.9.8c-.9-.4-1.9-1.4-2.3-2.3l.8-.9-1-2z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.500 4.500L19 7.500"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowl: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  calendar: '<rect x="4" y="5.500" width="16" height="14.500" rx="2"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
  cake: '<path d="M4 20h16v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c2 1.500 4 1.500 6 0s4-1.500 6 0 3 1 4 0M12 12V8.500M12 6.500c-1-1 0-2.500 0-3 .500.500 1.500 2 0 3z"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.500"/><path d="M3 9h18v3H3zM12 9v11M12 9c-3 0-4.500-1-4.500-2.500S9.500 4 12 9zM12 9c3 0 4.500-1 4.500-2.500S14.500 4 12 9z"/>',
  candle: '<rect x="9" y="10" width="6" height="10" rx="1"/><path d="M12 10V8M12 6.500c-1.300-1.200-.700-3 0-3.500.800.600 1.300 2.300 0 3.500z"/>',
  card: '<rect x="3.500" y="6" width="17" height="12" rx="2"/><path d="m4 7.500 8 6 8-6"/>',
  layers: '<path d="m12 4 8.500 4.500L12 13 3.500 8.500z"/><path d="m3.500 12.500 8.500 4.500 8.500-4.500M3.500 16.500 12 21l8.500-4.500"/>',
  info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.100"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.500-5.800M20 4v4.500h-4.500"/>',
  strawberry: '<path d="M12 8c-4.500 0-7 2.200-7 5.200C5 17.500 9 21 12 21s7-3.500 7-7.800C19 10.200 16.500 8 12 8z"/><path d="M12 8c-1.200-1.500-3-2-4.500-1.500M12 8c1.200-1.500 3-2 4.500-1.500M12 8V5M10 12v.100M14 12v.100M12 15v.100M9.500 15.500v.100M14.500 15.500v.100"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  cookie: '<path d="M20 12a8 8 0 1 1-8-8 3 3 0 0 0 3 3 3 3 0 0 0 3 3 2 2 0 0 0 2 2z"/><path d="M9 10v.100M8.500 15v.100M13.500 14.500v.100M15.500 17v.100"/>',
  box: '<path d="M4 8 12 4l8 4v8l-8 4-8-4z"/><path d="m4 8 8 4 8-4M12 12v8"/>',
  pin: '<path d="M12 21s6.500-5.500 6.500-11A6.500 6.500 0 0 0 5.500 10c0 5.500 6.500 11 6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
  user: '<circle cx="12" cy="8.500" r="3.800"/><path d="M4.500 20c.800-4 3.500-6 7.500-6s6.700 2 7.500 6"/>',
  tag: '<path d="M3.500 12.500V4.500h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.300"/>',
  egg: '<path d="M12 3.500c-3.800 0-6.500 5.500-6.500 10a6.500 6.500 0 0 0 13 0c0-4.500-2.700-10-6.500-10z"/><path d="M6 13.500q2.500-2 4-.5t4-.5 4 .5"/>',
  pie: '<path d="M3.500 19h17l-2.500-9H6z"/><path d="M6 10c0-3.500 2.700-6 6-6s6 2.500 6 6M9.500 10l1 9M14.500 10l-1 9"/>',
  home: '<path d="M4 11 12 4l8 7M6 9.500V20h12V9.500M10 20v-5h4v5"/>',
  chart: '<path d="M4 20V4M4 20h16M8 16v-5M12.500 16V8M17 16v-8"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10 11v6M14 11v6"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  lock: '<rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M10.500 18h3"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M6 11H5.500A1.500 1.500 0 0 0 4 12.500v6A1.500 1.500 0 0 0 5.500 20h13a1.500 1.500 0 0 0 1.500-1.500v-6a1.500 1.500 0 0 0-1.500-1.500H18"/>',
  dots: '<circle cx="12" cy="5.500" r="1.400"/><circle cx="12" cy="12" r="1.400"/><circle cx="12" cy="18.500" r="1.400"/>',
  camera: '<path d="M4 8.500h3L8.500 6h7L17 8.500h3V19H4z"/><circle cx="12" cy="13.500" r="3.200"/>',
};

export const iconNames = Object.keys(P);

export function spriteSvg() {
  const sym = Object.entries(P).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${sym}</defs></svg>`;
}

export const icon = (name, cls = '') =>
  `<svg class="ic ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
