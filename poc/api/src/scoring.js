export const SCORING = {
  base: 100,
  maxSpeedBonus: 100,
  streakStep: 0.25,
  maxStreakMultiplier: 2,
  finalRoundMultiplier: 2,
};

// streak = consecutive correct answers including this one.
export function streakMultiplier(streak, rules = SCORING) {
  if (streak <= 1) return 1;
  return Math.min(rules.maxStreakMultiplier, 1 + rules.streakStep * (streak - 1));
}

export function scoreAnswer({ correct, elapsedMs, timeLimitMs, streak, isFinal }, rules = SCORING) {
  if (!correct) return 0;
  const speed = Math.max(0, Math.min(1, 1 - elapsedMs / timeLimitMs));
  const points = (rules.base + rules.maxSpeedBonus * speed) * streakMultiplier(streak, rules);
  return Math.round(points * (isFinal ? rules.finalRoundMultiplier : 1));
}
