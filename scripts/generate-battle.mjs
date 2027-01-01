import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { POKEMON_VECTORS } from './pokemon-vectors.mjs';

const USER = process.env.GITHUB_USER || 'awesomeizing';
const OUT_DIR = process.env.OUT_DIR || join(import.meta.dirname, '..', 'assets');
mkdirSync(OUT_DIR, { recursive: true });

async function fetchGitHubStats() {
  const query = `query($login: String!) {
    user(login: $login) {
      repositories(privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false, first: 30) {
        totalCount
      }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              contributionCount
              date
            }
          }
        }
      }
    }
  }`;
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
    return json.data.user;
  }
  const raw = execFileSync(
    'gh',
    ['api', 'graphql', '-F', `login=${USER}`, '-f', `query=${query}`],
    { encoding: 'utf8' },
  );
  return JSON.parse(raw).data.user;
}

function cellColor(count) {
  if (count === 0) return '#131b36';
  if (count <= 2) return '#1f4f73';
  if (count <= 6) return '#2d8ab3';
  if (count <= 14) return '#d8b467';
  return '#ffe478';
}

const user = await fetchGitHubStats();
const cal = user.contributionsCollection.contributionCalendar;
const weeks = cal.weeks.slice(-53);
const total = cal.totalContributions;
const repoCount = user.repositories.totalCount;

let activeDays = 0;
let maxCount = 0;
let maxDate = '';
let longestStreak = 0;
let run = 0;
weeks.forEach((w) => {
  w.contributionDays.forEach((d) => {
    if (d.contributionCount > 0) {
      activeDays++;
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 0;
    }
    if (d.contributionCount > maxCount) {
      maxCount = d.contributionCount;
      maxDate = d.date;
    }
  });
});

// Contribution calendar grid centered in 1000x390 arena
const cell = 11.2;
const gap = 2.8;
const step = cell + gap; // 14px
const gridW = weeks.length * step - gap;
const ox = Math.round((1000 - gridW) / 2);
const oy = 128;

let cellsSvg = '';
weeks.forEach((w, wi) => {
  w.contributionDays.forEach((d, di) => {
    const x = (ox + wi * step).toFixed(1);
    const y = (oy + di * step).toFixed(1);
    const col = cellColor(d.contributionCount);
    let extra = '';
    if (d.contributionCount >= 10) {
      extra = `<animate attributeName="opacity" values="0.72;1;0.72" dur="${(2.2 + (wi % 4) * 0.4).toFixed(1)}s" repeatCount="indefinite"/>`;
    } else if (d.contributionCount > 0 && (wi + di) % 6 === 0) {
      extra = `<animate attributeName="opacity" values="0.82;1;0.82" dur="3.8s" repeatCount="indefinite"/>`;
    }
    cellsSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${col}"><title>${d.date}: ${d.contributionCount} commits</title>${extra}</rect>`;
  });
});

// Scale & orient official vector Dream World sprites:
// Pikachu: vb -0.75 -0.25 134.7 169.1 -> faces left by default, so flip X (-0.78, 0.78) to face RIGHT (~105x132)
// Charizard: vb -0.1 -0.25 361.75 354.1 -> faces left by default, scale 0.50 (~181x177)
const pikaArt = `<g transform="translate(106, 0) scale(-0.78, 0.78)">${POKEMON_VECTORS.pikachu.inner}</g>`;
const charArt = `<g transform="scale(0.49)">${POKEMON_VECTORS.charizard.inner}</g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="390" viewBox="0 0 1000 390" role="img" aria-label="Detailed animated battle: Pikachu vs Charizard fighting across ${USER}'s ${total} GitHub contributions">
  <defs>
    <linearGradient id="arenaBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070c1f"/>
      <stop offset="50%" stop-color="#111d42"/>
      <stop offset="100%" stop-color="#221233"/>
    </linearGradient>
    <linearGradient id="boltGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#fff9b3"/>
      <stop offset="50%" stop-color="#ffe033"/>
      <stop offset="100%" stop-color="#5ce1ff"/>
    </linearGradient>
    <linearGradient id="flameGrad" x1="1" y1="0" x2="0" y2="0">
      <stop offset="0%" stop-color="#fff4b8"/>
      <stop offset="35%" stop-color="#ff9924"/>
      <stop offset="100%" stop-color="#ff2b2b"/>
    </linearGradient>
    <filter id="bGlow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <clipPath id="arenaClip"><rect x="1" y="1" width="998" height="388" rx="16"/></clipPath>
  </defs>

  <g clip-path="url(#arenaClip)">
    <rect width="1000" height="390" fill="url(#arenaBg)"/>

    <!-- Spiral Abyss × Pokemon Stadium Back Rings -->
    <circle cx="500" cy="195" r="165" fill="none" stroke="#d8b467" stroke-opacity="0.14" stroke-dasharray="10 8"/>
    <circle cx="500" cy="195" r="122" fill="none" stroke="#7fe3ff" stroke-opacity="0.1" stroke-dasharray="4 8"/>
    <circle cx="115" cy="245" r="130" fill="#ffd93d" opacity="0.08"/>
    <circle cx="870" cy="225" r="145" fill="#ff5722" opacity="0.09"/>

    <!-- Top Fighter Stat Cards (Real Live GitHub Numbers Displayed on Both Fighters) -->
    <g transform="translate(22, 16)" font-family="ui-monospace, Menlo, monospace">
      <!-- Pikachu HUD -->
      <rect x="0" y="0" width="298" height="72" rx="12" fill="#091026" stroke="#ffd83d" stroke-opacity="0.72" stroke-width="1.4"/>
      <text x="14" y="21" fill="#ffe45e" font-size="13.5" font-weight="800">PIKACHU · LV.88</text>
      <text x="284" y="21" text-anchor="end" fill="#6ee7d8" font-size="11" font-weight="700">ELECTRO</text>
      <rect x="14" y="29" width="270" height="10" rx="5" fill="#182246" stroke="#d8b467" stroke-opacity="0.45"/>
      <rect x="15" y="30" width="268" height="8" rx="4" fill="#4ce0a0">
        <animate attributeName="width" values="268;268;220;162;192;268" keyTimes="0;0.54;0.66;0.82;0.92;1" dur="10s" repeatCount="indefinite"/>
      </rect>
      <text x="14" y="57" fill="#cbd5e1" font-size="10.8" font-weight="700">COMMITS: ${total} · STREAK: ${longestStreak}d · ${activeDays}d ACTIVE</text>

      <!-- Center Arena Feed & Elemental Reaction Banner -->
      <rect x="312" y="0" width="332" height="72" rx="12" fill="#091026" stroke="#d8b467" stroke-opacity="0.65" stroke-width="1.4"/>
      <text x="478" y="21" text-anchor="middle" fill="#ffe59e" font-size="12" font-weight="800" letter-spacing="1.4">TEYVAT ABYSS × POKÉMON ARENA</text>
      <line x1="330" y1="31" x2="626" y2="31" stroke="#d8b467" stroke-opacity="0.28"/>
      <g font-size="11.5" font-weight="800" text-anchor="middle">
        <text x="478" y="54" fill="#ffe45e" opacity="1">
          PIKACHU USED THUNDERBOLT! (-88 CRIT)
          <animate attributeName="opacity" values="1;1;0;0;0;1" keyTimes="0;0.34;0.42;0.85;0.94;1" dur="10s" repeatCount="indefinite"/>
        </text>
        <text x="478" y="54" fill="#c084fc" opacity="0">
          OVERLOADED! ELECTRO × PYRO CLASH!
          <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.36;0.42;0.56;0.62;1" dur="10s" repeatCount="indefinite"/>
        </text>
        <text x="478" y="54" fill="#ff8533" opacity="0">
          CHARIZARD COUNTERED FLAMETHROWER! (-94)
          <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.58;0.62;0.88;0.94;1" dur="10s" repeatCount="indefinite"/>
        </text>
      </g>

      <!-- Charizard HUD -->
      <rect x="658" y="0" width="298" height="72" rx="12" fill="#091026" stroke="#ff7629" stroke-opacity="0.72" stroke-width="1.4"/>
      <text x="672" y="21" fill="#ff8533" font-size="13.5" font-weight="800">CHARIZARD · LV.92</text>
      <text x="942" y="21" text-anchor="end" fill="#fca5a5" font-size="11" font-weight="700">PYRO / FLY</text>
      <rect x="672" y="29" width="270" height="10" rx="5" fill="#182246" stroke="#d8b467" stroke-opacity="0.45"/>
      <rect x="673" y="30" width="268" height="8" rx="4" fill="#ff5e42">
        <animate attributeName="width" values="268;180;138;188;236;268" keyTimes="0;0.24;0.46;0.68;0.88;1" dur="10s" repeatCount="indefinite"/>
      </rect>
      <text x="672" y="57" fill="#cbd5e1" font-size="10.8" font-weight="700">PEAK DAY: ${maxCount} (${maxDate}) · REPOS: ${repoCount}</text>
    </g>

    <!-- Live 53-Week Contribution Grid Arena Floor -->
    <g transform="translate(0, 10)">
      <rect x="${ox - 12}" y="${oy - 10}" width="${gridW + 24}" height="${7 * step + 20}" rx="10" fill="#070c1c" fill-opacity="0.76" stroke="#d8b467" stroke-opacity="0.32" stroke-width="1.2"/>
      ${cellsSvg}
    </g>

    <!-- Ground Shadows -->
    <ellipse cx="96" cy="316" rx="48" ry="10" fill="#040814" opacity="0.6"/>
    <ellipse cx="878" cy="316" rx="68" ry="11" fill="#040814" opacity="0.6"/>

    <!-- Official Detailed Vector Pikachu (Left Arena, Animated Combat Motion) -->
    <g>
      <ellipse cx="78" cy="240" rx="64" ry="54" fill="#ffe45e" opacity="0.16" filter="url(#bGlow)"/>
      ${pikaArt}
      <animateTransform attributeName="transform" type="translate" values="30,186; 60,162; 96,182; 50,196; 24,192; 30,186" keyTimes="0;0.14;0.38;0.62;0.76;1" dur="10s" repeatCount="indefinite"/>
    </g>

    <!-- Official Detailed Vector Charizard (Right Arena, Animated Swoop & Recoil) -->
    <g>
      <ellipse cx="102" cy="96" rx="84" ry="72" fill="#ff6b22" opacity="0.16" filter="url(#bGlow)"/>
      ${charArt}
      <animateTransform attributeName="transform" type="translate" values="800,142; 814,130; 826,148; 788,136; 776,150; 800,142" keyTimes="0;0.22;0.42;0.64;0.82;1" dur="10s" repeatCount="indefinite"/>
    </g>

    <!-- Phase 1: Pikachu Multi-Forked Thunderbolt & Electro Sphere -> Charizard (Active from t=0) -->
    <g filter="url(#bGlow)">
      <polyline points="148,224 268,180 352,238 482,162 595,224 720,158 824,186" fill="none" stroke="url(#boltGrad)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" opacity="1">
        <animate attributeName="opacity" values="0.95;1;1;0;0;0.95" keyTimes="0;0.1;0.34;0.42;0.92;1" dur="10s" repeatCount="indefinite"/>
      </polyline>
      <polyline points="148,224 268,180 352,238 482,162 595,224 720,158 824,186" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="1">
        <animate attributeName="opacity" values="0.95;1;1;0;0;0.95" keyTimes="0;0.1;0.34;0.42;0.92;1" dur="10s" repeatCount="indefinite"/>
      </polyline>
      <polyline points="352,238 430,256 550,192 678,224 795,184" fill="none" stroke="#7fe3ff" stroke-width="3" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" values="0;0;0.95;0.95;0;0" keyTimes="0;0.14;0.2;0.34;0.4;1" dur="10s" repeatCount="indefinite"/>
      </polyline>
      <circle cx="0" cy="0" r="14" fill="#ffe45e" stroke="#ffffff" stroke-width="2.2" opacity="0">
        <animateMotion path="M148,226 Q465,126 822,184" dur="10s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.34;0.38;0.48;0.54;1" dur="10s" repeatCount="indefinite"/>
      </circle>
      <circle cx="834" cy="186" r="18" fill="none" stroke="#ffe45e" stroke-width="4" opacity="0">
        <animate attributeName="r" values="10;72;10" dur="10s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0;0.95;0;0" keyTimes="0;0.16;0.26;0.42;1" dur="10s" repeatCount="indefinite"/>
      </circle>
      <text x="832" y="128" text-anchor="middle" fill="#ffe45e" font-family="ui-monospace, Menlo, monospace" font-size="16" font-weight="900" opacity="0">
        -88 CRIT!
        <animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;0.18;0.24;0.44;1" dur="10s" repeatCount="indefinite"/>
      </text>
    </g>

    <!-- Phase 2: Charizard Volumetric Flamethrower -> Pikachu -->
    <g filter="url(#bGlow)">
      <path d="M802,168 C640,132 490,206 340,218 C240,226 174,232 132,240" fill="none" stroke="url(#flameGrad)" stroke-width="18" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" values="0;0;0.88;0.92;0;0" keyTimes="0;0.58;0.64;0.84;0.92;1" dur="10s" repeatCount="indefinite"/>
      </path>
      <path d="M802,168 C640,132 490,206 340,218 C240,226 174,232 132,240" fill="none" stroke="#fff4b8" stroke-width="6.5" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" values="0;0;0.96;0.96;0;0" keyTimes="0;0.58;0.64;0.84;0.92;1" dur="10s" repeatCount="indefinite"/>
      </path>
      <circle cx="0" cy="0" r="10" fill="#ff9f43" opacity="0">
        <animateMotion path="M802,168 C640,132 490,206 340,218 C240,226 174,232 132,240" dur="10s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.59;0.64;0.83;0.89;1" dur="10s" repeatCount="indefinite"/>
      </circle>
      <circle cx="96" cy="242" r="54" fill="none" stroke="#7fe3ff" stroke-width="3" stroke-dasharray="10 6" opacity="0">
        <animate attributeName="opacity" values="0;0;0.95;0;0" keyTimes="0;0.64;0.74;0.9;1" dur="10s" repeatCount="indefinite"/>
      </circle>
      <text x="108" y="152" text-anchor="middle" fill="#ff8533" font-family="ui-monospace, Menlo, monospace" font-size="16" font-weight="900" opacity="0">
        -94 HIT!
        <animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;0.66;0.72;0.9;1" dur="10s" repeatCount="indefinite"/>
      </text>
    </g>

    <!-- Bottom Legend + Real Stack Tags -->
    <g transform="translate(26, 366)" font-family="ui-monospace, Menlo, monospace" font-size="11" fill="#9fb2d9">
      <text x="0" y="0">REAL CONTRIBUTION GRAPH · TYPE: TS / PY / C++ / KT · AUTO-SYNCED VIA GITHUB ACTIONS</text>
      <text x="770" y="0">Less</text>
      <rect x="804" y="-9" width="11" height="11" rx="2.5" fill="#131b36"/>
      <rect x="820" y="-9" width="11" height="11" rx="2.5" fill="#1f4f73"/>
      <rect x="836" y="-9" width="11" height="11" rx="2.5" fill="#2d8ab3"/>
      <rect x="852" y="-9" width="11" height="11" rx="2.5" fill="#d8b467"/>
      <rect x="868" y="-9" width="11" height="11" rx="2.5" fill="#ffe478"/>
      <text x="886" y="0">More</text>
    </g>
  </g>

  <rect x="1" y="1" width="998" height="388" rx="16" fill="none" stroke="#d8b467" stroke-opacity="0.6" stroke-width="1.5"/>
</svg>`;

writeFileSync(join(OUT_DIR, 'pokemon-battle.svg'), svg);
console.log(`Generated detailed pokemon-battle.svg (${weeks.length} weeks, ${total} total contributions, ${activeDays} active days, ${repoCount} repos)`);
