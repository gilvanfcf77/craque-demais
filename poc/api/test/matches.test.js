import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadData } from '../src/data.js';
import { createMatchStore } from '../src/matches.js';

function setup() {
  let clock = 0;
  const store = createMatchStore(loadData(), { now: () => clock });
  return { store, tick: (ms) => (clock += ms) };
}

test('partida completa: rodada não revela valores e servidor calcula pontos', () => {
  const { store, tick } = setup();
  const { id, totalRounds } = store.create({ seed: 'TESTE', rounds: 3 });
  assert.equal(totalRounds, 3);

  const q = store.openRound(id, 1);
  assert.ok(q.options.every((o) => !('value' in o)));
  assert.throws(() => store.openRound(id, 2), /anterior/);

  tick(3000);
  const first = store.answer(id, 1, 'a');
  assert.equal(typeof first.correct, 'boolean');
  assert.equal(first.points > 0, first.correct);
  assert.throws(() => store.answer(id, 1, 'a'), /não está aberta/);

  for (const n of [2, 3]) {
    store.openRound(id, n);
    tick(1000);
    store.answer(id, n, 'b');
  }
  const summary = store.summary(id);
  assert.equal(summary.finished, true);
  assert.equal(summary.answered, 3);
});

test('resposta depois do tempo conta como erro', () => {
  const { store, tick } = setup();
  const { id } = store.create({ seed: 'LENTO', rounds: 1 });
  store.openRound(id, 1);
  tick(30_000);
  const result = store.answer(id, 1, 'a');
  assert.equal(result.timedOut, true);
  assert.equal(result.points, 0);
});

test('porcentagens acumulam entre partidas com a mesma pergunta', () => {
  const { store } = setup();
  let last;
  for (const choice of ['a', 'a', 'b']) {
    const { id } = store.create({ seed: 'MESMA', rounds: 1 });
    store.openRound(id, 1);
    last = store.answer(id, 1, choice);
  }
  assert.equal(last.percentages.totalAnswers, 3);
  assert.equal(last.percentages.a, 67);
  assert.equal(last.percentages.b, 33);
});

test('partidas antigas saem da memória', () => {
  const { store, tick } = setup();
  const { id } = store.create({ seed: 'VELHA', rounds: 1 });
  tick(3 * 60 * 60 * 1000);
  store.create({ seed: 'NOVA', rounds: 1 });
  assert.equal(store.size(), 1);
  assert.throws(() => store.openRound(id, 1), /não encontrada/);
});
