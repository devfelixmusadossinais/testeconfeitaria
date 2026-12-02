// Marca "Minha Doceria": selo recortado + fatia de bolo com cobertura escorrendo + cereja.
// A animação (só na logo) vive em styles.css (.logo-anim.play). O estado base já é o final, então sem JS/animação a marca aparece completa.
const CH = '#4A2A1E', BERRY = '#E5456B', BERRY_D = '#C42F55', CREAM = '#FFF6EC', PINK = '#FFD3DE', GOLD = '#E8B54A';

function scallops() {
  const n = 18, R = 80, r = 13;
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    s += `<circle cx="${(100 + Math.cos(a) * R).toFixed(2)}" cy="${(100 + Math.sin(a) * R).toFixed(2)}" r="${r}"/>`;
  }
  return s;
}

export function markSvg({ cls = '', titulo = 'Minha Doceria' } = {}) {
  return `<svg class="mark ${cls}" viewBox="0 0 200 200" role="img" aria-label="${titulo}" xmlns="http://www.w3.org/2000/svg">
  <g class="badge" fill="${PINK}"><circle cx="100" cy="100" r="80"/>${scallops()}</g>
  <circle class="ring" cx="100" cy="100" r="66" fill="none" stroke="${BERRY}" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round"/>
  <g class="slice" stroke-linejoin="round" stroke-linecap="round">
    <path class="fl l1" fill="${CH}" d="M58 128H142V140Q142 146 136 146H64Q58 146 58 140Z"/>
    <path class="fl l2" fill="${CREAM}" d="M58 116H142V128H58Z"/>
    <path class="fl l3" fill="#8A5A3F" d="M58 104H142V116H58Z"/>
    <path class="st" pathLength="1" fill="none" stroke="${CH}" stroke-width="3" d="M58 104V140Q58 146 64 146H136Q142 146 142 140V104"/>
    <path class="st" pathLength="1" fill="none" stroke="${CH}" stroke-width="2.4" d="M58 116H142M58 128H142"/>
    <path class="fl icing" fill="${BERRY}" d="M54 104Q54 88 70 88H130Q146 88 146 104Q146 106 144 106Q142 106 142 104Q140 118 136 118Q132 118 130 106Q128 104 120 104Q114 104 112 108Q110 124 104 124Q98 124 96 108Q94 104 88 104Q82 104 80 112Q78 126 72 126Q66 126 64 112Q62 106 58 106Q54 106 54 104Z"/>
  </g>
  <g class="cherry"><path d="M101 80Q104 66 116 62" fill="none" stroke="#5E7F3F" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="86" r="10" fill="${BERRY_D}"/><circle cx="96.500" cy="82.500" r="2.800" fill="#fff" opacity=".55"/></g>
  <g class="sprk" fill="${GOLD}"><circle cx="42" cy="60" r="3"/><circle cx="160" cy="52" r="2.600"/><circle cx="168" cy="140" r="3"/><circle cx="34" cy="132" r="2.400"/></g>
</svg>`;
}

// Lockup: marca + nome. "Minha" em script, "Doceria" em serifa suave (letras separadas para animar).
export function logoHtml({ cls = '', anim = false } = {}) {
  const letras = 'Doceria'.split('').map((l, i) => `<span style="--i:${i}">${l}</span>`).join('');
  return `<span class="logo-lockup ${cls}${anim ? ' logo-anim' : ''}">${markSvg()}<span class="wordmark" aria-hidden="true"><span class="w-minha">Minha</span><span class="w-doceria">${letras}</span></span><span class="sr">Minha Doceria</span></span>`;
}

// SVG autônomo (arquivo para entregar ao cliente): só a marca, sem dependência de fonte.
export function markFile() {
  return markSvg({ titulo: 'Minha Doceria' }).replace('<svg ', '<svg width="512" height="512" ');
}
