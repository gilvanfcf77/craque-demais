import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreAnswer, streakMultiplier } from '../src/scoring.js';

const base = { timeLimitMs: 15000, streak: 1, isFinal: false };

test('erro vale zero', () => {
  assert.equal(scoreAnswer({ ...base, correct: false, elapsedMs: 0 }), 0);
});

test('bônus de velocidade', () => {
  assert.equal(scoreAnswer({ ...base, correct: true, elapsedMs: 0 }), 200);
  assert.equal(scoreAnswer({ ...base, correct: true, elapsedMs: 7500 }), 150);
  assert.equal(scoreAnswer({ ...base, correct: true, elapsedMs: 20000 }), 100);
});

test('sequência multiplica até 2x', () => {
  assert.equal(streakMultiplier(1), 1);
  assert.equal(streakMultiplier(3), 1.5);
  assert.equal(streakMultiplier(10), 2);
});

test('rodada final vale dobro', () => {
  assert.equal(scoreAnswer({ ...base, correct: true, elapsedMs: 15000, isFinal: true }), 200);
});
