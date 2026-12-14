import { createRng, pickIndex } from './rng.js';

export const DEFAULT_CONFIG = {
  // Minimum absolute difference between the two values for random pairs.
  minDiff: { goals: 2, red_cards: 1, assists: 2 },
  invertedChance: 0.2,
  // A trick question shows up after this many regular rounds (min, max).
  trickGap: [2, 3],
};

const STAT_TEXT = {
  goals: { more: 'Quem fez mais gols', less: 'Quem fez MENOS gols', one: 'gol', many: 'gols' },
  red_cards: {
    more: 'Quem foi mais expulso',
    less: 'Quem foi MENOS expulso',
    one: 'expulsão',
    many: 'expulsões',
  },
  assists: {
    more: 'Quem deu mais assistências',
    less: 'Quem deu MENOS assistências',
    one: 'assistência',
    many: 'assistências',
  },
};

export function promptFor(stat, inverted, scope) {
  const text = STAT_TEXT[stat];
  return `${inverted ? text.less : text.more} ${scope.phrase}?`;
}

export function formatValue(stat, value) {
  const text = STAT_TEXT[stat];
  return `${value} ${value === 1 ? text.one : text.many}`;
}

export function difficultyOf(valueA, valueB) {
  const hi = Math.max(valueA, valueB);
  const lo = Math.min(valueA, valueB);
  const ratio = hi === 0 ? 0 : (hi - lo) / hi;
  if (ratio >= 0.5) return 'easy';
  if (ratio >= 0.25) return 'medium';
  return 'hard';
}

export function questionKey(scope, stat, idA, idB, inverted) {
  const ids = [idA, idB].sort().join('|');
  return `${scope}:${stat}:${ids}${inverted ? ':inv' : ''}`;
}

function buildIndex(data) {
  const players = new Map(data.players.map((p) => [p.id, p]));
  const scopes = new Map(data.scopes.map((s) => [s.slug, s]));
  const groups = new Map();
  for (const s of data.stats) {
    const key = `${s.scope}|${s.stat}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const statOf = (playerId, scope, stat) =>
    groups.get(`${scope}|${stat}`)?.find((s) => s.playerId === playerId);
  return { players, scopes, groups, statOf };
}

// Every pair inside the same scope+stat that respects the minimum difference.
export function autoPairs(data, config = DEFAULT_CONFIG) {
  const { groups } = buildIndex(data);
  const pairs = [];
  for (const stats of groups.values()) {
    for (let i = 0; i < stats.length; i++) {
      for (let j = i + 1; j < stats.length; j++) {
        const min = config.minDiff[stats[i].stat] ?? 1;
        if (Math.abs(stats[i].value - stats[j].value) >= min) pairs.push([stats[i], stats[j]]);
      }
    }
  }
  return pairs;
}

function makeQuestion(index, statA, statB, { inverted, trick, curated }, rng) {
  // Random side order so the "right" answer is not always on the left.
  const [first, second] = rng() < 0.5 ? [statA, statB] : [statB, statA];
  const scope = index.scopes.get(first.scope);
  const higher = first.value > second.value ? 'a' : 'b';
  const lower = higher === 'a' ? 'b' : 'a';
  const option = (side, s) => ({
    side,
    player: index.players.get(s.playerId),
    value: s.value,
    valueLabel: formatValue(s.stat, s.value),
    sourceUrl: s.sourceUrl,
    verified: s.verified,
  });
  return {
    key: questionKey(first.scope, first.stat, first.playerId, second.playerId, inverted),
    scope,
    stat: first.stat,
    inverted,
    trick,
    curated,
    difficulty: difficultyOf(first.value, second.value),
    prompt: promptFor(first.stat, inverted, scope),
    options: [option('a', first), option('b', second)],
    correctSide: inverted ? lower : higher,
  };
}

// Deterministic sequence of questions for a seed.
export function generateQuestions(data, { seed, count = 10, config = DEFAULT_CONFIG } = {}) {
  const rng = createRng(seed);
  const index = buildIndex(data);
  const pairKey = (idA, idB, stat) => `${[idA, idB].sort().join('|')}|${stat}`;
  // Hand-picked pairs only come through the curated path, so a trick is always flagged as one.
  const curatedKeys = new Set(data.curated.map((c) => pairKey(c.a, c.b, c.stat)));
  const pool = autoPairs(data, config).filter(([a, b]) => !curatedKeys.has(pairKey(a.playerId, b.playerId, a.stat)));
  const curatedPool = data.curated.map((c) => ({
    ...c,
    statA: index.statOf(c.a, c.scope, c.stat),
    statB: index.statOf(c.b, c.scope, c.stat),
  }));

  const usedKeys = new Set();
  const questions = [];
  const nextGap = () => config.trickGap[0] + pickIndex(rng, config.trickGap[1] - config.trickGap[0] + 1);
  let untilTrick = nextGap();
  let lastPlayers = new Set();

  const takeCurated = (wantTrick) => {
    const candidates = curatedPool.filter((c) => c.trick === wantTrick && !usedKeys.has(pairKey(c.a, c.b, c.stat)));
    if (!candidates.length) return null;
    const c = candidates[pickIndex(rng, candidates.length)];
    usedKeys.add(pairKey(c.a, c.b, c.stat));
    return makeQuestion(index, c.statA, c.statB, { inverted: c.inverted, trick: c.trick, curated: true }, rng);
  };

  const takeAuto = () => {
    for (let attempt = 0; attempt < 50; attempt++) {
      const [a, b] = pool[pickIndex(rng, pool.length)];
      const key = pairKey(a.playerId, b.playerId, a.stat);
      if (usedKeys.has(key)) continue;
      // Avoid the same face two rounds in a row (relaxed on the last attempts).
      if (attempt < 40 && (lastPlayers.has(a.playerId) || lastPlayers.has(b.playerId))) continue;
      usedKeys.add(key);
      const inverted = rng() < config.invertedChance;
      return makeQuestion(index, a, b, { inverted, trick: false, curated: false }, rng);
    }
    return null;
  };

  while (questions.length < count) {
    let question = null;
    if (untilTrick <= 0) {
      question = takeCurated(true);
      untilTrick = nextGap();
    }
    // Hand-picked non-trick pairs (e.g. inverted ones) get mixed in occasionally.
    if (!question && rng() < 0.15) question = takeCurated(false);
    if (!question) {
      question = takeAuto();
      untilTrick--;
    }
    if (!question) break; // pool exhausted
    lastPlayers = new Set(question.options.map((o) => o.player.id));
    questions.push({ ...question, round: questions.length + 1 });
  }
  return questions;
}
