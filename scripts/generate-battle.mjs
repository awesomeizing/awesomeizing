import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const USER = process.env.GITHUB_USER || 'awesomeizing';
const OUT_DIR = process.env.OUT_DIR || join(import.meta.dirname, '..', 'assets');
mkdirSync(OUT_DIR, { recursive: true });

// Fetch real contribution calendar via GitHub GraphQL (works in GitHub Actions with GITHUB_TOKEN or locally with `gh`)
async function fetchCalendar() {
  const query = `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { contributionCount date } } } } } }`;
  if (process.env.GITHUB_TOKEN) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables: { login: USER } }),
    });
    const json = await res.json();
    if (!json.data?.user) throw new Error(JSON.stringify(json));
    return json.data.user.contributionsCollection.contributionCalendar;
  }
  const raw = execFileSync(
    'gh',
    ['api', 'graphql', '-F', `login=${USER}`, '-f', `query=${query}`],
    { encoding: 'utf8' },
  );
  return JSON.parse(raw).data.user.contributionsCollection.contributionCalendar;
}

function cellColor(count) {
  if (count === 0) return '#151c36';
  if (count <= 2) return '#1f4b6e';
  if (count <= 6) return '#2d7ea3';
  if (count <= 14) return '#d8b467';
  return '#ffdf73';
}

// Crisp pixel-matrix Pikachu (facing right) and Charizard (facing left)
function pixelSprite(rows, palette, px = 3) {
  let rects = '';
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || !palette[ch]) continue;
      rects += `<rect x="${x * px}" y="${y * px}" width="${px}" height="${px}" fill="${palette[ch]}"/>`;
    }
  }
  return rects;
}

const PIKA_PAL = {
  Y: '#ffd83d',
  D: '#d99b18',
  B: '#16151d',
  R: '#ff3b4e',
  W: '#ffffff',
  T: '#8a5219',
};
const PIKA_ROWS = [
  '..BB........BB..',
  '.BYB........BYB.',
  '.BYYB......BYYB.',
  '..BYYBBBBBBYYB..',
  '..BYYYYYYYYYYB..',
  '.BYYBYYYYYYBYYB.',
  '.BYYWBYYYYWBYYB.',
  '.BYRRYYYYYYRRYB.',
  '..BYYYYBYYYYYB..',
  '..BYYYYYYYYYYB..',
  '.BTBYYYYYYYYB...',
  'BTTBYYYYYYYYYB..',
  'BTTYYYYYYYYYYB..',
  '.B.BYYYYYYYYB...',
  '...BYYB..BYYB...',
  '...BBB....BBB...',
];

const CHAR_PAL = {
  O: '#ff6f28',
  D: '#c94312',
  C: '#ffe399',
  B: '#16151d',
  W: '#38bdf8',
  Y: '#ffd83d',
  R: '#ff2b3d',
  E: '#ffffff',
};
const CHAR_ROWS = [
  '.....OO.......BB....',
  '....OOB......BWWB...',
  '...OOOOB....BWWWWB..',
  '..OEOOOB...BWWWWWWB.',
  '..OOOOOB..BWWWWWWWB.',
  '...BCCCBB.BWWWWWWB..',
  '....BCCCCBBWWWWWB...',
  '...BOCCCCOOBWWWB....',
  '..BOCCCCCCOBBWB.....',
  '.BOCCCCCCCCOB.......',
  '.BOCCCCCCCCOB....YR.',
  '..BOCCCCCCOB....YYR.',
  '...BOOOOOOB....OYYR.',
  '...BOO..OOB...OO.R..',
  '..BOOB..BOOB.OO.....',
  '..BBB....BBBB.......',
];

const cal = await fetchCalendar();
const weeks = cal.weeks.slice(-53);
const total = cal.totalContributions;

// Build contribution grid centered in 960x270 SVG
const cell = 12;
const gap = 3;
const step = cell + gap; // 15px
const gridW = weeks.length * step - gap;
const ox = Math.round((960 - gridW) / 2);
const oy = 74;

let cellsSvg = '';
weeks.forEach((w, wi) => {
  w.contributionDays.forEach((d, di) => {
    const x = ox + wi * step;
    const y = oy + di * step;
    const col = cellColor(d.contributionCount);
    // Add subtle reactive battle glow on active days
    let anim = '';
    if (d.contributionCount > 0 && (wi + di) % 5 === 0) {
      const dur = (3.6 + ((wi % 4) * 0.6)).toFixed(1);
      anim = `<animate attributeName="opacity" values="0.85;1;0.85" dur="${dur}s" repeatCount="indefinite"/>`;
    }
    cellsSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${col}"><title>${d.date}: ${d.contributionCount} contributions</title>${anim}</rect>`;
  });
});

const pikachuSvg = pixelSprite(PIKA_ROWS, PIKA_PAL, 3.6);
const charizardSvg = pixelSprite(CHAR_ROWS, CHAR_PAL, 4.0);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="270" viewBox="0 0 960 270" shape-rendering="crispEdges" role="img" aria-label="Pikachu vs Charizard fighting across ${USER}'s ${total} GitHub contributions">
  <defs>
    <linearGradient id="arenaBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b0f21"/>
      <stop offset="50%" stop-color="#131936"/>
      <stop offset="100%" stop-color="#1b122c"/>
    </linearGradient>
    <filter id="bGlow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="3" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <clipPath id="arenaClip"><rect x="1" y="1" width="958" height="268" rx="14"/></clipPath>
  </defs>

  <g clip-path="url(#arenaClip)">
    <rect width="960" height="270" fill="url(#arenaBg)"/>

    <!-- Top Battle HUD -->
    <g transform="translate(26, 16)" font-family="ui-monospace, Menlo, monospace">
      <text x="0" y="14" fill="#ffd83d" font-size="12" font-weight="800">PIKACHU · LV.85</text>
      <rect x="0" y="20" width="210" height="10" rx="4" fill="#1e2747" stroke="#d8b467" stroke-width="1"/>
      <rect x="1" y="21" width="192" height="8" rx="3" fill="#4ce0a0">
        <animate attributeName="width" values="208;145;172;118;208" dur="8s" repeatCount="indefinite"/>
      </rect>

      <text x="454" y="15" text-anchor="middle" fill="#f6ecd4" font-size="12" font-weight="800" letter-spacing="1.5">CONTRIBUTION ARENA · ${total} COMMITS</text>
      <text x="454" y="32" text-anchor="middle" fill="#d8b467" font-size="10.5" font-weight="700">THUNDERBOLT VS FLAMETHROWER</text>

      <text x="908" y="14" text-anchor="end" fill="#ff6f28" font-size="12" font-weight="800">CHARIZARD · LV.88</text>
      <rect x="698" y="20" width="210" height="10" rx="4" fill="#1e2747" stroke="#d8b467" stroke-width="1"/>
      <rect x="699" y="21" width="196" height="8" rx="3" fill="#ff5e42">
        <animate attributeName="width" values="208;168;112;152;208" dur="8s" repeatCount="indefinite"/>
      </rect>
    </g>

    <!-- Real Contribution Calendar Grid -->
    <g opacity="0.96">${cellsSvg}</g>

    <!-- Thunderbolt Beam (Pikachu -> Charizard, 0s..4s) -->
    <g filter="url(#bGlow)" shape-rendering="geometricPrecision">
      <polyline points="120,175 240,145 310,185 450,130 560,175 700,122 835,148" fill="none" stroke="#ffd83d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0;0;0" keyTimes="0;0.14;0.18;0.34;0.4;0.99;1" dur="8s" repeatCount="indefinite"/>
      </polyline>
      <polyline points="120,175 240,145 310,185 450,130 560,175 700,122 835,148" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0;0;0" keyTimes="0;0.14;0.18;0.34;0.4;0.99;1" dur="8s" repeatCount="indefinite"/>
      </polyline>
      <!-- Electric Shock Ring at Charizard -->
      <circle cx="842" cy="148" r="24" fill="none" stroke="#5ce1ff" stroke-width="3" opacity="0">
        <animate attributeName="opacity" values="0;0;0.95;0;0" keyTimes="0;0.18;0.26;0.42;1" dur="8s" repeatCount="indefinite"/>
        <animate attributeName="r" values="8;44;8" dur="8s" repeatCount="indefinite"/>
      </circle>
    </g>

    <!-- Flamethrower Stream (Charizard -> Pikachu, 4s..8s) -->
    <g filter="url(#bGlow)" shape-rendering="geometricPrecision">
      <path d="M812,132 Q620,104 460,150 T124,180" fill="none" stroke="#ff4528" stroke-width="14" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" values="0;0;0.88;0.9;0;0" keyTimes="0;0.54;0.6;0.78;0.86;1" dur="8s" repeatCount="indefinite"/>
      </path>
      <path d="M812,132 Q620,104 460,150 T124,180" fill="none" stroke="#ffd83d" stroke-width="6" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" values="0;0;0.95;0.95;0;0" keyTimes="0;0.54;0.6;0.78;0.86;1" dur="8s" repeatCount="indefinite"/>
      </path>
      <!-- Fireball Particles -->
      <circle cx="0" cy="0" r="8" fill="#ff5e28" opacity="0">
        <animateMotion path="M812,132 Q620,104 460,150 T124,180" dur="8s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.55;0.6;0.78;0.84;1" dur="8s" repeatCount="indefinite"/>
      </circle>
    </g>

    <!-- Pikachu Sprite (Left Arena, leaping & dodging) -->
    <g>
      <g>
        ${pikachuSvg}
        <animateTransform attributeName="transform" type="translate" values="66,144;94,116;126,144;80,158;66,144" keyTimes="0;0.2;0.5;0.75;1" dur="8s" repeatCount="indefinite"/>
      </g>
    </g>

    <!-- Charizard Sprite (Right Arena, hovering & lunging) -->
    <g>
      <g>
        ${charizardSvg}
        <animateTransform attributeName="transform" type="translate" values="812,110;824,96;800,118;818,102;812,110" keyTimes="0;0.25;0.55;0.8;1" dur="8s" repeatCount="indefinite"/>
      </g>
    </g>

    <!-- Bottom Legend -->
    <g transform="translate(26, 246)" font-family="ui-monospace, Menlo, monospace" font-size="10.5" fill="#94a3b8">
      <text x="0" y="0">LIVE CONTRIBUTION ARENA · UPDATED VIA GITHUB ACTIONS</text>
      <text x="724" y="0">Less</text>
      <rect x="758" y="-9" width="11" height="11" rx="2" fill="#151c36"/>
      <rect x="774" y="-9" width="11" height="11" rx="2" fill="#1f4b6e"/>
      <rect x="790" y="-9" width="11" height="11" rx="2" fill="#2d7ea3"/>
      <rect x="806" y="-9" width="11" height="11" rx="2" fill="#d8b467"/>
      <rect x="822" y="-9" width="11" height="11" rx="2" fill="#ffdf73"/>
      <text x="840" y="0">More</text>
    </g>
  </g>

  <rect x="1" y="1" width="958" height="268" rx="14" fill="none" stroke="#d8b467" stroke-opacity="0.55" stroke-width="1.5"/>
</svg>`;

writeFileSync(join(OUT_DIR, 'pokemon-battle.svg'), svg);
console.log(`Generated pokemon-battle.svg (${weeks.length} weeks, ${total} total contributions)`);
