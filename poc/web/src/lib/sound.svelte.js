// Sound effects and background music with the Web Audio API.
// Browsers only allow audio after a user gesture, so nothing plays until unlock()
// runs inside a click (the "Começar" button or one of the sound toggles).

const files = import.meta.glob('../assets/audio/*.wav', { eager: true, query: '?url', import: 'default' });
const urls = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.split('/').pop().replace('.wav', ''), url]),
);

const STORAGE_KEY = 'craque-demais:sound';
const MUSIC_VOLUME = 0.22;
const EFFECTS_VOLUME = 0.8;

function loadSettings() {
  try {
    return { music: true, effects: true, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') };
  } catch {
    return { music: true, effects: true };
  }
}

// Reactive: components that read settings.music / settings.effects update on change.
export const settings = $state(loadSettings());

let ctx = null;
let musicGain;
let effectsGain;
const buffers = new Map();
let musicSource = null;
let musicStarting = false;

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // private mode or storage full: the choice just isn't remembered
  }
}

function ensureContext() {
  if (!ctx) {
    const AudioCtx = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    musicGain = ctx.createGain();
    musicGain.gain.value = MUSIC_VOLUME;
    musicGain.connect(ctx.destination);
    effectsGain = ctx.createGain();
    effectsGain.gain.value = EFFECTS_VOLUME;
    effectsGain.connect(ctx.destination);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    });
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function load(name) {
  if (!urls[name]) return Promise.reject(new Error(`som desconhecido: ${name}`));
  if (!buffers.has(name)) {
    const promise = fetch(urls[name])
      .then((res) => res.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data));
    promise.catch(() => buffers.delete(name)); // allow a retry later
    buffers.set(name, promise);
  }
  return buffers.get(name);
}

async function startMusic() {
  if (!ctx || musicSource || musicStarting) return;
  musicStarting = true;
  try {
    const buffer = await load('mus_samba');
    if (!settings.music || musicSource) return;
    musicSource = ctx.createBufferSource();
    musicSource.buffer = buffer;
    musicSource.loop = true;
    musicSource.connect(musicGain);
    musicSource.start();
  } catch {
    // no music is better than a broken game
  } finally {
    musicStarting = false;
  }
}

function stopMusic() {
  musicSource?.stop();
  musicSource = null;
}

/** Call from a click handler: creates the audio context and starts loading every sound. */
export function unlock() {
  if (!ensureContext()) return;
  for (const name of Object.keys(urls)) load(name).catch(() => {});
  if (settings.music) startMusic();
}

/**
 * Start the music as early as the browser allows: right away when it says audio
 * may autoplay, otherwise on the first click, touch or key press anywhere.
 */
export function autoStart() {
  if (navigator.getAutoplayPolicy?.('audiocontext') === 'allowed') unlock();

  const events = ['pointerdown', 'keydown'];
  const onFirstGesture = () => {
    for (const type of events) window.removeEventListener(type, onFirstGesture, true);
    unlock();
  };
  for (const type of events) window.addEventListener(type, onFirstGesture, true);
}

export async function play(name) {
  if (!settings.effects || !ctx) return;
  try {
    const buffer = await load(name);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(effectsGain);
    source.start();
  } catch {
    // a missing effect must never break the game
  }
}

export function toggleMusic() {
  settings.music = !settings.music;
  save();
  if (settings.music) {
    unlock();
  } else {
    stopMusic();
  }
}

export function toggleEffects() {
  settings.effects = !settings.effects;
  save();
  if (settings.effects) unlock();
}
