<script>
  import Avatar from '../lib/Avatar.svelte';
  import { onMount } from 'svelte';
  import { DIFFICULTY } from '../lib/labels.js';
  import { play } from '../lib/sound.svelte.js';

  let { reveal, onnext, busy } = $props();

  // The "PEGADINHA!" stamp animation starts 0.4 s in; the boing lands with it.
  const TRICK_SOUND_DELAY_MS = 450;

  onMount(() => {
    play(reveal.correct ? 'sfx_correct' : 'sfx_wrong');
    if (!reveal.trick) return;
    const timer = setTimeout(() => play('sfx_trick'), TRICK_SOUND_DELAY_MS);
    return () => clearTimeout(timer);
  });

  const verdict = $derived(
    reveal.timedOut ? 'Tempo esgotado!' : reveal.correct ? 'Acertou!' : 'Errou!',
  );
</script>

<section class="reveal">
  <div class="verdict" class:good={reveal.correct} class:bad={!reveal.correct}>
    <span>{verdict}</span>
    <strong>+{reveal.points} pts</strong>
  </div>

  <h2>{reveal.prompt}</h2>

  <div class="cards">
    {#if reveal.trick}
      <div class="stamp">PEGADINHA!</div>
    {/if}
    {#each reveal.options as option (option.side)}
      <div
        class="card panel"
        class:winner={option.side === reveal.correctSide}
        class:mine={option.side === reveal.choice}
      >
        <Avatar name={option.nickname} nationality={option.nationality} size={64} />
        <div class="info">
          <strong>{option.nickname}</strong>
          <span class="value">{option.valueLabel}</span>
          <div class="pct">
            <div class="fill" style:width="{reveal.percentages[option.side]}%"></div>
            <span>{reveal.percentages[option.side]}% escolheram</span>
          </div>
        </div>
        {#if option.side === reveal.choice}<span class="tag">você</span>{/if}
      </div>
    {/each}
  </div>

  <div class="facts">
    <span>Dificuldade: {reveal.trick ? 'pegadinha' : DIFFICULTY[reveal.difficulty]}</span>
    <span>{reveal.percentages.totalAnswers} resposta(s) a esta pergunta</span>
    <span>
      Fonte: {reveal.source.name}
      {#each reveal.source.urls as url}
        · <a href={url} target="_blank" rel="noreferrer">ver</a>
      {/each}
      {#if !reveal.source.verified}<em>(a conferir)</em>{/if}
    </span>
  </div>

  <div class="score">
    <span>Total: <b>{reveal.score}</b> pts</span>
    {#if reveal.streak > 1}<span>🔥 {reveal.streak} seguidas</span>{/if}
  </div>

  <button class="primary" onclick={onnext} disabled={busy}>
    {reveal.isLast ? 'Ver resultado' : 'Próxima'}
  </button>
</section>

<style>
  .reveal {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  .verdict {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.8rem 1rem;
    border-radius: 14px;
    font-size: 1.3rem;
    font-weight: 900;
    animation: pop 0.3s ease-out;
  }
  .verdict.good { background: var(--good); color: #0b2e18; }
  .verdict.bad { background: var(--bad); color: #fff; }
  @keyframes pop {
    from { transform: scale(0.85); opacity: 0; }
  }
  h2 {
    margin: 0;
    text-align: center;
    font-size: 1.2rem;
    color: var(--muted);
  }
  .cards {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .card {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.9rem;
  }
  .card.winner {
    border: 2px solid var(--good);
    background: rgba(61, 220, 132, 0.14);
  }
  .info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .info strong { font-size: 1.1rem; }
  .value {
    font-size: 1.6rem;
    font-weight: 900;
    color: var(--accent);
  }
  .pct {
    position: relative;
    height: 20px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.3);
    overflow: hidden;
  }
  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    background: rgba(255, 255, 255, 0.25);
    transition: width 0.6s ease-out;
  }
  .pct span {
    position: relative;
    padding-left: 0.5rem;
    font-size: 0.75rem;
    line-height: 20px;
  }
  .tag {
    position: absolute;
    top: 0.5rem;
    right: 0.6rem;
    font-size: 0.7rem;
    font-weight: 800;
    text-transform: uppercase;
    background: var(--accent);
    color: #1a1a1a;
    padding: 0.1rem 0.45rem;
    border-radius: 6px;
  }
  .stamp {
    position: absolute;
    z-index: 2;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(-12deg);
    font-size: 2.4rem;
    font-weight: 900;
    color: var(--bad);
    border: 5px solid var(--bad);
    border-radius: 10px;
    padding: 0.1rem 0.8rem;
    background: rgba(255, 255, 255, 0.92);
    pointer-events: none;
    animation: stamp 0.35s cubic-bezier(0.2, 1.6, 0.4, 1) 0.4s both;
  }
  @keyframes stamp {
    from { transform: translate(-50%, -50%) rotate(-12deg) scale(2.5); opacity: 0; }
  }
  .facts {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    font-size: 0.8rem;
    color: var(--muted);
  }
  .facts a { color: var(--accent); }
  .score {
    display: flex;
    justify-content: space-between;
    font-size: 1.05rem;
  }
</style>
