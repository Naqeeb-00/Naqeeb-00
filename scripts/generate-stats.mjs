#!/usr/bin/env node
// Builds dashboard.svg and trophies.svg from the GitHub GraphQL API.
// Zero dependencies (Node 20+). Designed to NEVER fail the workflow:
// if anything goes wrong it keeps the last good files from PREV_DIR.
//
// Env:
//   GH_TOKEN    token for the API (secrets.STATS_TOKEN or GITHUB_TOKEN)
//   GH_USER     GitHub username
//   HAS_PAT     "true" when GH_TOKEN is your personal token (private repos count)
//   OUT_DIR     where to write (default: dist)
//   PREV_DIR    last published files, used as fallback (default: prev)
//   MOCK_FILE   optional JSON file to use instead of the API (for testing)
//   EXCLUDE_LANGS  comma-separated languages to hide, e.g. "Jupyter Notebook,HTML"

import fs from 'node:fs';
import path from 'node:path';
import { T, esc, fmt, svgOpen } from './theme.mjs';

const USER = process.env.GH_USER || 'Naqeeb-00';
const TOKEN = process.env.GH_TOKEN || '';
const HAS_PAT = String(process.env.HAS_PAT || '').toLowerCase() === 'true';
const OUT = process.env.OUT_DIR || 'dist';
const PREV = process.env.PREV_DIR || 'prev';
const MOCK = process.env.MOCK_FILE || '';
const EXCLUDE = (process.env.EXCLUDE_LANGS || '')
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const FILES = ['dashboard.svg', 'trophies.svg'];

const log = (...a) => console.log('[stats]', ...a);
const warn = (m) => console.log(`::warning title=Stats generator::${m}`);

// ---------------------------------------------------------------- API
async function gql(query, variables = {}, attempt = 1) {
  try {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `bearer ${TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': `${USER}-profile-stats`,
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30000),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.errors) {
      const msg = body.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return body.data;
  } catch (e) {
    if (attempt >= 4) throw e;
    const wait = 2000 * 2 ** (attempt - 1);
    log(`API call failed (${e.message}); retry ${attempt}/3 in ${wait / 1000}s`);
    await new Promise((r) => setTimeout(r, wait));
    return gql(query, variables, attempt + 1);
  }
}

async function fetchData() {
  if (!TOKEN) throw new Error('No GH_TOKEN provided');
  const repos = [];
  let after = null;
  let base;
  for (let page = 0; page < 10; page++) {
    const d = await gql(
      `query($login:String!,$after:String){ user(login:$login){
        createdAt
        pullRequests{totalCount}
        merged: pullRequests(states:MERGED){totalCount}
        issues{totalCount}
        repositoriesContributedTo(includeUserRepositories:false, contributionTypes:[COMMIT,ISSUE,PULL_REQUEST,REPOSITORY]){totalCount}
        repositories(first:100, after:$after, ownerAffiliations:OWNER, isFork:false){
          totalCount pageInfo{hasNextPage endCursor}
          nodes{ name stargazerCount isPrivate
            languages(first:10, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name color } } } }
        } } }`,
      { login: USER, after },
    );
    if (!d.user) throw new Error(`User "${USER}" not found`);
    base ??= d.user;
    repos.push(...d.user.repositories.nodes);
    if (!d.user.repositories.pageInfo.hasNextPage) break;
    after = d.user.repositories.pageInfo.endCursor;
  }

  // One contributionsCollection per year (the API allows max 1 year per window).
  const start = new Date(base.createdAt);
  const now = new Date();
  const windows = [];
  for (let from = new Date(start); from < now; ) {
    const to = new Date(Math.min(now.getTime(), new Date(from).setUTCFullYear(from.getUTCFullYear() + 1) - 1000));
    windows.push([from.toISOString(), to.toISOString()]);
    from = new Date(to.getTime() + 1000);
  }
  const years = [];
  // Ask for a few windows per request to keep requests small.
  for (let i = 0; i < windows.length; i += 4) {
    const chunk = windows.slice(i, i + 4);
    const fields = chunk.map(([f, t], j) => `w${j}: contributionsCollection(from:"${f}", to:"${t}"){
        totalCommitContributions restrictedContributionsCount
        totalPullRequestContributions totalIssueContributions
        contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } }`).join('\n');
    const d = await gql(`query($login:String!){ user(login:$login){ ${fields} } }`, { login: USER });
    chunk.forEach((_, j) => years.push(d.user[`w${j}`]));
  }
  return { base, repos, years };
}

// ---------------------------------------------------------------- compute
function compute({ base, repos, years }) {
  const dayMap = new Map();
  let commits = 0, restricted = 0, total = 0;
  for (const y of years) {
    commits += y.totalCommitContributions;
    restricted += y.restrictedContributionsCount;
    total += y.contributionCalendar.totalContributions;
    for (const w of y.contributionCalendar.weeks)
      for (const d of w.contributionDays) dayMap.set(d.date, (dayMap.get(d.date) || 0) + d.contributionCount);
  }
  const days = [...dayMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const today = new Date().toISOString().slice(0, 10);
  const pastDays = days.filter(([d]) => d <= today);

  // Streaks: today with 0 contributions does not break the current streak yet.
  let longest = 0, longestRange = ['', ''], run = 0, runStart = '';
  for (const [d, c] of pastDays) {
    if (c > 0) {
      if (run === 0) runStart = d;
      run++;
      if (run > longest) { longest = run; longestRange = [runStart, d]; }
    } else run = 0;
  }
  let current = 0, curStart = '', curEnd = '';
  let i = pastDays.length - 1;
  if (i >= 0 && pastDays[i][1] === 0 && pastDays[i][0] === today) i--;
  if (i >= 0 && pastDays[i][1] > 0) curEnd = pastDays[i][0];
  for (; i >= 0 && pastDays[i][1] > 0; i--) { current++; curStart = pastDays[i][0]; }

  // Languages by bytes.
  const langs = new Map();
  for (const r of repos)
    for (const e of r.languages.edges) {
      if (EXCLUDE.includes(e.node.name.toLowerCase())) continue;
      const cur = langs.get(e.node.name) || { size: 0, color: e.node.color || T.muted };
      cur.size += e.size;
      langs.set(e.node.name, cur);
    }
  let langList = [...langs.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.size - a.size);
  const langTotal = langList.reduce((s, l) => s + l.size, 0) || 1;
  if (langList.length > 6) {
    const rest = langList.slice(5).reduce((s, l) => s + l.size, 0);
    langList = [...langList.slice(0, 5), { name: 'Other', size: rest, color: T.dim }];
  }
  langList = langList.map((l) => ({ ...l, pct: (l.size / langTotal) * 100 }));

  // Last 26 weeks for the heatmap, aligned to Sunday like GitHub.
  const last = pastDays.slice(-182);
  const sum = (arr) => arr.reduce((s, [, c]) => s + c, 0);
  const monthKey = today.slice(0, 7);
  const best = pastDays.reduce((b, d) => (d[1] > b[1] ? d : b), ['', 0]);

  return {
    commits, // public commits, plus private ones when using your personal token
    privateExtra: HAS_PAT ? 0 : restricted,
    prs: base.pullRequests.totalCount,
    merged: base.merged.totalCount,
    issues: base.issues.totalCount,
    stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
    repos: repos.length,
    contributedTo: base.repositoriesContributedTo.totalCount,
    total,
    current, curRange: [curStart, curEnd],
    longest, longestRange,
    langs: langList,
    heat: last,
    week: sum(pastDays.slice(-7)),
    month: sum(pastDays.filter(([d]) => d.startsWith(monthKey))),
    best,
    since: base.createdAt.slice(0, 10),
    updated: today,
  };
}

// ---------------------------------------------------------------- render
const shortDate = (d) => {
  if (!d) return '';
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
};
const range = ([a, b]) => (a ? (a === b ? shortDate(a) : `${shortDate(a)} – ${shortDate(b)}`) : 'Start today');

function heatColor(c, max) {
  if (c <= 0) return '#172042';
  const q = c / Math.max(max, 1);
  if (q <= 0.25) return '#1E5A78';
  if (q <= 0.5) return T.a;
  if (q <= 0.75) return T.b;
  return T.c;
}

function renderDashboard(s) {
  const W = 840, H = 468;
  const tiles = [
    ['Commits', s.commits, T.a],
    ['Pull requests', s.prs, T.b],
    ['Issues', s.issues, T.c],
    ['Stars earned', s.stars, T.a],
    ['Repositories', s.repos, T.b],
    ['Contributed to', s.contributedTo, T.c],
  ];
  const tileSvg = tiles.map(([label, val, col], k) => {
    const x = 24 + (k % 3) * 146, y = 30 + Math.floor(k / 3) * 70;
    return `<g class="up" style="animation-delay:${0.1 + k * 0.08}s">
      <text x="${x}" y="${y + 30}" class="t" font-size="28" font-weight="600" fill="${col}" style="fill:${col}">${fmt(val)}</text>
      <text x="${x}" y="${y + 50}" class="t mu" font-size="12">${esc(label)}</text></g>`;
  }).join('');

  // Streak ring
  const R = 46, C = 2 * Math.PI * R;
  const goal = Math.max(30, Math.ceil(Math.max(s.current, 1) / 30) * 30);
  const frac = Math.min(s.current / goal, 1);
  const ring = `
    <circle cx="662" cy="92" r="${R}" fill="none" stroke="${T.border}" stroke-width="8"/>
    <circle cx="662" cy="92" r="${R}" fill="none" stroke="url(#g-grad)" stroke-width="8" stroke-linecap="round"
      stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - frac)).toFixed(1)}" transform="rotate(-90 662 92)"
      filter="url(#g-glow)" class="breathe"/>
    <text x="662" y="96" text-anchor="middle" class="t" font-size="28" font-weight="600">${fmt(s.current)}</text>
    <text x="662" y="114" text-anchor="middle" class="t mu" font-size="11">day streak</text>
    <text x="662" y="160" text-anchor="middle" class="t" font-size="11" fill="${T.c}" style="fill:${T.c}">${esc(range(s.curRange))}</text>`;

  // Languages
  let lx = 24;
  const barW = W - 48 - 32;
  const segs = s.langs.map((l, k) => {
    const w = Math.max((l.pct / 100) * barW, 2);
    const seg = `<rect x="${(lx + 16).toFixed(1)}" y="232" width="${w.toFixed(1)}" height="10" fill="${esc(l.color)}"/>`;
    lx += w;
    return seg;
  }).join('');
  let legendX = 40;
  const legend = s.langs.map((l, k) => {
    const label = `${l.name} ${l.pct.toFixed(1)}%`;
    const g = `<g class="up" style="animation-delay:${0.6 + k * 0.08}s"><circle cx="${legendX + 5}" cy="263" r="5" fill="${esc(l.color)}"/>
      <text x="${legendX + 15}" y="267" class="t mu" font-size="12">${esc(label)}</text></g>`;
    legendX += 26 + label.length * 6.6;
    return g;
  }).join('');
  const langBlock = s.langs.length
    ? `<clipPath id="barclip"><rect x="40" y="232" width="${barW}" height="10" rx="5"/></clipPath>
       <rect x="40" y="232" width="${barW}" height="10" rx="5" fill="${T.border}"/>
       <g clip-path="url(#barclip)">${segs}<rect x="40" y="232" width="60" height="10" fill="#fff" opacity=".35" class="sweep"/></g>${legend}`
    : `<text x="40" y="250" class="t mu" font-size="12">Language data appears once your personal token is added (see README).</text>`;

  // Heatmap (26 weeks)
  const heat = s.heat;
  const max = Math.max(...heat.map(([, c]) => c), 1);
  const firstDow = heat.length ? new Date(heat[0][0] + 'T00:00:00Z').getUTCDay() : 0;
  const cells = heat.map(([d, c], k) => {
    const idx = k + firstDow;
    const col = Math.floor(idx / 7), row = idx % 7;
    return `<rect x="${40 + col * 16}" y="${320 + row * 16}" width="12" height="12" rx="3" fill="${heatColor(c, max)}" class="pop" style="animation-delay:${(col * 0.03).toFixed(2)}s"><title>${d}: ${c}</title></rect>`;
  }).join('');
  const mini = [
    ['This week', fmt(s.week), T.a],
    ['This month', fmt(s.month), T.b],
    ['Best day', s.best[1] ? `${fmt(s.best[1])}` : '0', T.c],
  ].map(([l, v, col], k) => `<g class="up" style="animation-delay:${0.8 + k * 0.1}s">
      <text x="${520 + k * 104}" y="352" class="t" font-size="24" font-weight="600" fill="${col}" style="fill:${col}">${v}</text>
      <text x="${520 + k * 104}" y="372" class="t mu" font-size="12">${l}</text></g>`).join('');
  const bestLabel = s.best[1] ? `Best day: ${shortDate(s.best[0])}` : '';

  const scope = HAS_PAT ? 'public + private repos' : 'public repos only';
  const extra = !HAS_PAT && s.privateExtra ? ` · +${fmt(s.privateExtra)} private contributions` : '';

  return `${svgOpen(W, H, `GitHub stats for ${USER}`, '', `
    .sweep{animation:sweep 3.5s ease-in-out infinite}
    @keyframes sweep{from{transform:translateX(-80px)}to{transform:translateX(${barW + 80}px)}}
    .pop{transform-box:fill-box;transform-origin:center;animation:pop .5s ease-out backwards}
    @keyframes pop{from{transform:scale(.6)}to{transform:scale(1)}}
    .breathe{animation:breathe 3s ease-in-out infinite}
    @keyframes breathe{50%{stroke-opacity:.6}}
    .shine{animation:shine 6s linear infinite}
    @keyframes shine{from{transform:translateX(-200px)}to{transform:translateX(1040px)}}`)}
  <rect width="${W}" height="${H}" rx="16" fill="${T.bg}"/>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="none" stroke="${T.border}"/>

  <!-- left card: counters -->
  <rect x="12" y="14" width="462" height="168" rx="12" fill="${T.card}" stroke="${T.border}"/>
  ${tileSvg}

  <!-- right card: streak -->
  <rect x="486" y="14" width="342" height="168" rx="12" fill="${T.card}" stroke="${T.border}"/>
  <g class="up" style="animation-delay:.2s">
    <text x="552" y="86" text-anchor="middle" class="t" font-size="24" font-weight="600" fill="${T.a}" style="fill:${T.a}">${fmt(s.total)}</text>
    <text x="552" y="106" text-anchor="middle" class="t mu" font-size="11">Total contributions</text>
    <text x="552" y="124" text-anchor="middle" class="t" font-size="10" fill="${T.dim}" style="fill:${T.dim}">since ${esc(shortDate(s.since))} ${esc(s.since.slice(0, 4))}</text>
  </g>
  ${ring}
  <g class="up" style="animation-delay:.3s">
    <text x="772" y="86" text-anchor="middle" class="t" font-size="24" font-weight="600" fill="${T.b}" style="fill:${T.b}">${fmt(s.longest)}</text>
    <text x="772" y="106" text-anchor="middle" class="t mu" font-size="11">Longest streak</text>
    <text x="772" y="124" text-anchor="middle" class="t" font-size="10" fill="${T.dim}" style="fill:${T.dim}">${esc(range(s.longestRange))}</text>
  </g>

  <!-- languages -->
  <rect x="12" y="196" width="816" height="90" rx="12" fill="${T.card}" stroke="${T.border}"/>
  <text x="40" y="221" class="t mu" font-size="12">Most used languages</text>
  ${langBlock}

  <!-- activity -->
  <rect x="12" y="300" width="816" height="154" rx="12" fill="${T.card}" stroke="${T.border}"/>
  <text x="40" y="320" class="t mu" font-size="12" dy="-0">Contribution activity · last 26 weeks</text>
  <g transform="translate(0,12)">${cells}</g>
  ${mini}
  <text x="520" y="404" class="t" font-size="11" fill="${T.dim}" style="fill:${T.dim}">${esc(bestLabel)}</text>
  <text x="520" y="438" class="t" font-size="10" fill="${T.dim}" style="fill:${T.dim}">Synced ${esc(s.updated)} UTC · ${scope}${extra}</text>
  <rect x="0" y="${H - 3}" width="160" height="2" fill="url(#g-grad)" class="shine" opacity=".8"/>
</svg>
`;
}

const TIERS = [
  ['Bronze', '#CD7F32'], ['Silver', '#C0C8D8'], ['Gold', T.gold], ['Platinum', T.a], ['Diamond', T.c],
];
function tier(v, steps) {
  let t = -1;
  steps.forEach((s, k) => { if (v >= s) t = k; });
  return t;
}
function renderTrophies(s) {
  const items = [
    ['Commits', s.commits, [10, 100, 250, 500, 1000]],
    ['Pull requests', s.prs, [1, 10, 25, 50, 100]],
    ['Repositories', s.repos, [1, 5, 10, 20, 40]],
    ['Stars', s.stars, [1, 10, 30, 100, 300]],
    ['Longest streak', s.longest, [3, 7, 14, 30, 60]],
    ['Contributions', s.total, [50, 200, 500, 1000, 2500]],
  ];
  const W = 840, H = 150, cw = 128, gap = 10, x0 = (W - (cw * 6 + gap * 5)) / 2;
  const cup = 'M-14 -18h28v6c0 10-6 16-14 17-8-1-14-7-14-17zM-14 -15h-7c0 8 4 12 8 12M14 -15h7c0 8-4 12-8 12M-3 5h6v6h-6zM-9 11h18v4h-18z';
  const cards = items.map(([label, v, steps], k) => {
    const t = tier(v, steps);
    const [name, color] = t >= 0 ? TIERS[t] : ['Locked', T.dim];
    const x = x0 + k * (cw + gap);
    const next = t < 4 ? `next: ${fmt(steps[t + 1])}` : 'max tier';
    return `<g class="up" style="animation-delay:${k * 0.1}s">
      <rect x="${x}" y="12" width="${cw}" height="126" rx="12" fill="${T.card}" stroke="${t >= 0 ? color : T.border}" stroke-opacity="${t >= 0 ? 0.55 : 1}"/>
      <g transform="translate(${x + cw / 2},46)" ${t >= 3 ? 'filter="url(#g-glow)"' : ''}>
        <path d="${cup}" fill="${t >= 0 ? color : 'none'}" stroke="${color}" stroke-width="2" stroke-linejoin="round" fill-opacity="${t >= 0 ? 0.9 : 0}"/>
      </g>
      <text x="${x + cw / 2}" y="84" text-anchor="middle" class="t" font-size="13" font-weight="600">${esc(label)}</text>
      <text x="${x + cw / 2}" y="104" text-anchor="middle" class="t" font-size="12" fill="${color}" style="fill:${color}">${name} · ${fmt(v)}</text>
      <text x="${x + cw / 2}" y="124" text-anchor="middle" class="t" font-size="10" fill="${T.dim}" style="fill:${T.dim}">${next}</text>
    </g>`;
  }).join('');
  return `${svgOpen(W, H, `GitHub trophies for ${USER}`)}
  ${cards}
</svg>
`;
}

function placeholder(name) {
  const [W, H] = name === 'trophies.svg' ? [840, 150] : [840, 468];
  return `${svgOpen(W, H, 'GitHub stats are syncing')}
  <rect width="${W}" height="${H}" rx="16" fill="${T.bg}" stroke="${T.border}"/>
  <text x="${W / 2}" y="${H / 2}" text-anchor="middle" class="t" font-size="16">Stats are syncing. They'll appear after the next workflow run.</text>
</svg>
`;
}

// ---------------------------------------------------------------- main
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  try {
    const data = MOCK ? JSON.parse(fs.readFileSync(MOCK, 'utf8')) : await fetchData();
    const s = compute(data);
    log(`commits=${s.commits} prs=${s.prs} issues=${s.issues} stars=${s.stars} repos=${s.repos} total=${s.total} streak=${s.current} longest=${s.longest} langs=${s.langs.map((l) => l.name).join('/')}`);
    fs.writeFileSync(path.join(OUT, 'dashboard.svg'), renderDashboard(s));
    fs.writeFileSync(path.join(OUT, 'trophies.svg'), renderTrophies(s));
    fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify({ ...s, heat: undefined }, null, 2));
    log('wrote', FILES.join(', '));
  } catch (e) {
    warn(`Could not build fresh stats (${e.message}). Keeping the previous version.`);
    for (const f of FILES) {
      const prev = path.join(PREV, f);
      const dest = path.join(OUT, f);
      if (fs.existsSync(prev)) fs.copyFileSync(prev, dest);
      else fs.writeFileSync(dest, placeholder(f));
    }
    if (fs.existsSync(path.join(PREV, 'stats.json'))) fs.copyFileSync(path.join(PREV, 'stats.json'), path.join(OUT, 'stats.json'));
  }
}

main().catch((e) => {
  // Absolute last resort: never fail the job.
  warn(`Unexpected error: ${e.stack || e.message}`);
  process.exit(0);
});
