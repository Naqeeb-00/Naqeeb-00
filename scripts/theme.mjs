// Shared "Aurora" theme for every SVG in this profile.
export const T = {
  bg: '#0B1020',
  card: '#121A33',
  border: '#243056',
  text: '#E6EAFF',
  muted: '#8B95C9',
  dim: '#5A6496',
  a: '#22D3EE', // cyan
  b: '#A78BFA', // violet
  c: '#F472B6', // pink
  gold: '#FFD166',
  sans: "'Segoe UI', Ubuntu, 'Helvetica Neue', Helvetica, Arial, sans-serif",
  mono: "'JetBrains Mono', 'Cascadia Code', Consolas, 'Liberation Mono', monospace",
};

export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const fmt = (n) => {
  n = Number(n) || 0;
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
  return n.toLocaleString('en-US');
};

// Gradient + glow defs every file can reuse.
export const defs = (id = 'g') => `
  <linearGradient id="${id}-grad" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${T.a}"/>
    <stop offset="0.5" stop-color="${T.b}"/>
    <stop offset="1" stop-color="${T.c}"/>
  </linearGradient>
  <filter id="${id}-glow" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation="4" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;

export const svgOpen = (w, h, title, extraDefs = '', style = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<defs>${defs()}${extraDefs}</defs>
<style>
  .t{font-family:${T.sans};fill:${T.text}}
  .m{font-family:${T.mono}}
  .mu{fill:${T.muted}}
  .up{animation:up .7s ease-out backwards}
  @keyframes up{from{transform:translateY(6px)}to{transform:none}}
  @media (prefers-reduced-motion: reduce){*{animation:none!important}}
  ${style}
</style>`;
