import { randomUUID } from 'node:crypto';
import { generateQuestions } from './questions.js';
import { scoreAnswer } from './scoring.js';
import { randomSeed } from './rng.js';

export const ROUND_TIME_MS = 15_000;
const LATENCY_GRACE_MS = 1_500;
const MAX_ROUNDS = 20;
// Online anyone can create matches: keep memory bounded.
const MATCH_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_MATCHES = 2_000;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// In-memory store: matches and aggregated answers (future `answers` table).
export function createMatchStore(data, { now = () => Date.now(), timeLimitMs = ROUND_TIME_MS } = {}) {
  const matches = new Map();
  const answerStats = new Map(); // questionKey -> { [playerId]: count, correct, total }

  function recordAnswer(question, choice, correct) {
    const entry = answerStats.get(question.key) ?? { picks: {}, correct: 0, total: 0 };
    if (choice) {
      const playerId = question.options.find((o) => o.side === choice).player.id;
      entry.picks[playerId] = (entry.picks[playerId] ?? 0) + 1;
    }
    entry.total++;
    if (correct) entry.correct++;
    answerStats.set(question.key, entry);
    return entry;
  }

  function getMatch(id) {
    const match = matches.get(id);
    if (!match) throw new HttpError(404, 'Partida não encontrada');
    return match;
  }

  // Map keeps insertion order, so the oldest matches come first.
  function prune() {
    for (const [id, match] of matches) {
      if (matches.size < MAX_MATCHES && now() - match.createdAt < MATCH_TTL_MS) break;
      matches.delete(id);
    }
  }

  function create({ seed, rounds = 10 } = {}) {
    prune();
    const count = Math.max(1, Math.min(MAX_ROUNDS, Number(rounds) || 10));
    const finalSeed = String(seed || randomSeed()).trim().toUpperCase().slice(0, 32);
    const questions = generateQuestions(data, { seed: finalSeed, count });
    if (!questions.length) throw new HttpError(500, 'Sem perguntas suficientes nos dados');
    const match = {
      id: randomUUID(),
      seed: finalSeed,
      createdAt: now(),
      questions,
      results: [],
      currentRound: 0,
      score: 0,
      streak: 0,
    };
    matches.set(match.id, match);
    return { id: match.id, seed: match.seed, totalRounds: questions.length };
  }

  // Opening a round starts its clock on the server; reopening returns the time left.
  function openRound(id, round) {
    const match = getMatch(id);
    const n = Number(round);
    const question = match.questions[n - 1];
    if (!question) throw new HttpError(404, 'Rodada não existe');
    if (n > match.results.length + 1) throw new HttpError(409, 'Responda a rodada anterior primeiro');
    if (n <= match.results.length) throw new HttpError(409, 'Rodada já respondida');
    if (match.currentRound !== n) {
      match.currentRound = n;
      match.roundStartedAt = now();
    }
    const elapsed = now() - match.roundStartedAt;
    return {
      round: n,
      totalRounds: match.questions.length,
      isFinal: n === match.questions.length,
      prompt: question.prompt,
      stat: question.stat,
      inverted: question.inverted,
      scope: { slug: question.scope.slug, name: question.scope.name },
      timeLimitMs,
      remainingMs: Math.max(0, timeLimitMs - elapsed),
      score: match.score,
      streak: match.streak,
      // No values here: the client only learns the answer after answering.
      options: question.options.map((o) => ({
        side: o.side,
        name: o.player.name,
        nickname: o.player.nickname,
        position: o.player.position,
        nationality: o.player.nationality,
      })),
    };
  }

  function answer(id, round, choice) {
    const match = getMatch(id);
    const n = Number(round);
    if (match.currentRound !== n || n !== match.results.length + 1) {
      throw new HttpError(409, 'Esta rodada não está aberta');
    }
    if (choice !== null && choice !== 'a' && choice !== 'b') throw new HttpError(400, 'Escolha inválida');

    const question = match.questions[n - 1];
    const elapsedMs = now() - match.roundStartedAt;
    const timedOut = choice === null || elapsedMs > timeLimitMs + LATENCY_GRACE_MS;
    const correct = !timedOut && choice === question.correctSide;
    const streak = correct ? match.streak + 1 : 0;
    const isFinal = n === match.questions.length;
    const points = scoreAnswer({ correct, elapsedMs, timeLimitMs, streak, isFinal });

    match.streak = streak;
    match.score += points;
    const stats = recordAnswer(question, timedOut ? null : choice, correct);
    match.results.push({ round: n, choice: timedOut ? null : choice, correct, timedOut, points, elapsedMs, key: question.key, trick: question.trick });

    const picked = (o) => stats.picks[o.player.id] ?? 0;
    const pickedTotal = question.options.reduce((sum, o) => sum + picked(o), 0);
    return {
      round: n,
      totalRounds: match.questions.length,
      isFinal,
      isLast: isFinal,
      prompt: question.prompt,
      choice: timedOut ? null : choice,
      correctSide: question.correctSide,
      correct,
      timedOut,
      trick: question.trick,
      difficulty: question.difficulty,
      elapsedMs,
      points,
      streak,
      score: match.score,
      percentages: {
        totalAnswers: stats.total,
        ...Object.fromEntries(
          question.options.map((o) => [o.side, pickedTotal ? Math.round((picked(o) / pickedTotal) * 100) : 0]),
        ),
      },
      source: {
        name: question.scope.referenceSource,
        urls: [...new Set(question.options.map((o) => o.sourceUrl))],
        verified: question.options.every((o) => o.verified),
      },
      options: question.options.map((o) => ({
        side: o.side,
        name: o.player.name,
        nickname: o.player.nickname,
        position: o.player.position,
        nationality: o.player.nationality,
        value: o.value,
        valueLabel: o.valueLabel,
      })),
    };
  }

  function summary(id) {
    const match = getMatch(id);
    const { results } = match;
    let worstMissRun = 0;
    let run = 0;
    for (const r of results) {
      run = r.correct ? 0 : run + 1;
      worstMissRun = Math.max(worstMissRun, run);
    }
    // "Perdeu o pênalti sem goleiro": missed a question most people got right.
    const penaltyMisses = results.filter((r) => {
      if (r.correct) return false;
      const s = answerStats.get(r.key);
      return s && s.total >= 3 && s.correct / s.total >= 0.75;
    }).length;
    const tricks = results.filter((r) => r.trick);

    return {
      id: match.id,
      seed: match.seed,
      finished: results.length === match.questions.length,
      totalRounds: match.questions.length,
      answered: results.length,
      score: match.score,
      correct: results.filter((r) => r.correct).length,
      bestStreak: results.reduce(
        (acc, r) => {
          acc.cur = r.correct ? acc.cur + 1 : 0;
          acc.best = Math.max(acc.best, acc.cur);
          return acc;
        },
        { cur: 0, best: 0 },
      ).best,
      tricks: { total: tricks.length, fellFor: tricks.filter((r) => !r.correct).length },
      worstMissRun,
      penaltyMisses,
      rounds: results.map(({ round, correct, timedOut, points, trick }) => ({ round, correct, timedOut, points, trick })),
    };
  }

  return { create, openRound, answer, summary, size: () => matches.size };
}
