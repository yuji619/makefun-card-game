// Lanternfall Duel — the card pool. Every name, creature and spell here is
// original to this game; the artwork is procedural SVG drawn from the
// `kind` + palette of each card (see artSVG below), so the game ships no
// image files at all.
//
// Card fields:
//   id, name, cost            — identity and energy cost (the big gem)
//   type: 'minion' | 'spell'
//   atk / hp                  — minions only (sword / heart badges)
//   kind                      — which creature silhouette to draw
//   suit                      — element sigil shown on the card: ember,
//                               tide, grove, storm, moon, star
//   hue                       — [deep, bright] gradient stops for the art
//   text                      — rules text printed on the card
//   kw: ['rush'|'guard'|'drain']  — keywords (see main.js for the rules)
//   fx                        — on-play effect code (battlecry / spell)

export const SUITS = {
  ember: { glyph: '◆', label: 'Ember', color: '#ff7a3c' },
  tide:  { glyph: '●', label: 'Tide',  color: '#38b6ff' },
  grove: { glyph: '▲', label: 'Grove', color: '#5ee06e' },
  storm: { glyph: '✦', label: 'Storm', color: '#ffd23c' },
  moon:  { glyph: '☾', label: 'Moon',  color: '#b78cff' },
  star:  { glyph: '★', label: 'Star',  color: '#ffe9a8' },
};

export const CARDS = [
  // ---- cheap openers -------------------------------------------------
  { id: 'ember-pup', name: 'Ember Pup', cost: 1, type: 'minion', atk: 2, hp: 1,
    kind: 'beast', suit: 'ember', hue: ['#7a1e05', '#ff8a3c'], kw: ['rush'],
    text: 'RUSH — can attack the turn it is played.' },
  { id: 'moss-sprite', name: 'Moss Sprite', cost: 1, type: 'minion', atk: 1, hp: 3,
    kind: 'sprite', suit: 'grove', hue: ['#0d4d22', '#63e08a'], fx: 'heal2',
    text: 'On play: heal your hero for 2.' },
  { id: 'lantern-guard', name: 'Lantern Guard', cost: 2, type: 'minion', atk: 1, hp: 5,
    kind: 'knight', suit: 'star', hue: ['#5a4305', '#ffc93c'], kw: ['guard'],
    text: 'GUARD — enemies must attack this first.' },
  { id: 'storm-owl', name: 'Storm Owl', cost: 2, type: 'minion', atk: 3, hp: 2,
    kind: 'bird', suit: 'storm', hue: ['#4d3a05', '#ffd23c'],
    text: 'It hoots exactly once before the lightning.' },
  { id: 'spark-bolt', name: 'Spark Bolt', cost: 1, type: 'spell',
    kind: 'bolt', suit: 'storm', hue: ['#5a4305', '#ffe14d'], fx: 'dmg3',
    text: 'Deal 3 damage to any hero or minion.' },
  // ---- mid game ------------------------------------------------------
  { id: 'river-serpent', name: 'River Serpent', cost: 3, type: 'minion', atk: 3, hp: 4,
    kind: 'serpent', suit: 'tide', hue: ['#063a5e', '#38b6ff'],
    text: 'The river keeps what it catches.' },
  { id: 'cinder-golem', name: 'Cinder Golem', cost: 3, type: 'minion', atk: 2, hp: 6,
    kind: 'golem', suit: 'ember', hue: ['#4d1503', '#ff6a2a'], kw: ['guard'],
    text: 'GUARD — enemies must attack this first.' },
  { id: 'thorn-dryad', name: 'Thorn Dryad', cost: 3, type: 'minion', atk: 4, hp: 3,
    kind: 'plant', suit: 'grove', hue: ['#0d4d22', '#3ecf6e'], fx: 'heal3',
    text: 'On play: heal your hero for 3.' },
  { id: 'moonwell', name: 'Moonwell', cost: 2, type: 'spell',
    kind: 'well', suit: 'moon', hue: ['#2c1650', '#b78cff'], fx: 'heal6draw1',
    text: 'Heal your hero for 6. Draw a card.' },
  { id: 'forge-blessing', name: 'Forge Blessing', cost: 2, type: 'spell',
    kind: 'anvil', suit: 'ember', hue: ['#5e2405', '#ffa53c'], fx: 'buff33',
    text: 'Give a friendly minion +3/+3.' },
  { id: 'sky-roc', name: 'Sky Roc', cost: 4, type: 'minion', atk: 5, hp: 3,
    kind: 'bird', suit: 'tide', hue: ['#0a3d5e', '#5fd0ff'], kw: ['rush'],
    text: 'RUSH — can attack the turn it is played.' },
  { id: 'crystal-stag', name: 'Crystal Stag', cost: 4, type: 'minion', atk: 4, hp: 6,
    kind: 'stag', suit: 'moon', hue: ['#2c1650', '#c9a8ff'], fx: 'draw1',
    text: 'On play: draw a card.' },
  { id: 'night-panther', name: 'Night Panther', cost: 4, type: 'minion', atk: 6, hp: 3,
    kind: 'beast', suit: 'moon', hue: ['#1c0f38', '#8a5cff'],
    text: 'You hear it only in the past tense.' },
  { id: 'starfall', name: 'Starfall', cost: 3, type: 'spell',
    kind: 'stars', suit: 'star', hue: ['#4d3a05', '#ffe9a8'], fx: 'aoe2',
    text: 'Deal 2 damage to ALL enemy minions.' },
  // ---- late game -----------------------------------------------------
  { id: 'clockwork-knight', name: 'Clockwork Knight', cost: 5, type: 'minion', atk: 5, hp: 6,
    kind: 'knight', suit: 'storm', hue: ['#3d2f08', '#e8b93c'], kw: ['guard'],
    text: 'GUARD — enemies must attack this first.' },
  { id: 'void-wraith', name: 'Void Wraith', cost: 5, type: 'minion', atk: 7, hp: 4,
    kind: 'spirit', suit: 'moon', hue: ['#1c0f38', '#a87dff'], kw: ['drain'],
    text: 'DRAIN — damage it deals heals your hero.' },
  { id: 'second-dawn', name: 'Second Dawn', cost: 4, type: 'spell',
    kind: 'dawn', suit: 'star', hue: ['#5e3a05', '#ffd97a'], fx: 'draw3heal3',
    text: 'Draw 3 cards. Heal your hero for 3.' },
  { id: 'magma-titan', name: 'Magma Titan', cost: 6, type: 'minion', atk: 7, hp: 8,
    kind: 'golem', suit: 'ember', hue: ['#4d0d03', '#ff5a2a'], kw: ['guard'],
    text: 'GUARD — enemies must attack this first.' },
  { id: 'meteor-bloom', name: 'Meteor Bloom', cost: 5, type: 'spell',
    kind: 'meteor', suit: 'ember', hue: ['#5e1505', '#ffb03c'], fx: 'dmg6',
    text: 'Deal 6 damage to any hero or minion.' },
  { id: 'aurora-dragon', name: 'Aurora Dragon', cost: 7, type: 'minion', atk: 8, hp: 7,
    kind: 'dragon', suit: 'tide', hue: ['#063a3e', '#3ce0c8'], kw: ['rush'],
    text: 'RUSH — can attack the turn it is played.' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// Deck recipe: [cardId, copies]. 28 cards — a duel usually ends long
// before fatigue, but the empty-deck rule exists for marathon games.
export const DECK_RECIPE = [
  ['ember-pup', 2], ['moss-sprite', 2], ['lantern-guard', 2], ['storm-owl', 2],
  ['spark-bolt', 2], ['river-serpent', 2], ['cinder-golem', 2], ['thorn-dryad', 2],
  ['moonwell', 1], ['forge-blessing', 1], ['sky-roc', 2], ['crystal-stag', 1],
  ['night-panther', 1], ['starfall', 1], ['clockwork-knight', 1], ['void-wraith', 1],
  ['second-dawn', 1], ['magma-titan', 1], ['meteor-bloom', 1], ['aurora-dragon', 1],
];

// The hard-mode rival swaps a few fair cards for heavier ones.
export const HARD_SWAPS = [
  ['moss-sprite', 'night-panther'], ['storm-owl', 'sky-roc'],
  ['moonwell', 'meteor-bloom'], ['crystal-stag', 'magma-titan'],
];

// ---------------------------------------------------------------------
// Procedural creature art. Each kind is a chunky silhouette built from
// circles and paths in a 100x84 viewBox, lit by the card's two hues,
// over a radial glow with drifting motes. Pure string building — the
// same function paints hand cards, board minions and the title fan.
// ---------------------------------------------------------------------

let artSeq = 0;

function motes(seed, color) {
  let s = '';
  let x = seed * 37 % 100;
  for (let i = 0; i < 9; i++) {
    x = (x * 53 + 29) % 100;
    const y = (x * 31 + i * 17) % 84;
    const r = 0.8 + ((x + i) % 3) * 0.7;
    s += `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="${color}" opacity="0.55"/>`;
  }
  return s;
}

const SILHOUETTES = {
  beast: (b, d) => `
    <ellipse cx="50" cy="56" rx="27" ry="17" fill="${d}"/>
    <circle cx="74" cy="40" r="14" fill="${d}"/>
    <path d="M64 30 L58 14 L72 24 Z" fill="${d}"/><path d="M80 28 L84 12 L90 26 Z" fill="${d}"/>
    <path d="M24 50 Q6 40 10 24 Q20 34 30 40 Z" fill="${b}"/>
    <rect x="34" y="66" width="8" height="14" rx="3" fill="${d}"/><rect x="58" y="66" width="8" height="14" rx="3" fill="${d}"/>
    <circle cx="79" cy="38" r="3" fill="#fff"/><path d="M84 46 Q88 50 84 54" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  bird: (b, d) => `
    <path d="M50 30 Q14 6 6 34 Q26 40 40 48 Z" fill="${b}"/>
    <path d="M54 30 Q90 6 98 34 Q78 40 64 48 Z" fill="${b}"/>
    <ellipse cx="52" cy="52" rx="17" ry="22" fill="${d}"/>
    <circle cx="52" cy="30" r="13" fill="${d}"/>
    <path d="M46 36 L58 36 L52 46 Z" fill="#ffb03c"/>
    <circle cx="46" cy="28" r="3.2" fill="#fff"/><circle cx="58" cy="28" r="3.2" fill="#fff"/>
    <path d="M42 72 L52 62 L62 72 L58 82 L52 76 L46 82 Z" fill="${b}"/>`,
  golem: (b, d) => `
    <path d="M28 78 L24 40 L38 24 L62 24 L76 40 L72 78 Z" fill="${d}"/>
    <rect x="38" y="8" width="24" height="20" rx="5" fill="${d}"/>
    <circle cx="45" cy="18" r="3" fill="${b}"/><circle cx="55" cy="18" r="3" fill="${b}"/>
    <path d="M24 42 L8 58 L16 78 L28 66 Z" fill="${d}"/><path d="M76 42 L92 58 L84 78 L72 66 Z" fill="${d}"/>
    <path d="M38 44 L50 58 L62 44 L56 66 L44 66 Z" fill="${b}" opacity="0.85"/>
    <path d="M34 30 L44 38 M66 30 L56 38" stroke="${b}" stroke-width="3" stroke-linecap="round"/>`,
  knight: (b, d) => `
    <path d="M50 6 L66 18 L64 44 L50 56 L36 44 L34 18 Z" fill="${d}"/>
    <rect x="40" y="26" width="20" height="5" rx="2.5" fill="${b}"/>
    <path d="M50 6 Q64 -2 74 8 Q60 10 54 16 Z" fill="${b}"/>
    <path d="M32 52 L68 52 L74 82 L26 82 Z" fill="${d}"/>
    <path d="M50 56 L58 66 L50 78 L42 66 Z" fill="${b}"/>
    <rect x="76" y="34" width="6" height="34" rx="3" fill="${b}"/><circle cx="79" cy="30" r="7" fill="${b}"/><circle cx="79" cy="30" r="3.4" fill="#fff3c4"/>`,
  serpent: (b, d) => `
    <path d="M14 74 Q40 84 58 66 Q76 48 60 36 Q46 26 58 14" stroke="${d}" stroke-width="15" fill="none" stroke-linecap="round"/>
    <path d="M14 74 Q40 84 58 66 Q76 48 60 36 Q46 26 58 14" stroke="${b}" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.7"/>
    <circle cx="60" cy="13" r="10" fill="${d}"/>
    <path d="M52 6 L44 -2 L56 2 Z" fill="${b}"/><circle cx="63" cy="11" r="2.8" fill="#fff"/>
    <path d="M68 16 L78 20 L68 22 Z" fill="#ff5a7a"/>`,
  sprite: (b, d) => `
    <ellipse cx="34" cy="34" rx="18" ry="9" fill="${b}" opacity="0.75" transform="rotate(-28 34 34)"/>
    <ellipse cx="66" cy="34" rx="18" ry="9" fill="${b}" opacity="0.75" transform="rotate(28 66 34)"/>
    <ellipse cx="50" cy="54" rx="13" ry="18" fill="${d}"/>
    <circle cx="50" cy="32" r="12" fill="${d}"/>
    <path d="M50 20 Q44 6 34 8 Q44 16 46 22 Z" fill="${b}"/><path d="M50 20 Q56 6 66 8 Q56 16 54 22 Z" fill="${b}"/>
    <circle cx="45" cy="31" r="2.6" fill="#fff"/><circle cx="55" cy="31" r="2.6" fill="#fff"/>
    <circle cx="50" cy="56" r="6" fill="${b}"/><circle cx="50" cy="56" r="2.8" fill="#fff"/>`,
  plant: (b, d) => `
    <path d="M50 82 Q46 54 50 34" stroke="${d}" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M48 58 Q24 54 16 34 Q40 36 48 50 Z" fill="${b}"/>
    <path d="M52 48 Q76 44 84 24 Q60 26 52 40 Z" fill="${b}"/>
    <circle cx="50" cy="26" r="15" fill="${d}"/>
    <path d="M38 16 L34 2 L46 12 Z" fill="${b}"/><path d="M62 16 L66 2 L54 12 Z" fill="${b}"/>
    <circle cx="44" cy="25" r="2.8" fill="#fff"/><circle cx="56" cy="25" r="2.8" fill="#fff"/>
    <path d="M30 82 L70 82 L64 70 L36 70 Z" fill="${d}"/>`,
  stag: (b, d) => `
    <ellipse cx="48" cy="58" rx="25" ry="15" fill="${d}"/>
    <path d="M66 50 L78 28 L88 34 L76 56 Z" fill="${d}"/>
    <path d="M78 28 Q70 10 56 8 M78 28 Q82 8 94 6 M66 14 L60 4 M86 14 L92 4" stroke="${b}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="84" cy="34" r="2.8" fill="#fff"/>
    <rect x="32" y="68" width="7" height="14" rx="3" fill="${d}"/><rect x="58" y="68" width="7" height="14" rx="3" fill="${d}"/>
    <path d="M38 48 L48 40 L58 48 L48 60 Z" fill="${b}"/>`,
  spirit: (b, d) => `
    <path d="M50 6 Q76 18 74 46 Q72 66 62 82 L54 68 L46 82 L38 68 L30 80 Q26 60 28 42 Q30 16 50 6 Z" fill="${d}"/>
    <ellipse cx="41" cy="34" rx="4.5" ry="7" fill="${b}"/><ellipse cx="59" cy="34" rx="4.5" ry="7" fill="${b}"/>
    <ellipse cx="50" cy="52" rx="5" ry="8" fill="${b}" opacity="0.8"/>
    <path d="M28 44 Q12 50 10 64 Q22 62 30 54 Z" fill="${d}"/><path d="M72 44 Q88 50 90 64 Q78 62 70 54 Z" fill="${d}"/>`,
  dragon: (b, d) => `
    <path d="M44 40 Q12 14 4 40 Q24 44 36 54 Z" fill="${b}"/>
    <path d="M58 38 Q88 8 98 34 Q78 40 66 50 Z" fill="${b}"/>
    <path d="M30 78 Q34 48 52 40 Q72 34 78 20 L88 28 Q80 46 64 54 Q50 62 48 78 Z" fill="${d}"/>
    <path d="M78 20 L70 6 L84 14 Z" fill="${b}"/><circle cx="80" cy="24" r="3" fill="#fff"/>
    <path d="M38 66 Q50 72 62 64" stroke="${b}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M30 78 Q16 80 10 70 Q22 68 30 70 Z" fill="${b}"/>`,
  bolt: (b, d) => `
    <path d="M56 2 L26 48 L46 48 L38 82 L74 34 L52 34 Z" fill="${b}"/>
    <path d="M56 2 L26 48 L46 48 L38 82 L74 34 L52 34 Z" fill="none" stroke="#fff" stroke-width="2" opacity="0.65"/>
    <circle cx="22" cy="24" r="4" fill="${b}"/><circle cx="80" cy="62" r="5" fill="${b}"/><circle cx="70" cy="14" r="3" fill="#fff"/>`,
  well: (b, d) => `
    <path d="M62 6 Q40 20 42 40 Q44 58 62 68 Q44 66 32 52 Q20 36 30 20 Q42 6 62 6 Z" fill="${b}"/>
    <ellipse cx="50" cy="74" rx="30" ry="8" fill="${d}"/>
    <ellipse cx="50" cy="72" rx="22" ry="5" fill="${b}" opacity="0.8"/>
    <circle cx="74" cy="22" r="3" fill="#fff"/><circle cx="84" cy="40" r="2.4" fill="${b}"/>`,
  anvil: (b, d) => `
    <path d="M14 34 L64 34 L88 22 L86 38 L64 46 L58 58 L66 58 L66 70 L34 70 L34 58 L42 58 L38 46 L14 44 Z" fill="${d}"/>
    <path d="M50 6 L54 18 L66 20 L56 28 L58 40 L50 32 L42 40 L44 28 L34 20 L46 18 Z" fill="${b}"/>
    <rect x="28" y="72" width="44" height="7" rx="3" fill="${d}"/>`,
  stars: (b, d) => `
    <path d="M30 8 L35 24 L52 26 L39 36 L43 52 L30 43 L17 52 L21 36 L8 26 L25 24 Z" fill="${b}"/>
    <path d="M68 30 L72 42 L85 43 L75 51 L78 64 L68 56 L58 64 L61 51 L51 43 L64 42 Z" fill="${b}" opacity="0.9"/>
    <path d="M78 4 L81 13 L90 14 L83 20 L85 29 L78 24 L71 29 L73 20 L66 14 L75 13 Z" fill="#fff"/>
    <path d="M14 66 Q50 56 88 70" stroke="${d}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  dawn: (b, d) => `
    <circle cx="50" cy="52" r="20" fill="${b}"/>
    <path d="M50 14 L50 26 M22 26 L30 34 M78 26 L70 34 M12 52 L24 52 M88 52 L76 52" stroke="${b}" stroke-width="5" stroke-linecap="round"/>
    <path d="M6 76 Q30 64 50 74 Q70 64 94 76 L94 84 L6 84 Z" fill="${d}"/>`,
  meteor: (b, d) => `
    <circle cx="64" cy="56" r="19" fill="${d}"/>
    <circle cx="57" cy="50" r="5" fill="${b}"/><circle cx="72" cy="62" r="4" fill="${b}"/>
    <path d="M52 42 L14 10 L34 14 L22 26 L42 28 L34 40 Z" fill="${b}"/>
    <path d="M44 36 L8 26 L30 34 Z" fill="${b}" opacity="0.75"/>`,
};

// Full art panel for a card: gradient sky, glow, motes, silhouette.
export function artSVG(card) {
  const [deep, bright] = card.hue;
  const uid = `a${++artSeq}`;
  const seed = [...card.id].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  return `<svg class="art" viewBox="0 0 100 84" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${bright}"/><stop offset="1" stop-color="${deep}"/>
      </linearGradient>
      <radialGradient id="${uid}g" cx="0.5" cy="0.42" r="0.55">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.5"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="100" height="84" fill="url(#${uid})"/>
    <rect width="100" height="84" fill="url(#${uid}g)"/>
    ${motes(seed, '#ffffff')}
    ${SILHOUETTES[card.kind] ? SILHOUETTES[card.kind](bright, deep) : ''}
  </svg>`;
}

// Hero portraits, same procedural style: the Lantern Keeper (you) and
// the three rivals share one painter with different palettes and crowns.
export function heroSVG(who) {
  const P = {
    keeper: { robe: '#0e5e63', trim: '#ffc93c', skin: '#ffd9b0', hair: '#3a2410', crown: 'lantern' },
    pip:    { robe: '#7a2a5e', trim: '#ff8ac2', skin: '#ffc4d6', hair: '#4d0f38', crown: 'horns' },
    vex:    { robe: '#3d1e6e', trim: '#b78cff', skin: '#e6d4ff', hair: '#180a38', crown: 'hood' },
    morvane:{ robe: '#5e0f1e', trim: '#ff5a7a', skin: '#ffd9d9', hair: '#2a050d', crown: 'crown' },
  }[who] || {};
  const crown = {
    lantern: `<rect x="76" y="30" width="5" height="26" rx="2" fill="${P.trim}"/><rect x="69" y="12" width="19" height="22" rx="5" fill="${P.trim}"/><circle cx="78.5" cy="23" r="6" fill="#fff3c4"/>`,
    horns: `<path d="M34 22 Q24 6 12 8 Q26 16 30 28 Z" fill="${P.trim}"/><path d="M66 22 Q76 6 88 8 Q74 16 70 28 Z" fill="${P.trim}"/>`,
    hood: `<path d="M50 2 Q78 10 76 40 L66 40 Q68 16 50 12 Q32 16 34 40 L24 40 Q22 10 50 2 Z" fill="${P.hair}"/>`,
    crown: `<path d="M32 24 L36 6 L46 18 L50 4 L54 18 L64 6 L68 24 Z" fill="${P.trim}"/><circle cx="50" cy="16" r="3.4" fill="#ff5a7a"/>`,
  }[P.crown] || '';
  return `<svg class="hero-art" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="${P.robe}"/>
    <circle cx="50" cy="50" r="48" fill="none" stroke="${P.trim}" stroke-width="3"/>
    <path d="M18 100 Q24 68 50 66 Q76 68 82 100 Z" fill="${P.robe}"/>
    <path d="M38 68 L50 84 L62 68 L56 66 L50 74 L44 66 Z" fill="${P.trim}"/>
    <circle cx="50" cy="42" r="19" fill="${P.skin}"/>
    <path d="M31 40 Q32 20 50 20 Q68 20 69 40 Q60 28 50 28 Q40 28 31 40 Z" fill="${P.hair}"/>
    <circle cx="43" cy="43" r="2.8" fill="#241408"/><circle cx="57" cy="43" r="2.8" fill="#241408"/>
    <path d="M43 53 Q50 58 57 53" stroke="#241408" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${crown}
  </svg>`;
}
