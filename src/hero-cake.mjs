// Bolo em SVG que "monta" camada por camada conforme o scroll (data-r = faixa de progresso "início,fim").
const SP = '#D8A25E', SPT = '#E6BC82', CR = '#F4E7CF', CRT = '#FBF3E2', ST = '#E5456B', LN = '#5B473C';

const fatia = (id, yTop, h, fill, top, r) => `<g class="cake-part" data-r="${r}" id="${id}">
  <path d="M110 ${yTop} v${h} a100 20 0 0 0 200 0 v-${h}z" fill="${fill}"/>
  <path d="M110 ${yTop} v${h} a100 20 0 0 0 200 0" fill="none" stroke="#00000022" stroke-width="1"/>
  <ellipse cx="210" cy="${yTop}" rx="100" ry="20" fill="${top}"/></g>`;

const morango = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M0 -14c-10 0-16 6-16 16 0 11 9 20 16 24 7-4 16-13 16-24 0-10-6-16-16-16z" fill="${ST}"/>
  <path d="M-8 -14c3-5 6-6 8-3 2-3 5-2 8 3-5-1-11-1-16 0z" fill="#6E9A55"/>
  <g fill="#E8B54A"><circle cx="-6" cy="0" r="1.4"/><circle cx="3" cy="-3" r="1.4"/><circle cx="7" cy="5" r="1.4"/><circle cx="-2" cy="9" r="1.4"/><circle cx="-8" cy="11" r="1.2"/></g></g>`;

export function heroCakeSvg() {
  return `<svg class="hero-cake" id="hero-cake" viewBox="0 0 440 400" role="img" aria-label="Ilustração de um bolo sendo montado: massa, creme e morangos">
  <defs><pattern id="grade" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#ffffff" stroke-opacity=".05"/></pattern></defs>
  <rect width="440" height="400" fill="url(#grade)"/>
  <ellipse cx="210" cy="322" rx="160" ry="28" fill="#2A1F1A" stroke="${LN}"/>
  <ellipse cx="210" cy="318" rx="136" ry="22" fill="#33261F" stroke="${LN}" stroke-opacity=".6"/>
  ${fatia('l1', 266, 44, SP, SPT, '0.05,0.22')}
  ${fatia('l2', 256, 10, CR, CRT, '0.2,0.34')}
  ${fatia('l3', 212, 44, SP, SPT, '0.32,0.46')}
  ${fatia('l4', 202, 10, CR, CRT, '0.44,0.56')}
  ${fatia('l5', 158, 44, SP, SPT, '0.54,0.68')}
  ${fatia('l6', 146, 12, CR, CRT, '0.66,0.78')}
  <g class="cake-part" data-r="0.76,0.92" id="l7">${morango(166, 136, 1)}${morango(210, 126, 1.1)}${morango(254, 136, 1)}${morango(188, 146, .85)}${morango(234, 147, .85)}</g>
  <g class="cake-part cota" data-r="0.88,1" id="cota">
    <path d="M110 352h200M110 346v12M310 346v12" stroke="#E8B54A" stroke-width="1.4" fill="none"/>
    <text x="210" y="376" text-anchor="middle" class="svg-mono">Ø 20 cm</text>
    <path d="M338 118v192M332 118h12M332 310h12" stroke="#E8B54A" stroke-width="1.4" fill="none"/>
    <text x="352" y="218" class="svg-mono" transform="rotate(90 352 218)" text-anchor="middle">12 cm</text>
    <path d="M286 138 L370 74" stroke="#F4EBDD" stroke-opacity=".5" stroke-width="1" fill="none"/>
    <text x="372" y="68" class="svg-mono" text-anchor="end">serve 15</text>
  </g>
  <g class="cake-labels svg-mono">
    <text x="6" y="298" class="lab" data-lab="1">01 MASSA</text><text x="6" y="196" class="lab" data-lab="2">02 CREME</text><text x="6" y="130" class="lab" data-lab="3">03 MORANGOS</text>
    <path d="M98 294h10M98 192h10M98 126h10" stroke="#A8998C" stroke-opacity=".6" fill="none"/>
  </g>
</svg>`;
}
