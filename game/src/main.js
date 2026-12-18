// Lanternfall Duel — game logic, rendering, rival AI and input.
//
// A one-on-one card duel: you (the Lantern Keeper) against a rival hero.
// Each round your energy grows by one; spend it on minions and spells,
// attack with ready minions, and bring the rival's life to zero first.
// Keywords: RUSH (attacks immediately), GUARD (must be attacked first),
// DRAIN (damage dealt heals your hero). Three rival difficulties, a
// battle log, combo bonuses, synthesised sound and a persistent record.
//
// Screenshot states are deterministic: ?shot=title|start|play|victory|defeat
// (&seed=N for the shuffle, &fast=1 to speed the rival up for testing).

import { CARDS, CARD_BY_ID, DECK_RECIPE, HARD_SWAPS, SUITS, artSVG, heroSVG } from './cards.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const FAST = params.has('fast');
const BOARD_MAX = 5;
const HAND_MAX = 8;

const DIFFS = {
  cozy:     { label: 'Cozy',     rival: 'Pip the Imp',    hero: 'pip',     hp: 26, title: 'the giggling imp' },
  standard: { label: 'Standard', rival: 'Warden Vex',     hero: 'vex',     hp: 30, title: 'keeper of the dark gate' },
  sharp:    { label: 'Sharp',    rival: 'Queen Morvane',  hero: 'morvane', hp: 34, title: 'the lantern thief' },
};

// ---------------------------------------------------------------- rng
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(Number(params.get('seed')) || (Date.now() % 2147483647));
const shuffle = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, FAST ? Math.min(ms, 70) : ms));

// ------------------------------------------------------- persistent record
const store = {
  load() {
    try { return JSON.parse(localStorage.getItem('lanternfall-duel')) || {}; }
    catch { return {}; }
  },
  save(patch) {
    const next = { ...store.load(), ...patch };
    try { localStorage.setItem('lanternfall-duel', JSON.stringify(next)); } catch { /* private mode */ }
    return next;
  },
};

// ---------------------------------------------------------------- state
let uidSeq = 0;
let generation = 0; // bumped on restart so a stale rival turn stops itself

function freshSide(hp) {
  return { hp, maxHp: hp, energy: 0, maxEnergy: 0, deck: [], hand: [], board: [], fatigue: 0 };
}

let G = null;
function blankGame(diff) {
  return {
    diff, phase: 'title', round: 1, active: 'player', busy: false,
    player: freshSide(30), enemy: freshSide(DIFFS[diff].hp),
    log: [], actions: 0, cardsPlayed: 0, damageDealt: 0,
    selectedHand: null, selectedAttacker: null, pendingSpell: null, cursor: null,
    winner: null, shot: false,
  };
}

function buildDeck(side, diff) {
  const ids = [];
  for (const [id, copies] of DECK_RECIPE) for (let i = 0; i < copies; i++) ids.push(id);
  if (side === 'enemy' && diff === 'sharp') {
    for (const [from, to] of HARD_SWAPS) {
      const i = ids.indexOf(from);
      if (i >= 0) ids[i] = to;
    }
  }
  return shuffle(ids);
}

function makeMinion(cardId, { ready = false } = {}) {
  const c = CARD_BY_ID[cardId];
  return {
    uid: ++uidSeq, cardId, atk: c.atk, hp: c.hp, maxHp: c.hp,
    kw: [...(c.kw || [])], ready, sick: !ready && !(c.kw || []).includes('rush'),
  };
}

function newGame(diff) {
  generation++;
  G = blankGame(diff);
  G.phase = 'play';
  G.player.deck = buildDeck('player', diff);
  G.enemy.deck = buildDeck('enemy', diff);
  for (let i = 0; i < 5; i++) drawCard('player', true);
  for (let i = 0; i < 4; i++) drawCard('enemy', true);
  addLog(`The duel begins — ${DIFFS[diff].rival} lights the far lantern.`, 'system');
  startTurn('player', { first: true });
  hideSheets();
  render();
}

// ---------------------------------------------------------------- helpers
const other = (side) => (side === 'player' ? 'enemy' : 'player');
const sideName = (side) => (side === 'player' ? 'You' : DIFFS[G.diff].rival);
const hasKw = (m, kw) => m.kw.includes(kw);

function addLog(text, cls = '') {
  G.log.push({ text, cls });
  if (G.log.length > 40) G.log.shift();
}

let toastTimer = 0;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 1900);
}

function floater(key, text, cls = '') {
  const table = $('#table');
  const el = table.querySelector(`[data-key="${key}"]`);
  if (!el) return;
  const t = table.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = `floater ${cls}`;
  f.textContent = text;
  f.style.left = `${r.left - t.left + r.width / 2}px`;
  f.style.top = `${r.top - t.top + r.height / 2}px`;
  $('#floaters').appendChild(f);
  setTimeout(() => f.remove(), 1100);
}

function drawCard(side, silent = false) {
  const S = G[side];
  if (S.deck.length === 0) {
    S.fatigue++;
    addLog(`${sideName(side)}'s deck is empty — fatigue for ${S.fatigue}!`, side === 'enemy' ? 'enemy' : '');
    damageHero(side, S.fatigue);
    return null;
  }
  const id = S.deck.pop();
  if (S.hand.length >= HAND_MAX) {
    addLog(`${CARD_BY_ID[id].name} burns away — hand is full.`, side === 'enemy' ? 'enemy' : '');
    return null;
  }
  S.hand.push(id);
  if (!silent && side === 'player') sfx.draw();
  return id;
}

function healHero(side, amount) {
  const S = G[side];
  const healed = Math.min(amount, S.maxHp - S.hp);
  if (healed > 0) {
    S.hp += healed;
    floater(`${side}-hero`, `+${healed}`, 'heal');
    sfx.heal();
  }
  return healed;
}

function damageHero(side, amount) {
  const S = G[side];
  S.hp -= amount;
  floater(`${side}-hero`, `-${amount}`);
  if (side === 'player') sfx.hurt();
  checkEnd();
}

function damageMinion(side, minion, amount) {
  minion.hp -= amount;
  floater(`m${minion.uid}`, `-${amount}`);
}

function sweepDead() {
  for (const side of ['player', 'enemy']) {
    const dead = G[side].board.filter((m) => m.hp <= 0);
    for (const m of dead) addLog(`${CARD_BY_ID[m.cardId].name} is snuffed out.`, side === 'enemy' ? 'enemy' : '');
    G[side].board = G[side].board.filter((m) => m.hp > 0);
    if (G.selectedAttacker && dead.some((m) => m.uid === G.selectedAttacker)) G.selectedAttacker = null;
  }
}

function checkEnd() {
  if (G.phase !== 'play') return;
  if (G.enemy.hp <= 0) endGame(true);
  else if (G.player.hp <= 0) endGame(false);
}

// ------------------------------------------------------------- turn flow
function startTurn(side, { first = false } = {}) {
  const S = G[side];
  G.active = side;
  G.actions = 0;
  G.selectedHand = null; G.selectedAttacker = null; G.pendingSpell = null; G.cursor = null;
  S.maxEnergy = Math.min(10, G.round + 1);
  S.energy = S.maxEnergy;
  for (const m of S.board) { m.ready = true; m.sick = false; }
  if (!first) drawCard(side);
  else if (side === 'enemy') drawCard(side); // rival draws on their first turn
  addLog(side === 'player' ? `— Round ${G.round}: your turn (${S.energy} energy) —`
                           : `— ${DIFFS[G.diff].rival}'s turn —`, 'system');
  if (side === 'player' && !first) sfx.turn();
}

function endTurn() {
  if (G.phase !== 'play' || G.busy) return;
  if (G.active === 'player') {
    G.busy = true;
    render();
    rivalTurn(generation);
  } else {
    G.round++;
    G.busy = false;
    startTurn('player');
    render();
  }
}

// ------------------------------------------------------------- playing cards
const TARGETED = { dmg3: 'any', dmg6: 'any', buff33: 'friendly' };

function canPlay(side, card) {
  const S = G[side];
  if (card.cost > S.energy) return 'Not enough energy.';
  if (card.type === 'minion' && S.board.length >= BOARD_MAX) return 'Your board is full (5).';
  if (card.fx === 'buff33' && S.board.length === 0) return 'No friendly minion to bless.';
  return null;
}

// target: { kind:'hero', side } | { kind:'minion', side, uid } | null
function playCard(side, handIdx, target = null) {
  const S = G[side];
  const cardId = S.hand[handIdx];
  if (!cardId) return false;
  const card = CARD_BY_ID[cardId];
  if (canPlay(side, card)) return false;
  S.hand.splice(handIdx, 1);
  S.energy -= card.cost;
  if (side === 'player') { G.actions++; G.cardsPlayed++; }
  const who = side === 'player' ? 'You play' : `${DIFFS[G.diff].rival} plays`;
  addLog(`${who} ${card.name} (${card.cost}◆).`, side === 'enemy' ? 'enemy' : '');

  if (card.type === 'minion') {
    const m = makeMinion(cardId);
    m.spawn = true;
    S.board.push(m);
    sfx.play();
    applyFx(side, card, target, m);
  } else {
    sfx.spell();
    applyFx(side, card, target, null);
  }
  sweepDead();
  checkEnd();
  maybeCombo(side);
  render();
  return true;
}

function applyFx(side, card, target, selfMinion) {
  const foe = other(side);
  const hitTarget = (amount) => {
    if (!target) return;
    if (target.kind === 'hero') {
      addLog(`${card.name} hits ${sideName(target.side)} for ${amount}.`, side === 'enemy' ? 'enemy' : '');
      if (side === 'player' && target.side === 'enemy') G.damageDealt += amount;
      damageHero(target.side, amount);
    } else {
      const m = G[target.side].board.find((x) => x.uid === target.uid);
      if (m) {
        addLog(`${card.name} hits ${CARD_BY_ID[m.cardId].name} for ${amount}.`, side === 'enemy' ? 'enemy' : '');
        damageMinion(target.side, m, amount);
      }
    }
  };
  switch (card.fx) {
    case 'heal2': healHero(side, 2); break;
    case 'heal3': healHero(side, 3); break;
    case 'draw1': drawCard(side); break;
    case 'dmg3': hitTarget(3); break;
    case 'dmg6': hitTarget(6); break;
    case 'heal6draw1': healHero(side, 6); drawCard(side); break;
    case 'draw3heal3': drawCard(side); drawCard(side); drawCard(side); healHero(side, 3); break;
    case 'aoe2': {
      addLog(`Starfall rains on ${sideName(foe)}'s board!`, side === 'enemy' ? 'enemy' : '');
      for (const m of [...G[foe].board]) damageMinion(foe, m, 2);
      break;
    }
    case 'buff33': {
      const m = target && G[target.side].board.find((x) => x.uid === target.uid);
      if (m) {
        m.atk += 3; m.hp += 3; m.maxHp += 3; m.buffed = true;
        floater(`m${m.uid}`, '+3/+3', 'buff');
        addLog(`${CARD_BY_ID[m.cardId].name} grows to ${m.atk}/${m.hp}.`, side === 'enemy' ? 'enemy' : '');
      }
      break;
    }
    default: break;
  }
  void selfMinion;
}

function maybeCombo(side) {
  if (side === 'player' && G.actions >= 3) sfx.combo(G.actions);
}

// ------------------------------------------------------------- attacking
function guardWall(side) {
  return G[side].board.filter((m) => hasKw(m, 'guard'));
}

// Returns an error string, or null when the attack is legal.
function attackError(side, attacker, target) {
  if (!attacker.ready || attacker.sick) return 'That minion cannot attack yet.';
  const foe = other(side);
  const guards = guardWall(foe);
  if (guards.length) {
    const ok = target.kind === 'minion' && guards.some((g) => g.uid === target.uid);
    if (!ok) return 'A GUARD minion blocks the way!';
  }
  return null;
}

function attack(side, attackerUid, target) {
  const foe = other(side);
  const attacker = G[side].board.find((m) => m.uid === attackerUid);
  if (!attacker || attackError(side, attacker, target)) return false;
  attacker.ready = false;
  if (side === 'player') G.actions++;
  // Combo: your third and later actions each turn hit for +1.
  const bonus = side === 'player' && G.actions >= 3 ? 1 : 0;
  const dmg = attacker.atk + bonus;
  const aName = CARD_BY_ID[attacker.cardId].name;
  sfx.attack();
  attacker.lunge = true;

  if (target.kind === 'hero') {
    addLog(`${aName} strikes ${sideName(foe)} for ${dmg}${bonus ? ' (combo +1!)' : ''}.`,
      side === 'enemy' ? 'enemy' : '');
    if (side === 'player') G.damageDealt += dmg;
    damageHero(foe, dmg);
  } else {
    const defender = G[foe].board.find((m) => m.uid === target.uid);
    if (!defender) return false;
    defender.shake = true;
    addLog(`${aName} (${attacker.atk}/${attacker.hp}) clashes with ` +
      `${CARD_BY_ID[defender.cardId].name} (${defender.atk}/${defender.hp}).`,
      side === 'enemy' ? 'enemy' : '');
    damageMinion(foe, defender, dmg);
    damageMinion(side, attacker, defender.atk);
  }
  if (hasKw(attacker, 'drain') && attacker.hp > 0) healHero(side, dmg);
  maybeCombo(side);
  sweepDead();
  checkEnd();
  render();
  return true;
}

// ------------------------------------------------------------- rival AI
function aiPickCard() {
  const S = G.enemy;
  const playable = S.hand
    .map((id, i) => ({ i, card: CARD_BY_ID[id] }))
    .filter(({ card }) => !canPlay('enemy', card));
  if (!playable.length) return null;
  const diff = G.diff;

  if (diff === 'cozy') {
    if (rng() < 0.12) return null; // Pip daydreams sometimes
    return playable[Math.floor(rng() * playable.length)];
  }
  // Hold healing until it matters (standard and sharp).
  const sensible = playable.filter(({ card }) => {
    if (card.fx === 'heal6draw1' && S.hp > S.maxHp - 5) return false;
    if (card.fx === 'aoe2' && G.player.board.length < 2) return false;
    return true;
  });
  const pool = sensible.length ? sensible : playable.filter(({ card }) => card.type === 'minion');
  if (!pool.length) return null;
  // Removal first when it kills something scary (sharp), else priciest card.
  if (diff === 'sharp') {
    const removal = pool.find(({ card }) =>
      (card.fx === 'dmg3' || card.fx === 'dmg6') &&
      G.player.board.some((m) => m.atk >= 4 && m.hp <= (card.fx === 'dmg3' ? 3 : 6)));
    if (removal) return removal;
  }
  return pool.sort((a, b) => b.card.cost - a.card.cost)[0];
}

function aiSpellTarget(card) {
  const S = G.enemy;
  if (card.fx === 'buff33') {
    const best = [...S.board].sort((a, b) => b.atk - a.atk)[0];
    return best ? { kind: 'minion', side: 'enemy', uid: best.uid } : null;
  }
  if (card.fx === 'dmg3' || card.fx === 'dmg6') {
    const amount = card.fx === 'dmg3' ? 3 : 6;
    if (G.player.hp <= amount) return { kind: 'hero', side: 'player' }; // lethal
    const killable = G.player.board
      .filter((m) => m.hp <= amount && m.atk >= 3)
      .sort((a, b) => b.atk - a.atk)[0];
    if (killable && G.diff !== 'cozy') return { kind: 'minion', side: 'player', uid: killable.uid };
    return { kind: 'hero', side: 'player' };
  }
  return null;
}

function aiPickAttack(attacker) {
  const guards = guardWall('player');
  if (guards.length) {
    const g = guards.sort((a, b) => a.hp - b.hp)[0];
    return { kind: 'minion', side: 'player', uid: g.uid };
  }
  const board = G.player.board;
  if (G.player.hp <= attacker.atk) return { kind: 'hero', side: 'player' }; // lethal
  if (G.diff === 'cozy') {
    if (board.length && rng() < 0.3) {
      const m = board[Math.floor(rng() * board.length)];
      return { kind: 'minion', side: 'player', uid: m.uid };
    }
    return { kind: 'hero', side: 'player' };
  }
  // Favourable trade: kill a real threat and live, or trade up.
  const trade = board
    .filter((m) => m.hp <= attacker.atk && m.atk >= 3 &&
      (defenderSurvives(attacker, m) || m.atk > attacker.atk || G.diff === 'sharp'))
    .sort((a, b) => b.atk - a.atk)[0];
  if (trade && (G.diff === 'sharp' || rng() < 0.75)) {
    return { kind: 'minion', side: 'player', uid: trade.uid };
  }
  return { kind: 'hero', side: 'player' };
}
const defenderSurvives = (attacker, defender) => attacker.hp > defender.atk;

async function rivalTurn(gen) {
  const alive = () => gen === generation && G.phase === 'play';
  startTurn('enemy');
  render();
  await sleep(750);
  // Play cards until nothing sensible is affordable.
  for (let guard = 0; guard < 12 && alive(); guard++) {
    const pick = aiPickCard();
    if (!pick) break;
    playCard('enemy', pick.i, aiSpellTarget(pick.card));
    render();
    await sleep(720);
  }
  // Attack with everything ready.
  for (const m of [...G.enemy.board]) {
    if (!alive()) return;
    if (!m.ready || m.sick || !G.enemy.board.includes(m)) continue;
    attack('enemy', m.uid, aiPickAttack(m));
    render();
    await sleep(720);
  }
  if (!alive()) return;
  await sleep(350);
  G.round++;
  G.busy = false;
  startTurn('player');
  render();
}

// ------------------------------------------------------------- end of duel
function endGame(playerWon, conceded = false) {
  if (G.phase !== 'play') return;
  G.phase = 'over';
  G.winner = playerWon ? 'player' : 'enemy';
  G.busy = false;
  addLog(playerWon ? 'The rival lantern goes dark. Victory!'
                   : conceded ? 'You concede the duel.' : 'Your lantern goes dark…', 'system');
  if (!G.shot) {
    const rec = store.load();
    store.save({
      wins: (rec.wins || 0) + (playerWon ? 1 : 0),
      losses: (rec.losses || 0) + (playerWon ? 0 : 1),
      bestWinRounds: playerWon
        ? Math.min(rec.bestWinRounds || 999, G.round) : rec.bestWinRounds,
    });
  }
  if (playerWon) sfx.win(); else sfx.lose();
  render();
  showEnd(playerWon, conceded);
}

function showEnd(playerWon, conceded = false) {
  const stars = playerWon ? (G.player.hp >= 18 ? 3 : G.player.hp >= 8 ? 2 : 1) : 0;
  const title = $('#end-title');
  title.textContent = playerWon ? '🏆 VICTORY!' : '💀 DEFEAT';
  title.className = playerWon ? 'win' : 'lose';
  const starEl = $('#end-stars');
  starEl.textContent = playerWon ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '☆☆☆';
  starEl.className = playerWon ? '' : 'dim';
  $('#end-summary').textContent = playerWon
    ? `${DIFFS[G.diff].rival}'s lantern sputters out in round ${G.round}. ` +
      `You kept ${Math.max(0, G.player.hp)} life burning.`
    : conceded
      ? `You bow out in round ${G.round}. ${DIFFS[G.diff].rival} keeps the light — this time.`
      : `Your lantern goes dark in round ${G.round}. ${DIFFS[G.diff].rival} wins with ` +
        `${Math.max(0, G.enemy.hp)} life to spare.`;
  const rec = store.load();
  $('#end-stats').innerHTML =
    `Cards played <b>${G.cardsPlayed}</b> · Damage dealt <b>${G.damageDealt}</b> · ` +
    `Rounds <b>${G.round}</b><br>All-time record: <b>${rec.wins || 0}W – ${rec.losses || 0}L</b>` +
    (rec.bestWinRounds && rec.bestWinRounds < 999 ? ` · Fastest win: round <b>${rec.bestWinRounds}</b>` : '');
  // Lantern-paper confetti on a win (deterministic positions).
  const confetti = $('#end-confetti');
  confetti.innerHTML = '';
  if (playerWon) {
    const colors = ['#ffe14d', '#ff7a3c', '#5ee06e', '#38b6ff', '#ff8ac2'];
    const crng = mulberry32(7);
    for (let i = 0; i < 46; i++) {
      const piece = document.createElement('i');
      piece.style.left = `${crng() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDuration = `${1.6 + crng() * 1.8}s`;
      piece.style.animationDelay = `${crng() * 0.7}s`;
      confetti.appendChild(piece);
    }
  }
  $('#end-screen').classList.remove('hidden');
}

// ------------------------------------------------------------- rendering
function heroHTML(side) {
  const S = G[side];
  const isPlayer = side === 'player';
  const name = isPlayer ? 'You' : DIFFS[G.diff].rival;
  const title = isPlayer ? 'the Lantern Keeper' : DIFFS[G.diff].title;
  const hero = isPlayer ? 'keeper' : DIFFS[G.diff].hero;
  const gems = Array.from({ length: S.maxEnergy }, (_, i) =>
    `<span class="gem${i < S.energy ? ' full' : ''}"></span>`).join('');
  return `
    <div class="portrait">${heroSVG(hero)}</div>
    <div>
      <div class="hero-name">${name}</div>
      <div class="hero-title">${title}</div>
      <div class="life-wrap"><span class="life-heart">❤️</span>
        <span class="life-num${S.hp <= 8 ? ' low' : ''}">${Math.max(0, S.hp)}</span></div>
      <div class="energy-line"><span class="energy-num">◆ ${S.energy}/${S.maxEnergy}</span>
        <span class="energy-gems">${gems}</span></div>
    </div>`;
}

function handCardHTML(cardId, i) {
  const c = CARD_BY_ID[cardId];
  const S = G.player;
  const playable = G.phase === 'play' && G.active === 'player' && !G.busy && !canPlay('player', c);
  const n = S.hand.length;
  const mid = (n - 1) / 2;
  const tilt = (i - mid) * 4;
  const dip = Math.abs(i - mid) * 5;
  const overlap = n > 6 ? -34 : n > 5 ? -24 : -14;
  const suit = SUITS[c.suit];
  const badges = c.type === 'minion'
    ? `<span class="badge atk">⚔${c.atk}</span><span class="badge hp">♥${c.hp}</span>` : '';
  return `<article class="hand-card ${c.type === 'spell' ? 'spell-card' : ''} ` +
    `${playable ? 'playable' : 'unplayable'} ${G.selectedHand === i ? 'selected' : ''}"
    data-hand="${i}" data-key="hand${i}" role="button" tabindex="-1"
    aria-label="${c.name}, cost ${c.cost}${c.type === 'minion' ? `, ${c.atk} attack ${c.hp} health` : ''}. ${c.text}"
    style="--tilt:${tilt}deg;--dip:${dip}px;--overlap:${overlap}px">
    <span class="cost-gem"><span>${c.cost}</span></span>
    <span class="key-num">${i + 1}</span>
    ${artSVG(c)}
    <div class="c-name">${c.name}</div>
    <div class="c-suit" style="color:${suit.color}">${suit.glyph} ${suit.label} ${c.type}</div>
    <p class="c-text">${c.text}</p>
    ${badges}
  </article>`;
}

function minionHTML(side, m) {
  const c = CARD_BY_ID[m.cardId];
  const isPlayer = side === 'player';
  const ready = isPlayer && G.active === 'player' && !G.busy && m.ready && !m.sick && G.phase === 'play';
  const targetable = isTargetable(side, m);
  const kw = m.kw.map((k) => k.toUpperCase()).join(' · ');
  const classes = ['minion',
    ready ? 'ready' : '', targetable ? 'targetable' : '',
    G.selectedAttacker === m.uid ? 'selected' : '',
    G.cursor === `m${m.uid}` ? 'cursor' : '',
    m.sick && !m.ready ? 'sleeping' : '',
    hasKw(m, 'guard') ? 'guard' : '',
    m.spawn ? 'spawn' : '', m.lunge ? 'lunge' : '', m.shake ? 'shake' : '',
  ].join(' ');
  return `<article class="${classes}" data-minion="${m.uid}" data-side="${side}" data-key="m${m.uid}"
    role="button" aria-label="${c.name}, ${m.atk} attack, ${m.hp} health${kw ? ', ' + kw : ''}"
    style="--lunge-y:${isPlayer ? -30 : 30}px">
    ${artSVG(c)}
    <div class="m-name">${c.name}</div>
    <div class="m-kw">${kw || SUITS[c.suit].label}</div>
    <span class="badge atk${m.buffed ? ' buffed' : ''}">⚔${m.atk}</span>
    <span class="badge hp${m.hp < m.maxHp ? ' hurt' : ''}${m.buffed ? ' buffed' : ''}">♥${m.hp}</span>
  </article>`;
}

// Is this minion a legal click target right now (spell or attack)?
function isTargetable(side, m) {
  if (G.phase !== 'play' || G.active !== 'player' || G.busy) return false;
  if (G.pendingSpell !== null) {
    const card = CARD_BY_ID[G.player.hand[G.pendingSpell]];
    if (!card) return false;
    return TARGETED[card.fx] === 'any' || side === 'player';
  }
  if (G.selectedAttacker !== null && side === 'enemy') {
    const attacker = G.player.board.find((x) => x.uid === G.selectedAttacker);
    return attacker && !attackError('player', attacker, { kind: 'minion', side, uid: m.uid });
  }
  return false;
}

function heroTargetable(side) {
  if (G.phase !== 'play' || G.active !== 'player' || G.busy) return false;
  if (G.pendingSpell !== null) {
    const card = CARD_BY_ID[G.player.hand[G.pendingSpell]];
    return card && TARGETED[card.fx] === 'any';
  }
  if (G.selectedAttacker !== null && side === 'enemy') {
    const attacker = G.player.board.find((x) => x.uid === G.selectedAttacker);
    return attacker && !attackError('player', attacker, { kind: 'hero', side });
  }
  return false;
}

function hintText() {
  if (G.phase === 'over') return G.winner === 'player' ? 'Victory! The light is yours.' : 'Defeat — duel again?';
  if (G.active === 'enemy') return `${DIFFS[G.diff].rival} is plotting…`;
  if (G.pendingSpell !== null) {
    const card = CARD_BY_ID[G.player.hand[G.pendingSpell]];
    return card && TARGETED[card.fx] === 'friendly'
      ? `Choose a friendly minion for ${card.name}.`
      : `Choose a target for ${card ? card.name : 'the spell'} — hero or minion.`;
  }
  if (G.selectedAttacker !== null) return 'Now click a glowing target to attack!';
  const ready = G.player.board.some((m) => m.ready && !m.sick);
  const playable = G.player.hand.some((id) => !canPlay('player', CARD_BY_ID[id]));
  if (ready && playable) return 'Play a glowing card, or click a green minion to attack.';
  if (ready) return 'Click a green minion, then a target, to attack.';
  if (playable) return 'Click a glowing card to play it.';
  return 'Nothing left to do — end your turn (E).';
}

function render() {
  // heroes
  for (const side of ['player', 'enemy']) {
    const el = $(`#${side}-hero`);
    el.innerHTML = heroHTML(side);
    el.dataset.key = `${side}-hero`;
    el.classList.toggle('targetable', heroTargetable(side));
    el.classList.toggle('cursor', G.cursor === `${side}-hero`);
    el.classList.toggle('active-turn', G.phase === 'play' && G.active === side);
  }
  // rival hand (backs) + decks
  const eh = $('#enemy-hand');
  const backs = G.enemy.hand.map((_, i) => {
    const mid = (G.enemy.hand.length - 1) / 2;
    return `<div class="card-back" style="--tilt:${(mid - i) * 4}deg;--dip:${Math.abs(i - mid) * 5}px">🏮</div>`;
  }).join('');
  eh.innerHTML = backs + `<span class="hand-count">🂠 ${G.enemy.hand.length} cards</span>`;
  $('#enemy-deck').textContent = `🂠 ${G.enemy.deck.length}`;
  $('#player-deck').textContent = `🂠 ${G.player.deck.length}`;
  // boards + hand
  $('#enemy-board').innerHTML = G.enemy.board.map((m) => minionHTML('enemy', m)).join('');
  $('#player-board').innerHTML = G.player.board.map((m) => minionHTML('player', m)).join('');
  $('#player-hand').innerHTML = G.player.hand.map((id, i) => handCardHTML(id, i)).join('');
  for (const side of ['player', 'enemy']) {
    for (const m of G[side].board) { m.spawn = false; m.lunge = false; m.shake = false; }
  }
  // midline + rail
  const banner = $('#turn-banner');
  banner.textContent = G.phase === 'over'
    ? (G.winner === 'player' ? '🏆 VICTORY' : '💀 DEFEAT')
    : G.active === 'player' ? `⚔ YOUR TURN · ROUND ${G.round}` : `${DIFFS[G.diff].rival.toUpperCase()} IS THINKING…`;
  banner.classList.toggle('enemy', G.active === 'enemy' && G.phase === 'play');
  $('#hint').textContent = hintText();
  const combo = $('#combo-badge');
  if (G.active === 'player' && G.actions >= 2 && G.phase === 'play') {
    combo.textContent = `🔥 COMBO ×${G.actions}${G.actions >= 3 ? ' · attacks +1' : ''}`;
    combo.classList.remove('hidden');
  } else combo.classList.add('hidden');
  $('#rail-turn').textContent = `Round ${G.round} · ${DIFFS[G.diff].label} vs ${DIFFS[G.diff].rival}`;
  $('#btn-end').disabled = !(G.phase === 'play' && G.active === 'player' && !G.busy);
  $('#log').innerHTML = G.log.slice(-7)
    .map((e) => `<li class="${e.cls}">${e.text}</li>`).join('');
  const rec = store.load();
  $('#rail-stats').innerHTML =
    `Record ${rec.wins || 0}W – ${rec.losses || 0}L` +
    (rec.bestWinRounds && rec.bestWinRounds < 999 ? `<br>Fastest win: round ${rec.bestWinRounds}` : '');
  $('#btn-mute').textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
}

// ------------------------------------------------------------- player input
function clearSelection() {
  G.selectedHand = null; G.selectedAttacker = null; G.pendingSpell = null; G.cursor = null;
}

function tryPlayHand(i) {
  if (G.phase !== 'play' || G.active !== 'player' || G.busy) return;
  const cardId = G.player.hand[i];
  if (!cardId) return;
  const card = CARD_BY_ID[cardId];
  const err = canPlay('player', card);
  if (err) { toast(err); sfx.error(); return; }
  if (TARGETED[card.fx]) {
    G.pendingSpell = i; G.selectedHand = i; G.selectedAttacker = null;
    sfx.select(); render();
    return;
  }
  clearSelection();
  playCard('player', i);
}

function clickTarget(target) {
  if (G.phase !== 'play' || G.active !== 'player' || G.busy) return;
  if (G.pendingSpell !== null) {
    const i = G.pendingSpell;
    const card = CARD_BY_ID[G.player.hand[i]];
    if (!card) { clearSelection(); render(); return; }
    if (TARGETED[card.fx] === 'friendly' &&
        !(target.kind === 'minion' && target.side === 'player')) {
      toast('Choose one of YOUR minions.'); sfx.error(); return;
    }
    clearSelection();
    playCard('player', i, target);
    return;
  }
  if (G.selectedAttacker !== null && target.side === 'enemy') {
    const attacker = G.player.board.find((m) => m.uid === G.selectedAttacker);
    const err = attacker && attackError('player', attacker, target);
    if (err) { toast(err); sfx.error(); return; }
    const uid = G.selectedAttacker;
    clearSelection();
    attack('player', uid, target);
  }
}

$('#table').addEventListener('click', (ev) => {
  const handEl = ev.target.closest('[data-hand]');
  if (handEl) { tryPlayHand(Number(handEl.dataset.hand)); return; }
  const minionEl = ev.target.closest('[data-minion]');
  if (minionEl) {
    const side = minionEl.dataset.side;
    const uid = Number(minionEl.dataset.minion);
    if (G.pendingSpell !== null || (G.selectedAttacker !== null && side === 'enemy')) {
      clickTarget({ kind: 'minion', side, uid });
      return;
    }
    if (side === 'player' && G.active === 'player' && !G.busy && G.phase === 'play') {
      const m = G.player.board.find((x) => x.uid === uid);
      if (m && m.ready && !m.sick) {
        G.selectedAttacker = G.selectedAttacker === uid ? null : uid;
        G.selectedHand = null; G.cursor = null;
        sfx.select(); render();
      } else if (m) {
        toast(m.sick ? 'Just summoned — it attacks next turn (RUSH aside).' : 'It already attacked this turn.');
        sfx.error();
      }
    }
    return;
  }
  const heroEl = ev.target.closest('.hero');
  if (heroEl) {
    const side = heroEl.id === 'enemy-hero' ? 'enemy' : 'player';
    clickTarget({ kind: 'hero', side });
  }
});

// Valid keyboard targets for the current selection, as data-keys.
function cursorTargets() {
  const keys = [];
  if (G.pendingSpell !== null) {
    const card = CARD_BY_ID[G.player.hand[G.pendingSpell]];
    if (!card) return keys;
    if (TARGETED[card.fx] === 'any') keys.push('enemy-hero', 'player-hero');
    for (const side of ['enemy', 'player']) {
      for (const m of G[side].board) if (isTargetable(side, m)) keys.push(`m${m.uid}`);
    }
  } else if (G.selectedAttacker !== null) {
    if (heroTargetable('enemy')) keys.push('enemy-hero');
    for (const m of G.enemy.board) if (isTargetable('enemy', m)) keys.push(`m${m.uid}`);
  }
  return keys;
}

function confirmCursor() {
  if (!G.cursor) return false;
  if (G.cursor === 'enemy-hero') { clickTarget({ kind: 'hero', side: 'enemy' }); return true; }
  if (G.cursor === 'player-hero') { clickTarget({ kind: 'hero', side: 'player' }); return true; }
  const uid = Number(G.cursor.slice(1));
  const side = G.enemy.board.some((m) => m.uid === uid) ? 'enemy' : 'player';
  clickTarget({ kind: 'minion', side, uid });
  return true;
}

document.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'm') { toggleMute(); return; }
  if (!$('#title-screen').classList.contains('hidden')) {
    if (key === 'enter' || key === ' ') { ev.preventDefault(); startFromTitle(); }
    return;
  }
  if (key === 'escape') {
    if (!$('#pause-screen').classList.contains('hidden')) hideSheets();
    else if (G.selectedHand !== null || G.selectedAttacker !== null || G.pendingSpell !== null) {
      clearSelection(); render();
    } else if (G.phase === 'play') $('#pause-screen').classList.remove('hidden');
    return;
  }
  if (G.phase !== 'play' || G.active !== 'player' || G.busy) return;
  if (/^[1-8]$/.test(key)) {
    const i = Number(key) - 1;
    if (G.player.hand[i]) {
      G.selectedHand = i; G.selectedAttacker = null; G.pendingSpell = null; G.cursor = null;
      sfx.select(); render();
    }
  } else if (key === 'q') {
    const ready = G.player.board.filter((m) => m.ready && !m.sick);
    if (!ready.length) { toast('No minion is ready to attack.'); sfx.error(); return; }
    const idx = ready.findIndex((m) => m.uid === G.selectedAttacker);
    G.selectedAttacker = ready[(idx + 1) % ready.length].uid;
    G.selectedHand = null; G.pendingSpell = null; G.cursor = null;
    sfx.select(); render();
  } else if (key === 'tab') {
    ev.preventDefault();
    const keys = cursorTargets();
    if (!keys.length) return;
    const idx = keys.indexOf(G.cursor);
    G.cursor = keys[(idx + 1) % keys.length];
    sfx.select(); render();
  } else if (key === 'enter') {
    ev.preventDefault();
    if (G.cursor && confirmCursor()) return;
    if (G.selectedHand !== null) tryPlayHand(G.selectedHand);
    else if (G.selectedAttacker !== null) {
      const keys = cursorTargets();
      if (keys.length) { G.cursor = keys[0]; render(); }
    }
  } else if (key === 'e') {
    endTurn();
  }
});

// ------------------------------------------------------------- sheets & buttons
function hideSheets() {
  $('#title-screen').classList.add('hidden');
  $('#pause-screen').classList.add('hidden');
  $('#end-screen').classList.add('hidden');
}

let chosenDiff = store.load().diff || 'standard';
if (!DIFFS[chosenDiff]) chosenDiff = 'standard';

function paintTitle() {
  $('#title-heroes').innerHTML =
    `<div class="portrait">${heroSVG('keeper')}</div><div class="vs">VS</div>` +
    `<div class="portrait">${heroSVG(DIFFS[chosenDiff].hero)}</div>`;
  const fan = ['ember-pup', 'aurora-dragon', 'lantern-guard', 'meteor-bloom', 'night-panther'];
  $('#title-fan').innerHTML = fan.map((id, i) => {
    const c = CARD_BY_ID[id];
    const badges = c.type === 'minion'
      ? `<span class="badge atk">⚔${c.atk}</span><span class="badge hp">♥${c.hp}</span>` : '';
    return `<article class="hand-card" style="--tilt:${(i - 2) * 6}deg;--dip:${Math.abs(i - 2) * 9}px">
      <span class="cost-gem"><span>${c.cost}</span></span>${artSVG(c)}
      <div class="c-name">${c.name}</div>
      <div class="c-suit" style="color:${SUITS[c.suit].color}">${SUITS[c.suit].glyph} ${SUITS[c.suit].label} ${c.type}</div>
      <p class="c-text">${c.text}</p>${badges}</article>`;
  }).join('');
  document.querySelectorAll('.difficulty-row button').forEach((b) =>
    b.classList.toggle('active', b.dataset.diff === chosenDiff));
  const rec = store.load();
  $('#title-record').textContent = (rec.wins || rec.losses)
    ? `All-time record: ${rec.wins || 0}W – ${rec.losses || 0}L` +
      (rec.bestWinRounds && rec.bestWinRounds < 999 ? ` · fastest win in round ${rec.bestWinRounds}` : '')
    : 'No duels yet — the first lantern is yours to light.';
}

function startFromTitle() {
  store.save({ diff: chosenDiff });
  if (params.has('seed')) rng = mulberry32(Number(params.get('seed')) || 7);
  newGame(chosenDiff);
}

document.querySelectorAll('.difficulty-row button').forEach((b) => {
  b.addEventListener('click', () => {
    chosenDiff = b.dataset.diff;
    sfx.select();
    // Re-skin the table behind the title to match the chosen rival.
    setupBackdrop(chosenDiff);
    paintTitle();
    render();
  });
});
$('#btn-play').addEventListener('click', startFromTitle);
$('#btn-end').addEventListener('click', endTurn);
$('#btn-menu').addEventListener('click', () => {
  if (G.phase === 'play') $('#pause-screen').classList.remove('hidden');
});
$('#btn-resume').addEventListener('click', hideSheets);
$('#btn-restart').addEventListener('click', () => newGame(G.diff));
$('#btn-concede').addEventListener('click', () => {
  $('#pause-screen').classList.add('hidden');
  endGame(false, true);
});
const toTitle = () => {
  generation++;
  setupBackdrop(chosenDiff);
  hideSheets();
  $('#title-screen').classList.remove('hidden');
  paintTitle();
  render();
};
$('#btn-menu-pause').addEventListener('click', toTitle);
$('#btn-menu-end').addEventListener('click', toTitle);
$('#btn-again').addEventListener('click', () => newGame(G.diff));

function toggleMute() {
  setMuted(!isMuted());
  store.save({ muted: isMuted() });
  render();
}
$('#btn-mute').addEventListener('click', toggleMute);

// ------------------------------------------------- deterministic shot states
function placeMinion(side, cardId, { atk, hp, ready = true } = {}) {
  const m = makeMinion(cardId, { ready });
  if (atk !== undefined) m.atk = atk;
  if (hp !== undefined) m.hp = hp;
  if (m.atk !== CARD_BY_ID[cardId].atk || m.maxHp !== CARD_BY_ID[cardId].hp) m.buffed = atk !== undefined;
  m.sick = !ready && !hasKw(m, 'rush');
  G[side].board.push(m);
  return m;
}

function setupBackdrop(diff) {
  // A lively opening position behind the title sheet.
  generation++;
  G = blankGame(diff);
  G.phase = 'play';
  G.round = 3;
  G.player.deck = buildDeck('player', diff);
  G.enemy.deck = buildDeck('enemy', diff);
  G.player.hand = ['ember-pup', 'lantern-guard', 'river-serpent', 'spark-bolt', 'sky-roc'];
  G.enemy.hand = G.enemy.deck.splice(0, 5);
  G.player.deck.splice(0, 8); // cards already drawn in this preset
  G.player.hp = 30; G.enemy.hp = DIFFS[diff].hp - 2;
  G.player.maxEnergy = 4; G.player.energy = 4;
  G.enemy.maxEnergy = 4; G.enemy.energy = 4;
  placeMinion('player', 'moss-sprite');
  placeMinion('enemy', 'storm-owl');
  addLog('You play Moss Sprite (1◆) and heal for 2.');
  addLog(`${DIFFS[diff].rival} plays Storm Owl (2◆).`, 'enemy');
  addLog('— Round 3: your turn (4 energy) —', 'system');
}

function setupShot(name) {
  chosenDiff = 'standard';
  setupBackdrop('standard');
  G.shot = true;
  if (name === 'title') {
    paintTitle();
    $('#title-screen').classList.remove('hidden');
    render();
    return;
  }
  hideSheets();
  if (name === 'start') { render(); return; }
  // A pitched mid-game battle for play / victory / defeat.
  G.round = 7;
  G.player.hp = 14; G.enemy.hp = 11;
  G.player.maxEnergy = 8; G.player.energy = 5;
  G.enemy.maxEnergy = 8; G.enemy.energy = 1;
  G.player.deck.splice(0, 6); G.enemy.deck.splice(0, 7);
  G.player.hand = ['aurora-dragon', 'meteor-bloom', 'moonwell', 'night-panther'];
  G.enemy.hand = G.enemy.deck.splice(0, 3);
  G.player.board = []; G.enemy.board = [];
  placeMinion('player', 'lantern-guard', { hp: 3 });
  placeMinion('player', 'river-serpent', { hp: 2 });
  placeMinion('player', 'sky-roc');
  const stag = placeMinion('player', 'crystal-stag', { atk: 7, hp: 9 });
  stag.maxHp = 9;
  placeMinion('enemy', 'cinder-golem', { hp: 4 });
  placeMinion('enemy', 'night-panther', { hp: 1 });
  placeMinion('enemy', 'clockwork-knight', { hp: 5 });
  placeMinion('enemy', 'void-wraith', { hp: 3 });
  G.actions = 3; G.cardsPlayed = 11; G.damageDealt = 19;
  G.log = [];
  addLog('Warden Vex plays Void Wraith (5◆).', 'enemy');
  addLog('Sky Roc strikes Warden Vex for 5.');
  addLog('You play Forge Blessing (2◆) — Crystal Stag grows to 7/9.');
  addLog('— Round 7: your turn (5 energy) —', 'system');
  if (name === 'play') { render(); return; }
  if (name === 'victory') {
    G.enemy.hp = 0; G.player.hp = 21; G.round = 8;
    G.cardsPlayed = 14; G.damageDealt = 32;
    G.phase = 'over'; G.winner = 'player';
    addLog('Aurora Dragon strikes Warden Vex for 8 (combo +1!).');
    addLog('The rival lantern goes dark. Victory!', 'system');
    render();
    showEnd(true);
    return;
  }
  if (name === 'defeat') {
    G.player.hp = 0; G.enemy.hp = 9;
    G.phase = 'over'; G.winner = 'enemy';
    addLog('Void Wraith strikes You for 7.', 'enemy');
    addLog('Your lantern goes dark…', 'system');
    render();
    showEnd(false);
  }
}

// ---------------------------------------------------------------- boot
setMuted(Boolean(store.load().muted));
if (SHOT) setupShot(SHOT);
else {
  setupBackdrop(chosenDiff);
  paintTitle();
  render();
}

// A tiny read-only handle so automated checks can follow the duel.
window.__lanternfall = {
  snapshot: () => ({
    phase: G.phase, round: G.round, active: G.active, busy: G.busy,
    winner: G.winner,
    player: { hp: G.player.hp, energy: G.player.energy, hand: [...G.player.hand],
              board: G.player.board.map((m) => ({ uid: m.uid, cardId: m.cardId, atk: m.atk, hp: m.hp, ready: m.ready, sick: m.sick })) },
    enemy: { hp: G.enemy.hp, handCount: G.enemy.hand.length,
             board: G.enemy.board.map((m) => ({ uid: m.uid, cardId: m.cardId, atk: m.atk, hp: m.hp })) },
  }),
  cards: CARDS.length,
};
