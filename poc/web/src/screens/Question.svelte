<script>
  import { onMount, untrack } from 'svelte';
  import Avatar from '../lib/Avatar.svelte';
  import { POSITION } from '../lib/labels.js';
  import { play } from '../lib/sound.svelte.js';

  const TICK_FROM_SECONDS = 5;

  let { question, onanswer, busy } = $props();

  // The server owns the clock; this countdown only mirrors the time it reported.
  // App re-creates this component per round ({#key}), so reading the start value once is intended.
  const startRemaining = untrack(() => question.remainingMs);
  const deadline = performance.now() + startRemaining;
  let remaining = $state(startRemaining);
  let chosen = $state(null);

  const fraction = $derived(remaining / question.timeLimitMs);
  const seconds = $derived(Math.ceil(remaining / 1000));

  function choose(side) {
    if (chosen !== null) return;
    chosen = side;
    play('sfx_select');
    onanswer(side);
  }

  onMount(() => {
    if (question.isFinal) play('sfx_final_round');
    let lastTick = null;
    const timer = setInterval(() => {
      remaining = Math.max(0, deadline - performance.now());
      const secs = Math.ceil(remaining / 1000);
      // One tick per second in the last seconds, while the player hasn't answered.
      if (chosen === null && secs > 0 && secs <= TICK_FROM_SECONDS && secs !== lastTick) {
        lastTick = secs;
        play('sfx_tick');
      }
      if (remaining === 0) {
        clearInterval(timer);
        if (chosen === null) {
          chosen = 'timeout';
          onanswer(null);
        }
      }
    }, 100);
    return () => clearInterval(timer);
  });
</script>

<section class="question">
  <div class="meta">
    <span>Rodada {question.round}/{question.totalRounds}</span>
    {#if question.isFinal}<span class="final">RODADA FINAL · VALE DOBRO</span>{/if}
    <span>{question.score} pts{#if question.streak > 1} · 🔥 {question.streak}{/if}</span>
  </div>

  <div class="timer" class:hurry={seconds <= 5}>
    <div class="bar" style:width="{fraction * 100}%"></div>
    <span>{seconds}s</span>
  </div>

  <h2>{question.prompt}</h2>

  <div class="options">
    {#each question.options as option, i (option.side)}
      {#if i === 1}<div class="vs">VS</div>{/if}
      <button
        class="option panel"
        class:picked={chosen === option.side}
        class:faded={chosen !== null && chosen !== option.side}
        disabled={chosen !== null || busy}
        onclick={() => choose(option.side)}
      >
        <Avatar name={option.nickname} nationality={option.nationality} />
        <div class="who">
          <strong>{option.nickname}</strong>
          <small>{POSITION[option.position] ?? option.position} · {option.nationality}</small>
        </div>
      </button>
    {/each}
  </div>

  {#if chosen === 'timeout'}
    <p class="waiting">Tempo esgotado!</p>
  {:else if chosen}
    <p class="waiting">Resposta enviada…</p>
  {/if}
</section>

<style>
  .question {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  .meta {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.4rem;
    font-size: 0.85rem;
    color: var(--muted);
    font-weight: 600;
  }
  .final {
    color: var(--accent);
    font-weight: 900;
  }
  .timer {
    position: relative;
    height: 26px;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.3);
    overflow: hidden;
  }
  .bar {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--good);
    transition: width 0.1s linear;
  }
  .hurry .bar {
    background: var(--bad);
  }
  .timer span {
    position: relative;
    display: block;
    text-align: center;
    line-height: 26px;
    font-weight: 800;
    font-size: 0.85rem;
  }
  h2 {
    text-align: center;
    font-size: 1.55rem;
    line-height: 1.2;
    margin: 0.4rem 0;
  }
  .options {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .option {
    display: flex;
    align-items: center;
    gap: 1rem;
    text-align: left;
    color: var(--text);
    transition: transform 0.15s, opacity 0.2s, border-color 0.2s;
  }
  .option:not(:disabled):hover,
  .option:not(:disabled):focus-visible {
    transform: scale(1.02);
    border-color: var(--accent);
  }
  .option.picked {
    border: 2px solid var(--accent);
    background: rgba(255, 210, 63, 0.15);
  }
  .option.faded {
    opacity: 0.45;
  }
  .who {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }
  .who strong {
    font-size: 1.3rem;
  }
  .who small {
    color: var(--muted);
  }
  .vs {
    text-align: center;
    font-weight: 900;
    color: var(--accent);
    letter-spacing: 0.1em;
  }
  .waiting {
    text-align: center;
    color: var(--muted);
    margin: 0;
  }
</style>
