import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const USER = process.env.GITHUB_USER || 'awesomeizing';
const OUT_DIR = process.env.OUT_DIR || join(import.meta.dirname, '..', 'assets');
mkdirSync(OUT_DIR, { recursive: true });

// Fetch real GitHub GraphQL calendar & repo metrics (Actions GITHUB_TOKEN or local `gh`)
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

// Derive real stats from the contribution calendar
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

// Contribution calendar geometry inside 1000x360 arena
const cell = 11.5;
const gap = 3;
const step = cell + gap;
const gridW = weeks.length * step - gap;
const ox = Math.round((1000 - gridW) / 2);
const oy = 116;

let cellsSvg = '';
weeks.forEach((w, wi) => {
  w.contributionDays.forEach((d, di) => {
    const x = (ox + wi * step).toFixed(1);
    const y = (oy + di * step).toFixed(1);
    const col = cellColor(d.contributionCount);
    let extra = '';
    if (d.contributionCount >= 10) {
      extra = `<animate attributeName="opacity" values="0.78;1;0.78" dur="${(2.6 + (wi % 4) * 0.5).toFixed(1)}s" repeatCount="indefinite"/>`;
    } else if (d.contributionCount > 0 && (wi + di) % 6 === 0) {
      extra = `<animate attributeName="opacity" values="0.82;1;0.82" dur="4s" repeatCount="indefinite"/>`;
    }
    cellsSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${col}"><title>${d.date}: ${d.contributionCount} commits</title>${extra}</rect>`;
  });
});

// Detailed vector Pikachu (origin around center-bottom ~80x96)
const pikachuArt = `
  <g id="pikachu-fighter" stroke="#1b1520" stroke-linejoin="round" stroke-linecap="round">
    <!-- Ground Shadow -->
    <ellipse cx="46" cy="96" rx="34" ry="7" fill="#050814" opacity="0.55" stroke="none"/>

    <!-- Lightning Bolt Tail (oscillates with stance) -->
    <g>
      <path d="M22,74 L4,60 L14,48 L-4,30 L16,18 L24,34 L12,44 L28,58 Z" fill="url(#pikaGold)" stroke-width="2.4"/>
      <path d="M22,74 L12,67 L17,61 L26,68 Z" fill="#8d5318" stroke="none"/>
      <animateTransform attributeName="transform" type="rotate" values="-4 24 72; 10 24 72; -4 24 72" dur="1.6s" repeatCount="indefinite"/>
    </g>

    <!-- Back Stripes & Tail Base -->
    <ellipse cx="44" cy="68" rx="22" ry="24" fill="url(#pikaGold)" stroke-width="2.5"/>
    <path d="M26,58 Q33,56 36,61 Q31,64 25,63 Z" fill="#8d5318" stroke="none"/>
    <path d="M24,69 Q31,67 34,72 Q29,75 24,73 Z" fill="#8d5318" stroke="none"/>

    <!-- Belly Highlight -->
    <ellipse cx="50" cy="70" rx="12" ry="15" fill="#fff099" opacity="0.55" stroke="none"/>

    <!-- Feet -->
    <ellipse cx="34" cy="90" rx="10" ry="5" fill="#ffd93d" stroke-width="2.2"/>
    <ellipse cx="58" cy="90" rx="11" ry="5" fill="#ffd93d" stroke-width="2.2"/>

    <!-- Left & Right Pointed Ears with Black Tips (Animated Twitch) -->
    <g>
      <path d="M36,28 C25,12 16,-2 12,-4 C18,6 22,22 29,34 Z" fill="url(#pikaGold)" stroke-width="2.3"/>
      <path d="M12,-4 C17,1 22,8 25,14 L18,16 C15,10 13,3 12,-4 Z" fill="#1b1520" stroke="none"/>
      <animateTransform attributeName="transform" type="rotate" values="0 34 30; -7 34 30; 0 34 30" dur="2.5s" repeatCount="indefinite"/>
    </g>
    <g>
      <path d="M56,28 C68,12 80,-3 85,-5 C80,6 72,22 62,34 Z" fill="url(#pikaGold)" stroke-width="2.3"/>
      <path d="M85,-5 C82,2 78,9 73,14 L67,10 C73,4 79,-1 85,-5 Z" fill="#1b1520" stroke="none"/>
      <animateTransform attributeName="transform" type="rotate" values="0 58 30; 8 58 30; 0 58 30" dur="2.1s" repeatCount="indefinite"/>
    </g>

    <!-- Head -->
    <ellipse cx="48" cy="36" rx="22" ry="19" fill="url(#pikaGold)" stroke-width="2.5"/>

    <!-- Crimson Electric Cheeks + Crackling Sparks -->
    <circle cx="34" cy="42" r="5.5" fill="#ff3144" stroke="#b31628" stroke-width="1.2">
      <animate attributeName="r" values="5.2;6.4;5.2" dur="0.9s" repeatCount="indefinite"/>
    </circle>
    <circle cx="62" cy="41" r="5.8" fill="#ff3144" stroke="#b31628" stroke-width="1.2">
      <animate attributeName="r" values="5.5;6.8;5.5" dur="0.9s" repeatCount="indefinite"/>
    </circle>
    <!-- Cheek Lightning Sparks -->
    <polyline points="67,38 74,34 71,41 78,39" fill="none" stroke="#fff494" stroke-width="1.8" opacity="0.9">
      <animate attributeName="opacity" values="0.2;1;0.2" dur="0.45s" repeatCount="indefinite"/>
    </polyline>

    <!-- Expressive Eyes with White Specular Highlights & Battle Brows -->
    <ellipse cx="42" cy="33" rx="3.4" ry="4.2" fill="#16121d" stroke="none"/>
    <circle cx="43.2" cy="31.4" r="1.4" fill="#ffffff" stroke="none"/>
    <ellipse cx="57" cy="33" rx="3.6" ry="4.2" fill="#16121d" stroke="none"/>
    <circle cx="58.2" cy="31.4" r="1.4" fill="#ffffff" stroke="none"/>
    <path d="M38,27 L46,30 M53,30 L62,26" stroke="#1b1520" stroke-width="2.1"/>

    <!-- Nose & Battle Grin -->
    <polygon points="50,37 52,37 51,38.8" fill="#1b1520" stroke="none"/>
    <path d="M46,42 Q50,45 55,41 Q53,48 47,46 Z" fill="#c9364a" stroke="#1b1520" stroke-width="1.5"/>

    <!-- Raised Forepaws -->
    <path d="M34,54 Q26,60 32,68 Q40,66 42,58 Z" fill="#ffd93d" stroke-width="2.2"/>
    <path d="M56,54 Q69,56 71,48 Q64,45 56,50 Z" fill="#ffd93d" stroke-width="2.2"/>
  </g>
`;

// Detailed vector Charizard (facing left, origin ~150x145)
const charizardArt = `
  <g id="charizard-fighter" stroke="#1b1218" stroke-linejoin="round" stroke-linecap="round">
    <!-- Ground Shadow -->
    <ellipse cx="78" cy="134" rx="54" ry="9" fill="#050814" opacity="0.55" stroke="none"/>

    <!-- Sweeping Back Wing (Animated Wingbeat) -->
    <g>
      <path d="M88,48 C108,14 146,-6 164,8 C154,28 152,48 158,66 C140,60 128,70 116,74 C104,64 96,60 88,48 Z" fill="#1b8ea6" stroke-width="2.4"/>
      <path d="M88,48 C106,18 138,2 162,8" fill="none" stroke="#ff7629" stroke-width="5.5"/>
      <path d="M116,26 L136,58 M136,14 L149,61" stroke="#0f5363" stroke-width="1.6"/>
      <animateTransform attributeName="transform" type="rotate" values="0 88 50; -11 88 50; 4 88 50; 0 88 50" dur="1.7s" repeatCount="indefinite"/>
    </g>

    <!-- Heavy Dragon Tail + Roaring Multi-Layer Flame -->
    <path d="M84,104 C112,118 140,104 146,72 C138,76 130,96 108,94 C94,92 88,88 84,104 Z" fill="url(#charScale)" stroke-width="2.5"/>
    <path d="M98,107 Q122,114 136,96 Q128,105 110,104 Z" fill="#ffe6a3" stroke="none"/>
    <!-- Animated Tail Flame -->
    <g transform="translate(145, 62)" stroke="none">
      <path d="M0,14 C-14,0 -10,-22 4,-34 C2,-18 18,-14 16,2 C14,12 8,18 0,14 Z" fill="#ff3b22" filter="url(#bGlow)">
        <animate attributeName="d" values="M0,14 C-14,0 -10,-22 4,-34 C2,-18 18,-14 16,2 C14,12 8,18 0,14 Z;M0,14 C-18,-2 -8,-28 6,-40 C4,-20 20,-12 16,4 C12,14 8,18 0,14 Z;M0,14 C-14,0 -10,-22 4,-34 C2,-18 18,-14 16,2 C14,12 8,18 0,14 Z" dur="0.7s" repeatCount="indefinite"/>
      </path>
      <path d="M1,12 C-8,2 -6,-14 4,-22 C3,-10 12,-8 10,4 C8,10 5,14 1,12 Z" fill="#ffd94a"/>
      <ellipse cx="4" cy="5" rx="3.5" ry="6" fill="#fff9c4"/>
    </g>

    <!-- Front Wing (Darker Foreground Teal Membrane + Orange Span) -->
    <g>
      <path d="M76,50 C88,16 116,-10 138,2 C134,26 138,48 144,64 C126,62 114,72 104,76 C92,68 82,62 76,50 Z" fill="#25a9c2" stroke-width="2.5"/>
      <path d="M76,50 C92,16 114,-4 138,2" fill="none" stroke="#ff7629" stroke-width="6"/>
      <polygon points="104,9 100,-2 110,6" fill="#fff4d6" stroke-width="1.5"/>
      <animateTransform attributeName="transform" type="rotate" values="0 76 52; 12 76 52; -5 76 52; 0 76 52" dur="1.7s" repeatCount="indefinite"/>
    </g>

    <!-- Muscular Torso & Cream Belly Plates -->
    <path d="M46,48 C62,40 84,48 92,76 C98,98 86,118 64,120 C42,120 34,96 40,68 Z" fill="url(#charScale)" stroke-width="2.6"/>
    <path d="M43,62 C56,58 68,66 66,94 C65,112 50,117 41,106 C36,94 37,72 43,62 Z" fill="#ffe6a3" stroke-width="1.8"/>
    <path d="M42,74 L63,76 M41,87 L64,89 M42,100 L61,102" stroke="#d49e52" stroke-width="1.6"/>

    <!-- Hind Legs & White Claws -->
    <path d="M44,102 Q34,116 42,128 L60,128 Q58,114 56,104 Z" fill="url(#charScale)" stroke-width="2.4"/>
    <polygon points="36,128 42,123 44,129" fill="#ffffff" stroke-width="1.2"/>
    <polygon points="44,129 48,123 52,129" fill="#ffffff" stroke-width="1.2"/>
    <path d="M74,104 Q72,118 76,129 L96,129 Q94,112 86,104 Z" fill="url(#charScale)" stroke-width="2.4"/>
    <polygon points="71,129 76,124 78,129" fill="#ffffff" stroke-width="1.2"/>

    <!-- Extended Clawed Forearms -->
    <path d="M44,62 Q22,64 16,74 Q24,80 42,72 Z" fill="url(#charScale)" stroke-width="2.2"/>
    <polygon points="10,76 17,72 18,79" fill="#ffffff" stroke-width="1.2"/>
    <path d="M62,68 Q40,76 34,86 Q44,90 62,78 Z" fill="url(#charScale)" stroke-width="2.2"/>
    <polygon points="28,88 35,84 36,90" fill="#ffffff" stroke-width="1.2"/>

    <!-- Long Neck & Fierce Roaring Head + Twin Horns -->
    <path d="M48,54 C42,36 42,20 48,12 L64,18 C64,34 68,46 66,54 Z" fill="url(#charScale)" stroke-width="2.5"/>
    <!-- Twin Dragon Horns -->
    <path d="M54,14 L68,-4 L64,16 Z" fill="#ff7629" stroke-width="2.1"/>
    <path d="M62,16 L80,2 L70,22 Z" fill="#d94f14" stroke-width="2.1"/>
    <!-- Snout & Roaring Jaw with Fangs -->
    <path d="M56,12 C40,12 22,16 14,24 C20,28 36,28 48,26 L56,28 Z" fill="url(#charScale)" stroke-width="2.4"/>
    <path d="M18,26 L44,27 L48,36 C34,37 22,35 16,32 Z" fill="#ff7629" stroke-width="2.2"/>
    <path d="M20,26 L44,27 L42,32 L22,30 Z" fill="#9e1b2d" stroke="none"/>
    <!-- Fangs -->
    <polygon points="20,26 23,31 26,26" fill="#ffffff" stroke="none"/>
    <polygon points="33,27 36,31 38,27" fill="#ffffff" stroke="none"/>
    <polygon points="22,33 25,29 27,33" fill="#ffffff" stroke="none"/>
    <!-- Glowing Dragon Eye -->
    <polygon points="40,18 49,15 47,21" fill="#38bdf8" stroke="#1b1218" stroke-width="1.4"/>
    <circle cx="43.5" cy="18.2" r="1.3" fill="#ffffff" stroke="none"/>
  </g>
`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="360" viewBox="0 0 1000 360" role="img" aria-label="Detailed animated battle: Pikachu vs Charizard fighting across ${USER}'s ${total} GitHub contributions">
  <defs>
    <linearGradient id="arenaBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070c1f"/>
      <stop offset="52%" stop-color="#111d3f"/>
      <stop offset="100%" stop-color="#1d1330"/>
    </linearGradient>
    <linearGradient id="pikaGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffe759"/>
      <stop offset="65%" stop-color="#ffd026"/>
      <stop offset="100%" stop-color="#d6950c"/>
    </linearGradient>
    <linearGradient id="charScale" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ff8533"/>
      <stop offset="60%" stop-color="#f2571b"/>
      <stop offset="100%" stop-color="#b83209"/>
    </linearGradient>
    <linearGradient id="boltGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#fff9b3"/>
      <stop offset="50%" stop-color="#ffe033"/>
      <stop offset="100%" stop-color="#5ce1ff"/>
    </linearGradient>
    <filter id="bGlow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <clipPath id="arenaClip"><rect x="1" y="1" width="998" height="358" rx="16"/></clipPath>
  </defs>

  <g clip-path="url(#arenaClip)">
    <rect width="1000" height="360" fill="url(#arenaBg)"/>

    <!-- Subtle Genshin Constellation Ring behind Grid -->
    <circle cx="500" cy="185" r="145" fill="none" stroke="#d8b467" stroke-opacity="0.1" stroke-dasharray="8 8"/>
    <circle cx="140" cy="210" r="120" fill="#ffd93d" opacity="0.06"/>
    <circle cx="860" cy="190" r="130" fill="#ff5722" opacity="0.07"/>

    <!-- Top Fighter Stat Cards (Real Live GitHub Numbers Displayed on Both Fighters) -->
    <g transform="translate(24, 18)" font-family="ui-monospace, Menlo, monospace">
      <!-- Pikachu HUD Card -->
      <rect x="0" y="0" width="286" height="66" rx="10" fill="#091026" stroke="#ffd83d" stroke-opacity="0.65" stroke-width="1.3"/>
      <text x="14" y="20" fill="#ffe45e" font-size="13" font-weight="800">⚡ PIKACHU · LV.88</text>
      <text x="272" y="20" text-anchor="end" fill="#6ee7d8" font-size="11" font-weight="700">ELECTRIC</text>
      <rect x="14" y="28" width="258" height="9" rx="4.5" fill="#182246" stroke="#d8b467" stroke-opacity="0.4"/>
      <rect x="15" y="29" width="256" height="7" rx="3.5" fill="#4ce0a0">
        <animate attributeName="width" values="256;256;214;156;178;256" keyTimes="0;0.55;0.66;0.82;0.92;1" dur="10s" repeatCount="indefinite"/>
      </rect>
      <text x="14" y="54" fill="#cbd5e1" font-size="10.5" font-weight="700">COMMITS: ${total} · STREAK: ${longestStreak}d · ACTIVE: ${activeDays}d</text>

      <!-- Center Arena Feed & Move Announcer -->
      <rect x="304" y="0" width="344" height="66" rx="10" fill="#091026" stroke="#d8b467" stroke-opacity="0.6" stroke-width="1.3"/>
      <text x="476" y="21" text-anchor="middle" fill="#ffe59e" font-size="12" font-weight="800" letter-spacing="1.4">CONTRIBUTION BATTLE ARENA</text>
      <line x1="322" y1="30" x2="630" y2="30" stroke="#d8b467" stroke-opacity="0.25"/>
      <g font-size="11.5" font-weight="800" text-anchor="middle">
        <text x="476" y="50" fill="#ffe45e" opacity="1">
          PIKACHU CHARGED THUNDERBOLT! (-88 CRIT)
          <animate attributeName="opacity" values="1;1;0;0;0;1" keyTimes="0;0.34;0.42;0.85;0.94;1" dur="10s" repeatCount="indefinite"/>
        </text>
        <text x="476" y="50" fill="#7fe3ff" opacity="0">
          VOLT TACKLE SHOCKWAVE ACROSS ${total} COMMITS!
          <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.36;0.42;0.55;0.62;1" dur="10s" repeatCount="indefinite"/>
        </text>
        <text x="476" y="50" fill="#ff7629" opacity="0">
          CHARIZARD COUNTERED WITH FLAMETHROWER! (-94)
          <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.58;0.62;0.88;0.94;1" dur="10s" repeatCount="indefinite"/>
        </text>
      </g>

      <!-- Charizard HUD Card -->
      <rect x="666" y="0" width="286" height="66" rx="10" fill="#091026" stroke="#ff7629" stroke-opacity="0.65" stroke-width="1.3"/>
      <text x="680" y="20" fill="#ff8533" font-size="13" font-weight="800">🔥 CHARIZARD · LV.92</text>
      <text x="938" y="20" text-anchor="end" fill="#fca5a5" font-size="11" font-weight="700">FIRE / FLY</text>
      <rect x="680" y="28" width="258" height="9" rx="4.5" fill="#182246" stroke="#d8b467" stroke-opacity="0.4"/>
      <rect x="681" y="29" width="256" height="7" rx="3.5" fill="#ff5e42">
        <animate attributeName="width" values="256;172;134;182;230;256" keyTimes="0;0.24;0.46;0.68;0.88;1" dur="10s" repeatCount="indefinite"/>
      </rect>
      <text x="680" y="54" fill="#cbd5e1" font-size="10.5" font-weight="700">PEAK DAY: ${maxCount} (${maxDate}) · REPOS: ${repoCount}</text>
    </g>

    <!-- Live 53-Week Contribution Grid Arena Floor -->
    <g transform="translate(0, 8)">
      <rect x="${ox - 12}" y="${oy - 10}" width="${gridW + 24}" height="${7 * step + 18}" rx="10" fill="#070c1c" fill-opacity="0.72" stroke="#d8b467" stroke-opacity="0.28" stroke-width="1"/>
      ${cellsSvg}
    </g>

    <!-- Phase 1: Pikachu Multi-Forked Thunderbolt & Electro Sphere -> Charizard (0s..4.5s) -->
    <g filter="url(#bGlow)">
      <!-- Main Plasma Bolt -->
      <polyline points="150,234 265,190 345,244 475,168 585,228 710,164 812,192" fill="none" stroke="url(#boltGrad)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.1;0.14;0.34;0.4;1" dur="10s" repeatCount="indefinite"/>
      </polyline>
      <polyline points="150,234 265,190 345,244 475,168 585,228 710,164 812,192" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.1;0.14;0.34;0.4;1" dur="10s" repeatCount="indefinite"/>
      </polyline>
      <!-- Secondary Electric Fork -->
      <polyline points="345,244 420,256 540,198 670,226 785,188" fill="none" stroke="#7fe3ff" stroke-width="3" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" values="0;0;0.95;0.95;0;0" keyTimes="0;0.14;0.2;0.34;0.4;1" dur="10s" repeatCount="indefinite"/>
      </polyline>
      <!-- Electric Ball Projectile (Volt Tackle / Electro Ball) -->
      <circle cx="0" cy="0" r="14" fill="#ffe45e" stroke="#ffffff" stroke-width="2" opacity="0">
        <animateMotion path="M148,236 Q460,136 818,188" begin="0s" dur="10s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.34;0.38;0.48;0.54;1" dur="10s" repeatCount="indefinite"/>
      </circle>
      <!-- Impact Shock Burst + Damage Popup on Charizard -->
      <circle cx="826" cy="186" r="16" fill="none" stroke="#ffe45e" stroke-width="4" opacity="0">
        <animate attributeName="r" values="10;66;10" dur="10s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0;0.95;0;0" keyTimes="0;0.16;0.26;0.42;1" dur="10s" repeatCount="indefinite"/>
      </circle>
      <text x="820" y="132" text-anchor="middle" fill="#ffe45e" font-family="ui-monospace, Menlo, monospace" font-size="16" font-weight="900" opacity="0">
        -88 CRIT!
        <animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;0.18;0.24;0.44;1" dur="10s" repeatCount="indefinite"/>
      </text>
    </g>

    <!-- Phase 2: Charizard Volumetric Flamethrower + Fire Blast -> Pikachu (5.5s..9.2s) -->
    <g filter="url(#bGlow)">
      <path d="M808,166 C650,128 500,194 350,210 C250,222 180,228 134,238" fill="none" stroke="#ff3b22" stroke-width="20" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" values="0;0;0.88;0.92;0;0" keyTimes="0;0.58;0.64;0.84;0.92;1" dur="10s" repeatCount="indefinite"/>
      </path>
      <path d="M808,166 C650,128 500,194 350,210 C250,222 180,228 134,238" fill="none" stroke="#ffd83d" stroke-width="8" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" values="0;0;0.96;0.96;0;0" keyTimes="0;0.58;0.64;0.84;0.92;1" dur="10s" repeatCount="indefinite"/>
      </path>
      <!-- Travelling Magma Core Orbs -->
      <circle cx="0" cy="0" r="10" fill="#ff9f43" opacity="0">
        <animateMotion path="M808,166 C650,128 500,194 350,210 C250,222 180,228 134,238" dur="10s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.59;0.64;0.83;0.89;1" dur="10s" repeatCount="indefinite"/>
      </circle>
      <!-- Electric Guard Shield & Damage Popup on Pikachu -->
      <circle cx="110" cy="236" r="48" fill="none" stroke="#7fe3ff" stroke-width="3" stroke-dasharray="10 6" opacity="0">
        <animate attributeName="opacity" values="0;0;0.95;0;0" keyTimes="0;0.64;0.74;0.9;1" dur="10s" repeatCount="indefinite"/>
      </circle>
      <text x="120" y="164" text-anchor="middle" fill="#ff7629" font-family="ui-monospace, Menlo, monospace" font-size="16" font-weight="900" opacity="0">
        -94 HIT!
        <animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;0.66;0.72;0.9;1" dur="10s" repeatCount="indefinite"/>
      </text>
    </g>

    <!-- Pikachu Character Pose & Kinematics (Left Arena) -->
    <g>
      ${pikachuArt}
      <animateTransform attributeName="transform" type="translate" values="38,200; 72,174; 108,196; 54,210; 28,206; 38,200" keyTimes="0;0.14;0.38;0.62;0.76;1" dur="10s" repeatCount="indefinite"/>
    </g>

    <!-- Charizard Character Pose & Kinematics (Right Arena) -->
    <g>
      ${charizardArt}
      <animateTransform attributeName="transform" type="translate" values="796,154; 812,142; 824,160; 784,148; 772,162; 796,154" keyTimes="0;0.22;0.42;0.64;0.82;1" dur="10s" repeatCount="indefinite"/>
    </g>

    <!-- Bottom Legend + Real Stack Tags -->
    <g transform="translate(26, 336)" font-family="ui-monospace, Menlo, monospace" font-size="11" fill="#9fb2d9">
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

  <rect x="1" y="1" width="998" height="358" rx="16" fill="none" stroke="#d8b467" stroke-opacity="0.6" stroke-width="1.5"/>
</svg>`;

writeFileSync(join(OUT_DIR, 'pokemon-battle.svg'), svg);
console.log(`Generated detailed pokemon-battle.svg (${weeks.length} weeks, ${total} total contributions, ${activeDays} active days, ${repoCount} repos)`);
