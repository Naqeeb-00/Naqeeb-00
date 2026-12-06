#!/usr/bin/env node
// Builds the static animated SVGs in assets/ from the config below.
// Run after editing:  npm install  &&  npm run build:assets
import fs from 'node:fs';
import * as si from 'simple-icons';
import { T, esc, svgOpen } from './theme.mjs';

// ------------------------------------------------------------------ config
const CONFIG = {
  name: 'Naqeeb Ur Rehman',
  greeting: "Hi there, I'm",
  title: 'Software Engineer · Cybersecurity',
  roles: ['threat detection', 'SOC automation', 'web application security', 'Python security tooling'],

  stack: {
    build: ['Python', 'C++', 'Bash', 'FastAPI', 'PostgreSQL'],
    platforms: ['Kali Linux', 'Linux', 'Docker', 'Git', 'VirtualBox'],
  },
  arsenal: [
    ['Recon', ['Nmap', 'Wireshark', 'Shodan', 'Amass', 'theHarvester']],
    ['Exploit', ['Burp Suite', 'Metasploit', 'SQLMap', 'OWASP ZAP', 'Hydra']],
    ['Detect', ['Splunk', 'Wazuh', 'Elastic SIEM', 'Sigma', 'Suricata']],
    ['Respond', ['MITRE ATT&CK', 'YARA', 'TheHive', 'Velociraptor', 'CyberChef']],
  ],

  operations: [
    ['Offensive security', ['OWASP Top 10 web app testing,', 'recon and vulnerability assessment'], '#FB7185', 'target'],
    ['Defensive security', ['SIEM detection rules, log analysis,', 'threats mapped to MITRE ATT&CK'], T.a, 'shield'],
    ['Secure development', ['Secure APIs and Python tooling', 'that make analysts faster'], T.b, 'code'],
  ],

  projects: [
    { file: 'project-wardex.svg', name: 'Wardex', desc: ['Agentic AI SOC analyst: SIEM + SOAR', 'that triages alerts and automates response'], tag: 'Final year project', color: T.a },
    { file: 'project-services.svg', name: 'services-website', desc: ['Website for my Nexrovo services:', 'what I offer and how to reach me'], tag: 'Client work', color: T.c },
  ],
};

// Map display names to simple-icons slugs (only where a logo exists).
const ICONS = {
  Python: 'python', 'C++': 'cplusplus', Bash: 'gnubash', FastAPI: 'fastapi', PostgreSQL: 'postgresql',
  'Kali Linux': 'kalilinux', Linux: 'linux', Docker: 'docker', Git: 'git', VirtualBox: 'virtualbox',
  Wireshark: 'wireshark', 'Burp Suite': 'burpsuite', Metasploit: 'metasploit', 'OWASP ZAP': 'owasp',
  'Elastic SIEM': 'elastic',
};

const icon = (name) => {
  const slug = ICONS[name];
  if (!slug) return null;
  const key = 'si' + slug[0].toUpperCase() + slug.slice(1);
  const i = si[key];
  if (!i) return null;
  // Very dark brand colors would vanish on the dark background.
  const h = parseInt(i.hex, 16);
  const lum = (0.299 * (h >> 16) + 0.587 * ((h >> 8) & 255) + 0.114 * (h & 255)) / 255;
  return { path: i.path, color: lum < 0.35 ? T.text : '#' + i.hex };
};

const out = (f, s) => { fs.mkdirSync('assets', { recursive: true }); fs.writeFileSync(`assets/${f}`, s); console.log('wrote assets/' + f); };

// ------------------------------------------------------------------ hero
function hero() {
  const W = 840, H = 280, horizon = 196;
  // Perspective floor: horizontal lines slide toward the viewer and loop seamlessly.
  const M = 9, steps = 12, dur = 2.4;
  const ease = (u) => horizon + (H - horizon) * Math.pow(u, 2.2);
  const hLines = Array.from({ length: M }, (_, j) => {
    const vals = Array.from({ length: steps + 1 }, (_, k) => ease((j + k / steps) / M).toFixed(1)).join(';');
    return `<line x1="0" x2="${W}" stroke="${T.b}" stroke-opacity=".55" stroke-width="1">
      <animate attributeName="y1" values="${vals}" dur="${dur}s" repeatCount="indefinite"/>
      <animate attributeName="y2" values="${vals}" dur="${dur}s" repeatCount="indefinite"/></line>`;
  }).join('');
  const vp = 420;
  const vLines = Array.from({ length: 25 }, (_, i) => {
    const off = (i - 12);
    return `<line x1="${vp + off * 14}" y1="${horizon}" x2="${vp + off * 110}" y2="${H}" stroke="${T.a}" stroke-opacity=".45"/>`;
  }).join('');

  // Typing roles
  const roles = CONFIG.roles;
  const slot = 3.2, D = slot * roles.length, cw = 10.8, tx = 72, ty = 226;
  const kt = [], wv = [];
  roles.forEach((r, j) => {
    const w = (r.length * cw).toFixed(1), s = j * slot;
    kt.push(s, s + 1.1, s + 2.5, s + 2.9, s + slot - 0.0001);
    wv.push(0, w, w, 0, 0);
  });
  kt.push(D); wv.push(0);
  const keyTimes = kt.map((t) => (t / D).toFixed(4)).join(';');
  const widths = wv.join(';');
  const cursorX = wv.map((w) => (tx + Number(w) + 2).toFixed(1)).join(';');
  const roleTexts = roles.map((r, j) => {
    const vis = roles.map((_, k) => (k === j ? 1 : 0));
    return `<text x="${tx}" y="${ty}" class="m" font-size="18" fill="${T.a}" opacity="${j === 0 ? 1 : 0}">${esc(r)}
      <animate attributeName="opacity" values="${vis.join(';')};${vis[0]}" keyTimes="${roles.map((_, k) => (k / roles.length).toFixed(4)).join(';')};1" calcMode="discrete" dur="${D}s" repeatCount="indefinite"/></text>`;
  }).join('');

  const name = esc(CONFIG.name);
  return `${svgOpen(W, H, `${CONFIG.name}, ${CONFIG.title}`, `
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="38"/></filter>
    <linearGradient id="floorfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity="1"/></linearGradient>
    <mask id="floormask"><rect x="0" y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#floorfade)"/></mask>
    <clipPath id="card"><rect width="${W}" height="${H}" rx="18"/></clipPath>
    <clipPath id="typeclip"><rect x="${tx}" y="${ty - 20}" height="28" width="${wv[1]}">
      <animate attributeName="width" values="${widths}" keyTimes="${keyTimes}" dur="${D}s" repeatCount="indefinite"/></rect></clipPath>
    <linearGradient id="namegrad" gradientUnits="userSpaceOnUse" x1="48" y1="0" x2="560" y2="0" spreadMethod="repeat">
      <stop offset="0" stop-color="${T.a}"/><stop offset=".33" stop-color="${T.b}"/><stop offset=".66" stop-color="${T.c}"/><stop offset="1" stop-color="${T.a}"/>
      <animateTransform attributeName="gradientTransform" type="translate" values="-512 0;0 0" dur="6s" repeatCount="indefinite"/>
    </linearGradient>
    <radialGradient id="core"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${T.b}"/><stop offset="1" stop-color="${T.b}" stop-opacity="0"/></radialGradient>`, `
    .blob{animation:drift 14s ease-in-out infinite alternate}
    @keyframes drift{0%{transform:translate(0,0)}50%{transform:translate(40px,-20px)}100%{transform:translate(-30px,15px)}}
    .pulse{transform-box:fill-box;transform-origin:center;animation:pulse 3s ease-in-out infinite}
    @keyframes pulse{50%{transform:scale(1.15);opacity:.85}}
    .blink{animation:blink 1s steps(1) infinite}
    @keyframes blink{50%{opacity:0}}`)}
  <g clip-path="url(#card)">
    <rect width="${W}" height="${H}" fill="${T.bg}"/>
    <g filter="url(#blur)" opacity=".55">
      <circle class="blob" cx="150" cy="60" r="110" fill="${T.a}" opacity=".45"/>
      <circle class="blob" cx="560" cy="40" r="120" fill="${T.b}" opacity=".5" style="animation-delay:-5s"/>
      <circle class="blob" cx="760" cy="200" r="100" fill="${T.c}" opacity=".45" style="animation-delay:-9s"/>
    </g>
    <g mask="url(#floormask)">${vLines}${hLines}</g>
    <line x1="0" y1="${horizon}" x2="${W}" y2="${horizon}" stroke="url(#g-grad)" stroke-width="1.5" filter="url(#g-glow)"/>

    <!-- 3D orbit -->
    <g transform="translate(690,108)">
      <g filter="url(#g-glow)" fill="none" stroke-width="2">
        <ellipse rx="70" ry="70" stroke="${T.a}"><animate attributeName="rx" values="70;8;70" dur="5s" repeatCount="indefinite"/></ellipse>
        <g transform="rotate(60)"><ellipse rx="70" ry="22" stroke="${T.c}"><animate attributeName="ry" values="22;70;22" dur="6s" repeatCount="indefinite"/></ellipse></g>
        <g transform="rotate(-60)"><ellipse rx="70" ry="70" stroke="${T.b}"><animate attributeName="ry" values="70;14;70" dur="7s" repeatCount="indefinite"/></ellipse></g>
      </g>
      <circle r="38" fill="url(#core)" class="pulse" opacity=".9"/>
      <path d="M0 -20 L16 -13 V0 C16 10 9 17 0 21 C-9 17 -16 10 -16 0 V-13 Z" fill="${T.bg}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
      <path d="M-6 0 L-1 5 L7 -5" fill="none" stroke="${T.a}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle r="4" fill="${T.gold}" filter="url(#g-glow)">
        <animateMotion dur="5s" repeatCount="indefinite" path="M70 0 A70 26 0 1 1 -70 0 A70 26 0 1 1 70 0"/>
      </circle>
    </g>

    <text x="48" y="86" class="m" font-size="16" fill="${T.muted}">${esc(CONFIG.greeting)}</text>
    <text x="46" y="140" class="t" font-size="46" font-weight="700" fill="url(#namegrad)" style="fill:url(#namegrad)" filter="url(#g-glow)">${name}</text>
    <text x="48" y="176" class="t" font-size="18" fill="${T.text}">${esc(CONFIG.title)}</text>
    <text x="48" y="${ty}" class="m" font-size="18" fill="${T.c}">&gt;</text>
    <g clip-path="url(#typeclip)">${roleTexts}</g>
    <rect x="${(tx + Number(wv[1]) + 2).toFixed(1)}" y="${ty - 16}" width="10" height="20" fill="${T.a}" class="blink"><animate attributeName="x" values="${cursorX}" keyTimes="${keyTimes}" dur="${D}s" repeatCount="indefinite"/></rect>
  </g>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="${T.border}"/>
</svg>
`;
}

// ------------------------------------------------------------------ tech stack
function tile(name, x, y, k) {
  const ic = icon(name);
  const inner = ic
    ? `<g transform="translate(${x + 20},${y + 14}) scale(1.25)"><path d="${ic.path}" fill="${ic.color}"/></g>`
    : `<text x="${x + 35}" y="${y + 40}" text-anchor="middle" class="t" font-size="18" font-weight="700" fill="${T.a}">${esc(name.slice(0, 2))}</text>`;
  return `<g class="float" style="animation-delay:${(k * 0.25).toFixed(2)}s">
    <rect x="${x}" y="${y}" width="70" height="78" rx="12" fill="${T.bg}" stroke="${T.border}"/>
    ${inner}
    <text x="${x + 35}" y="${y + 66}" text-anchor="middle" class="t mu" font-size="11">${esc(name)}</text></g>`;
}
function techstack() {
  const W = 840;
  const panel = (title, items, x, color, k0) => `
    <rect x="${x}" y="14" width="402" height="132" rx="14" fill="${T.card}" stroke="${T.border}"/>
    <circle cx="${x + 22}" cy="36" r="4" fill="${color}" filter="url(#g-glow)"/>
    <text x="${x + 34}" y="40" class="t" font-size="13" font-weight="600" fill="${color}" style="fill:${color}">${title}</text>
    ${items.map((n, k) => tile(n, x + 16 + k * 75, 56, k0 + k)).join('')}`;

  // Arsenal across the kill chain
  const top = 168, colW = 198, gap = 8;
  const stageColors = ['#FB7185', T.gold, T.a, T.b];
  const cols = CONFIG.arsenal.map(([stage, tools], c) => {
    const x = 12 + c * (colW + gap), col = stageColors[c];
    const chips = tools.map((t, k) => {
      const ic = icon(t), y = top + 66 + k * 34;
      const mark = ic
        ? `<g transform="translate(${x + 18},${y + 5}) scale(.67)"><path d="${ic.path}" fill="${ic.color}"/></g>`
        : `<circle cx="${x + 26}" cy="${y + 13}" r="4" fill="${col}"/>`;
      return `<g class="up" style="animation-delay:${(0.2 + c * 0.15 + k * 0.06).toFixed(2)}s">
        <rect x="${x + 10}" y="${y}" width="${colW - 20}" height="26" rx="8" fill="${T.bg}" stroke="${T.border}"/>
        ${mark}<text x="${x + 44}" y="${y + 17}" class="t" font-size="12">${esc(t)}</text></g>`;
    }).join('');
    return `<rect x="${x}" y="${top}" width="${colW}" height="246" rx="14" fill="${T.card}" stroke="${T.border}"/>
      <text x="${x + 18}" y="${top + 26}" class="m" font-size="11" fill="${T.dim}">0${c + 1}</text>
      <text x="${x + 18}" y="${top + 46}" class="t" font-size="15" font-weight="700" fill="${col}" style="fill:${col}">${stage}</text>
      ${chips}`;
  }).join('');
  const lineY = top - 11;
  const H = top + 260;
  return `${svgOpen(W, H, 'Tech stack and security tools', '', `
    .float{animation:float 4s ease-in-out infinite}
    @keyframes float{50%{transform:translateY(-4px)}}`)}
  <rect width="${W}" height="${H}" rx="16" fill="${T.bg}"/>
  ${panel('Languages and frameworks', CONFIG.stack.build, 12, T.a, 0)}
  ${panel('Platforms and tools', CONFIG.stack.platforms, 426, T.c, 5)}
  ${cols}
  <line x1="30" y1="${lineY}" x2="${W - 30}" y2="${lineY}" stroke="${T.border}" stroke-dasharray="4 5"/>
  <circle r="5" cy="${lineY}" fill="${T.a}" filter="url(#g-glow)"><animate attributeName="cx" values="30;${W - 30}" dur="5s" repeatCount="indefinite"/>
    <animate attributeName="fill" values="#FB7185;${T.gold};${T.a};${T.b}" dur="5s" repeatCount="indefinite"/></circle>
</svg>
`;
}

// ------------------------------------------------------------------ operations
const OPS_ICONS = {
  target: '<circle r="13" fill="none" stroke-width="2"/><circle r="6" fill="none" stroke-width="2"/><path d="M0 -19V-9M0 9V19M-19 0H-9M9 0H19" stroke-width="2"/>',
  shield: '<path d="M0 -17 L14 -11 V0 C14 9 8 15 0 18 C-8 15 -14 9 -14 0 V-11 Z" fill="none" stroke-width="2" stroke-linejoin="round"/><path d="M-6 0 L-1 5 L7 -5" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  code: '<path d="M-8 -10 L-17 0 L-8 10 M8 -10 L17 0 L8 10 M3 -14 L-3 14" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
};
function operations() {
  const W = 840, H = 170, cw = 266, gap = 9;
  const per = 2 * (cw + 140) - 4;
  const cards = CONFIG.operations.map(([title, lines, col, ic], k) => {
    const x = 12 + k * (cw + gap);
    return `<g class="up" style="animation-delay:${k * 0.15}s">
      <rect x="${x}" y="12" width="${cw}" height="146" rx="14" fill="${T.card}" stroke="${T.border}"/>
      <rect x="${x}" y="12" width="${cw}" height="146" rx="14" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="90 ${per}" filter="url(#g-glow)">
        <animate attributeName="stroke-dashoffset" values="0;-${per + 90}" dur="${4 + k * 0.7}s" repeatCount="indefinite"/></rect>
      <circle cx="${x + 42}" cy="56" r="24" fill="${col}" fill-opacity=".12"/>
      <g transform="translate(${x + 42},56)" stroke="${col}">${OPS_ICONS[ic]}</g>
      <text x="${x + 78}" y="62" class="t" font-size="17" font-weight="700" fill="${col}" style="fill:${col}">${esc(title)}</text>
      ${lines.map((l, i) => `<text x="${x + 22}" y="${110 + i * 22}" class="t mu" font-size="13">${esc(l)}</text>`).join('')}
    </g>`;
  }).join('');
  return `${svgOpen(W, H, 'What I do: offensive security, defensive security, secure development')}
  ${cards}
</svg>
`;
}

// ------------------------------------------------------------------ projects
function project(p) {
  const W = 412, H = 140;
  return `${svgOpen(W, H, `${p.name}: ${p.desc.join(' ')}`, '', `
    .glow{animation:g 4s ease-in-out infinite}
    @keyframes g{50%{opacity:.25}}`)}
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${T.card}" stroke="${T.border}"/>
  <rect x="0" y="14" width="4" height="${H - 28}" rx="2" fill="${p.color}" filter="url(#g-glow)" class="glow"/>
  <g class="up">
    <text x="26" y="40" class="t" font-size="19" font-weight="700" fill="${p.color}" style="fill:${p.color}">${esc(p.name)}</text>
    ${p.desc.map((l, i) => `<text x="26" y="${70 + i * 20}" class="t mu" font-size="13">${esc(l)}</text>`).join('')}
    <rect x="26" y="${H - 30}" width="${p.tag.length * 7 + 22}" height="20" rx="10" fill="${p.color}" fill-opacity=".14"/>
    <text x="37" y="${H - 16}" class="t" font-size="11" fill="${p.color}" style="fill:${p.color}">${esc(p.tag)}</text>
    <g transform="translate(${W - 92},${H - 30})">
      <rect width="72" height="20" rx="10" fill="${T.bg}" stroke="${T.border}"/>
      <path d="M11 9v-2a4 4 0 0 1 8 0v2M10 9h10v7h-10z" fill="none" stroke="${T.muted}" stroke-width="1.4" stroke-linejoin="round"/>
      <text x="25" y="14" class="t mu" font-size="11">Private</text>
    </g>
  </g>
</svg>
`;
}

// ------------------------------------------------------------------ divider
function divider() {
  const W = 840, H = 24;
  return `${svgOpen(W, H, 'Section divider')}
  <line x1="20" y1="12" x2="${W - 20}" y2="12" stroke="url(#g-grad)" stroke-width="1.5" stroke-opacity=".5"/>
  <circle cy="12" r="3.5" fill="#fff" filter="url(#g-glow)"><animate attributeName="cx" values="20;${W - 20};20" dur="7s" repeatCount="indefinite"/></circle>
  <circle cx="${W / 2}" cy="12" r="3" fill="${T.b}"/>
</svg>
`;
}

out('hero.svg', hero());
out('techstack.svg', techstack());
out('operations.svg', operations());
for (const p of CONFIG.projects) out(p.file, project(p));
out('divider.svg', divider());
