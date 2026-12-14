import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');

// Merges every data/*.json batch into one dataset (stand-in for the future database).
export function loadData(dir = DATA_DIR) {
  const merged = { scopes: [], players: [], stats: [], curated: [] };
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const batch = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    merged.scopes.push(...(batch.scopes ?? []));
    merged.players.push(...(batch.players ?? []));
    merged.curated.push(...(batch.curated ?? []));
    for (const stat of batch.stats ?? []) {
      merged.stats.push({
        verified: false,
        collectedAt: null,
        ...stat,
        sourceUrl: stat.sourceUrl ?? batch.sources?.[stat.stat] ?? null,
        file,
      });
    }
  }
  return merged;
}

// Returns { errors, warnings }. Errors make the data unusable.
export function validateData(data, { minDiff } = {}) {
  const errors = [];
  const warnings = [];
  const players = new Set();
  const scopes = new Set(data.scopes.map((s) => s.slug));

  for (const p of data.players) {
    if (players.has(p.id)) errors.push(`jogador duplicado: ${p.id}`);
    players.add(p.id);
  }

  const seen = new Set();
  for (const s of data.stats) {
    const where = `${s.playerId}/${s.scope}/${s.stat} (${s.file})`;
    if (!players.has(s.playerId)) errors.push(`jogador desconhecido: ${where}`);
    if (!scopes.has(s.scope)) errors.push(`recorte desconhecido: ${where}`);
    if (!s.sourceUrl) errors.push(`sem URL da fonte: ${where}`);
    if (!Number.isInteger(s.value) || s.value < 0) errors.push(`valor inválido: ${where}`);
    const key = `${s.playerId}|${s.scope}|${s.stat}`;
    if (seen.has(key)) errors.push(`estatística duplicada: ${where}`);
    seen.add(key);
    if (!s.verified) warnings.push(`não conferido na fonte: ${where}`);
    if (!s.collectedAt) warnings.push(`sem data de coleta: ${where}`);
  }

  for (const c of data.curated) {
    const a = data.stats.find((s) => s.playerId === c.a && s.scope === c.scope && s.stat === c.stat);
    const b = data.stats.find((s) => s.playerId === c.b && s.scope === c.scope && s.stat === c.stat);
    const label = `curada ${c.a} x ${c.b} (${c.stat})`;
    if (!a || !b) {
      errors.push(`${label}: falta estatística`);
      continue;
    }
    if (a.value === b.value) errors.push(`${label}: empate, sem resposta certa`);
    else if (minDiff && Math.abs(a.value - b.value) < (minDiff[c.stat] ?? 1)) {
      warnings.push(`${label}: abaixo da diferença mínima`);
    }
  }

  return { errors, warnings };
}
