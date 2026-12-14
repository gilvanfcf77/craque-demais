<script>
  import { api } from './lib/api.js';
  import Home from './screens/Home.svelte';
  import Question from './screens/Question.svelte';
  import Reveal from './screens/Reveal.svelte';
  import Final from './screens/Final.svelte';

  let screen = $state('home');
  let match = $state(null);
  let question = $state(null);
  let reveal = $state(null);
  let summary = $state(null);
  let busy = $state(false);
  let error = $state('');

  async function run(task) {
    busy = true;
    error = '';
    try {
      await task();
    } catch (err) {
      error = err.message;
    } finally {
      busy = false;
    }
  }

  const start = (options) =>
    run(async () => {
      match = await api.createMatch(options);
      question = await api.openRound(match.id, 1);
      screen = 'question';
    });

  const answer = (choice) =>
    run(async () => {
      reveal = await api.answer(match.id, question.round, choice);
      screen = 'reveal';
    });

  const next = () =>
    run(async () => {
      if (reveal.isLast) {
        summary = await api.summary(match.id);
        screen = 'final';
      } else {
        question = await api.openRound(match.id, reveal.round + 1);
        screen = 'question';
      }
    });

  function home() {
    screen = 'home';
    match = question = reveal = summary = null;
  }
</script>

<main>
  <header>
    <button class="logo" onclick={home} disabled={screen === 'question'}>
      CRAQUE <b>DEMAIS</b>
    </button>
    {#if match && screen !== 'home'}
      <span class="seed">Semente {match.seed}</span>
    {/if}
  </header>

  {#if error}
    <div class="error" role="alert">{error}</div>
  {/if}

  {#if screen === 'home'}
    <Home onstart={start} {busy} />
  {:else if screen === 'question' && question}
    {#key question.round}
      <Question {question} onanswer={answer} {busy} />
    {/key}
  {:else if screen === 'reveal' && reveal}
    <Reveal {reveal} onnext={next} {busy} />
  {:else if screen === 'final' && summary}
    <Final {summary} onreplay={start} onhome={home} {busy} />
  {/if}

  <footer>Projeto de fã, sem afiliação oficial. Prova de conceito.</footer>
</main>

<style>
  main {
    max-width: 520px;
    margin: 0 auto;
    padding: 0.75rem 1rem 1.5rem;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .logo {
    background: none;
    color: var(--text);
    font-size: 1.15rem;
    letter-spacing: 0.08em;
    padding: 0;
  }
  .logo b { color: var(--accent); }
  .logo:disabled { cursor: default; }
  .seed {
    font-size: 0.75rem;
    color: var(--muted);
    font-family: ui-monospace, monospace;
  }
  .error {
    background: var(--bad);
    color: #fff;
    padding: 0.75rem 1rem;
    border-radius: 12px;
    font-weight: 600;
  }
  footer {
    margin-top: auto;
    text-align: center;
    font-size: 0.72rem;
    color: var(--muted);
  }
</style>
