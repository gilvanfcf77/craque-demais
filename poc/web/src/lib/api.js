async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Não consegui falar com a API. Ela está rodando na porta 3001?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
  return data;
}

export const api = {
  health: () => request('GET', '/health'),
  createMatch: ({ rounds, seed }) => request('POST', '/matches', { rounds, seed }),
  openRound: (id, n) => request('GET', `/matches/${id}/rounds/${n}`),
  answer: (id, n, choice) => request('POST', `/matches/${id}/rounds/${n}/answer`, { choice }),
  summary: (id) => request('GET', `/matches/${id}/summary`),
};
