<script>
  import { api } from '../lib/api.js';

  let { onstart, busy } = $props();

  let rounds = $state(10);
  let seed = $state('');
  let health = $state(null);
  let offline = $state(false);

  $effect(() => {
    api
      .health()
      .then((h) => (health = h))
      .catch(() => (offline = true));
  });

  function submit(event) {
    event.preventDefault();
    onstart({ rounds, seed: seed.trim() || undefined });
  }
</script>

<section class="hero">
  <div class="ball">⚽</div>
  <h1>Quem tem mais?</h1>
  <p>Dois craques, uma estatística. Escolha rápido, acerte em sequência e cuidado com as pegadinhas.</p>
</section>

<form class="panel" onsubmit={submit}>
  <fieldset>
    <legend>Rodadas</legend>
    <div class="choices">
      {#each [5, 10, 15] as n}
        <label class:active={rounds === n}>
          <input type="radio" name="rounds" value={n} bind:group={rounds} />
          {n}
        </label>
      {/each}
    </div>
  </fieldset>

  <label class="seed">
    Semente (opcional, para repetir uma partida)
    <input bind:value={seed} maxlength="32" placeholder="ex.: K7Q2XA" autocapitalize="characters" />
  </label>

  <button class="primary" type="submit" disabled={busy || offline}>
    {busy ? 'Sorteando…' : 'Começar'}
  </button>
</form>

<p class="status">
  {#if offline}
    <span class="off">API fora do ar. Rode <code>npm run dev</code> na pasta poc.</span>
  {:else if health}
    API ok · {health.players} jogadores · {health.stats} números
    {#if health.unverifiedStats}· {health.unverifiedStats} a conferir{/if}
  {:else}
    Conectando à API…
  {/if}
</p>

<style>
  .hero {
    text-align: center;
    padding: 1.5rem 0 0.5rem;
  }
  .ball {
    font-size: 3.5rem;
    animation: bounce 1.6s ease-in-out infinite;
  }
  @keyframes bounce {
    50% { transform: translateY(-10px) rotate(20deg); }
  }
  h1 {
    margin: 0.25rem 0;
    font-size: 2rem;
  }
  .hero p {
    color: var(--muted);
    margin: 0;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  fieldset {
    border: none;
    padding: 0;
    margin: 0;
  }
  legend {
    font-weight: 700;
    margin-bottom: 0.5rem;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }
  .choices label {
    text-align: center;
    padding: 0.6rem;
    border-radius: 12px;
    border: 2px solid var(--line);
    font-weight: 800;
    cursor: pointer;
  }
  .choices label.active {
    border-color: var(--accent);
    color: var(--accent);
  }
  .choices input {
    display: none;
  }
  .seed {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    font-size: 0.85rem;
    color: var(--muted);
  }
  .seed input {
    font: inherit;
    font-family: ui-monospace, monospace;
    text-transform: uppercase;
    padding: 0.6rem 0.8rem;
    border-radius: 10px;
    border: 2px solid var(--line);
    background: rgba(0, 0, 0, 0.25);
    color: var(--text);
  }
  .status {
    text-align: center;
    font-size: 0.8rem;
    color: var(--muted);
    margin: 0;
  }
  .off {
    color: var(--bad);
    font-weight: 600;
  }
</style>
