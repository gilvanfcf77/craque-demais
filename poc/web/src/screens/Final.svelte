<script>
  import { onMount } from 'svelte';
  import { play } from '../lib/sound.svelte.js';

  let { summary, onreplay, onhome, busy } = $props();

  const accuracy = $derived(Math.round((summary.correct / summary.totalRounds) * 100));

  // Final whistle, then a fanfare for a good match or the sad jingle otherwise.
  onMount(() => {
    play('sfx_final_whistle');
    const timer = setTimeout(() => play(accuracy >= 50 ? 'sfx_victory' : 'sfx_defeat'), 1300);
    return () => clearTimeout(timer);
  });

  // Single-device version of the end-of-match awards.
  const awards = $derived(
    [
      accuracy >= 70 && { icon: '🏆', title: 'Craque Demais', text: `${accuracy}% de acerto` },
      summary.tricks.fellFor > 0 && {
        icon: '🤡',
        title: 'Caiu em Todas',
        text: `caiu em ${summary.tricks.fellFor} de ${summary.tricks.total} pegadinha(s)`,
      },
      summary.worstMissRun >= 3 && {
        icon: '🟥',
        title: 'Expulso',
        text: `${summary.worstMissRun} erros seguidos`,
      },
      summary.penaltyMisses > 0 && {
        icon: '💀',
        title: 'Perdeu o Pênalti sem Goleiro',
        text: `errou ${summary.penaltyMisses} que quase todo mundo acerta`,
      },
    ].filter(Boolean),
  );
</script>

<section class="final">
  <h1>Fim de jogo</h1>
  <div class="big panel">
    <span class="score">{summary.score}</span>
    <span>pontos</span>
  </div>

  <div class="grid">
    <div class="panel"><b>{summary.correct}/{summary.totalRounds}</b><span>acertos</span></div>
    <div class="panel"><b>{summary.bestStreak}</b><span>melhor sequência</span></div>
    <div class="panel"><b>{summary.tricks.total - summary.tricks.fellFor}/{summary.tricks.total}</b><span>pegadinhas escapadas</span></div>
  </div>

  {#if awards.length}
    <ul class="awards">
      {#each awards as award}
        <li class="panel">
          <span class="icon">{award.icon}</span>
          <div><strong>{award.title}</strong><small>{award.text}</small></div>
        </li>
      {/each}
    </ul>
  {/if}

  <ol class="rounds">
    {#each summary.rounds as r}
      <li class:ok={r.correct} title="Rodada {r.round}: {r.points} pts">
        {r.correct ? '✓' : r.timedOut ? '⏱' : '✗'}{#if r.trick}<sup>!</sup>{/if}
      </li>
    {/each}
  </ol>

  <button class="primary" onclick={() => onreplay({ rounds: summary.totalRounds })} disabled={busy}>
    Jogar de novo
  </button>
  <button class="ghost" onclick={() => onreplay({ rounds: summary.totalRounds, seed: summary.seed })} disabled={busy}>
    Repetir a mesma partida ({summary.seed})
  </button>
  <button class="ghost" onclick={onhome}>Início</button>
</section>

<style>
  .final {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
    text-align: center;
  }
  h1 { margin: 0.5rem 0 0; }
  .big {
    display: flex;
    flex-direction: column;
  }
  .score {
    font-size: 3.4rem;
    font-weight: 900;
    color: var(--accent);
    line-height: 1;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }
  .grid .panel {
    display: flex;
    flex-direction: column;
    padding: 0.7rem 0.4rem;
  }
  .grid b { font-size: 1.4rem; }
  .grid span { font-size: 0.72rem; color: var(--muted); }
  .awards {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    text-align: left;
  }
  .awards li {
    display: flex;
    align-items: center;
    gap: 0.8rem;
  }
  .icon { font-size: 2rem; }
  .awards div { display: flex; flex-direction: column; }
  .awards small { color: var(--muted); }
  .rounds {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.35rem;
  }
  .rounds li {
    width: 2rem;
    height: 2rem;
    border-radius: 8px;
    display: grid;
    place-items: center;
    font-weight: 800;
    background: var(--bad);
  }
  .rounds li.ok { background: var(--good); color: #0b2e18; }
  sup { font-size: 0.6rem; }
</style>
