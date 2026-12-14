import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadData, validateData } from '../src/data.js';
import { generateQuestions, autoPairs, DEFAULT_CONFIG, difficultyOf, formatValue } from '../src/questions.js';
import { createRng } from '../src/rng.js';

const data = loadData();

test('dados do repositório passam na validação', () => {
  assert.deepEqual(validateData(data, DEFAULT_CONFIG).errors, []);
});

test('validação rejeita estatística sem fonte', () => {
  const broken = structuredClone(data);
  broken.stats[0].sourceUrl = null;
  assert.match(validateData(broken).errors.join(), /sem URL da fonte/);
});

test('RNG com semente é determinístico', () => {
  const a = createRng('ABC');
  const b = createRng('ABC');
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.notEqual(createRng('ABC')(), createRng('XYZ')());
});

test('mesma semente gera a mesma partida', () => {
  const keys = (seed) => generateQuestions(data, { seed, count: 10 }).map((q) => q.key + q.correctSide);
  assert.deepEqual(keys('K7Q2'), keys('K7Q2'));
  assert.notDeepEqual(keys('K7Q2'), keys('OUTRA'));
});

test('pares automáticos respeitam a diferença mínima', () => {
  for (const [a, b] of autoPairs(data)) {
    assert.ok(Math.abs(a.value - b.value) >= DEFAULT_CONFIG.minDiff[a.stat], `${a.playerId} x ${b.playerId}`);
  }
});

test('resposta certa considera pergunta invertida', () => {
  for (let i = 0; i < 30; i++) {
    for (const q of generateQuestions(data, { seed: `s${i}`, count: 10 })) {
      const [a, b] = q.options;
      const higher = a.value > b.value ? 'a' : 'b';
      const lower = higher === 'a' ? 'b' : 'a';
      assert.equal(q.correctSide, q.inverted ? lower : higher, q.key);
      assert.notEqual(a.value, b.value);
    }
  }
});

test('sem pares repetidos e com pegadinhas a cada 3 ou 4 rodadas', () => {
  for (let i = 0; i < 30; i++) {
    const qs = generateQuestions(data, { seed: `t${i}`, count: 10 });
    assert.equal(qs.length, 10);
    assert.equal(new Set(qs.map((q) => q.options.map((o) => o.player.id).sort().join() + q.stat)).size, 10);
    const tricks = qs.filter((q) => q.trick).length;
    assert.ok(tricks >= 2 && tricks <= 4, `seed t${i}: ${tricks} pegadinhas`);
  }
});

test('dificuldade e textos', () => {
  assert.equal(difficultyOf(16, 5), 'easy');
  assert.equal(difficultyOf(12, 8), 'medium');
  assert.equal(difficultyOf(16, 14), 'hard');
  assert.equal(formatValue('goals', 1), '1 gol');
  assert.equal(formatValue('red_cards', 2), '2 expulsões');
});

test('par curado nunca sai como pergunta comum', () => {
  const curated = new Set(data.curated.map((c) => [c.a, c.b].sort().join('|') + c.stat));
  for (let i = 0; i < 200; i++) {
    for (const q of generateQuestions(data, { seed: `c${i}`, count: 10 })) {
      const key = q.options.map((o) => o.player.id).sort().join('|') + q.stat;
      if (curated.has(key)) assert.ok(q.curated, `seed c${i}: ${key} saiu como pergunta comum`);
    }
  }
});
