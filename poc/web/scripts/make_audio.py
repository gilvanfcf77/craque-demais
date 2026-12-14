"""Gera os efeitos sonoros e a música do Craque Demais.

Usa o sintetizador 8 bits do projeto toolbox (audio/make_sounds.py) como
biblioteca: osciladores, envelopes e alguns sons prontos vêm de lá; os sons
com tema de futebol e a música de samba são definidos aqui.

Uso (a partir de poc/web):
    python scripts/make_audio.py
    TOOLBOX_DIR=/caminho/do/toolbox python scripts/make_audio.py

Saída: src/assets/audio/*.wav (22,05 kHz, 16 bits, mono). Os arquivos gerados
ficam no repositório, então o build do site não depende de Python nem do toolbox.
Tudo é sintetizado, sem samples externos: livre de direitos autorais.
"""

import os
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve()
TOOLBOX = Path(os.environ.get("TOOLBOX_DIR", HERE.parents[4] / "toolbox"))
sys.path.insert(0, str(TOOLBOX / "audio"))
try:
    import make_sounds as ms
except ImportError:
    sys.exit(f"Não achei o toolbox em {TOOLBOX}. Defina TOOLBOX_DIR com o caminho dele.")

# 22,05 kHz basta para som 8 bits e deixa os arquivos com metade do tamanho.
# As funções do toolbox leem ms.SR na hora de gerar, então a troca vale para todas.
ms.SR = 22050
ms.OUT = str(HERE.parents[1] / "src" / "assets" / "audio")

from make_sounds import envelope, freq, noise, phase, seconds, square, tone, triangle  # noqa: E402


def sine(f, n):
    return np.sin(2 * np.pi * phase(f, n))


# ---------- efeitos ----------

def whistle_blast(dur):
    """Um silvo de apito: tom agudo com trinado rápido (a "bolinha" do apito)."""
    n = seconds(dur)
    t = np.arange(n) / ms.SR
    f = 2650 + 140 * np.sign(np.sin(2 * np.pi * 32 * t))
    body = sine(f, n) * 0.8 + square(f, n, duty=0.5) * 0.12 + noise(n, 7) * 0.06
    return body * envelope(n, attack=0.01, release=0.04)


def gap(dur):
    return np.zeros(seconds(dur))


def sfx_whistle():
    """Apito de início: "pi-piii"."""
    return np.concatenate([whistle_blast(0.11), gap(0.06), whistle_blast(0.38)])


def sfx_final_whistle():
    """Apito final: dois curtos e um longo."""
    return np.concatenate([whistle_blast(0.16), gap(0.09), whistle_blast(0.16), gap(0.09), whistle_blast(0.75)])


def sfx_select():
    """Toque curto ao escolher um jogador."""
    n = seconds(0.07)
    return square(np.linspace(520, 880, n), n, duty=0.25) * envelope(n, release=0.03)


def sfx_wrong():
    """Erro: buzina grave em duas batidas."""
    def buzz(dur):
        n = seconds(dur)
        body = square(155, n, duty=0.5) * 0.6 + square(162, n, duty=0.3) * 0.4 + noise(n, 3) * 0.08
        return body * envelope(n, release=0.03)
    return np.concatenate([buzz(0.11), gap(0.05), buzz(0.28)])


def sfx_tick():
    """Tique do relógio nos últimos segundos."""
    n = seconds(0.035)
    return square(1760, n, duty=0.5) * envelope(n, attack=0.001, decay=0.012)


def sfx_trick():
    """Pegadinha: "boing" de mola, oscilando e perdendo força."""
    n = seconds(0.75)
    t = np.arange(n) / ms.SR
    wobble = np.sin(2 * np.pi * 9 * t) * np.exp(-t / 0.3)
    f = 330 + 170 * wobble + 90 * np.exp(-t / 0.05)
    return (triangle(f, n) * 0.7 + square(f, n, duty=0.25) * 0.3) * envelope(n, decay=0.32)


def sfx_victory():
    """Vitória: fanfarra subindo e acorde final longo."""
    seq = [("G4", 0.11), ("C5", 0.11), ("E5", 0.11), ("G5", 0.22), ("E5", 0.11), ("G5", 0.7)]
    parts = []
    for i, (name, d) in enumerate(seq):
        last = i == len(seq) - 1
        lead = tone(freq(name), d, duty=0.25, decay=0.45 if last else None)
        harmony = tone(freq(name) * 0.75, d, duty=0.5, decay=0.45 if last else None)  # quarta abaixo
        bass = tone(freq("C3"), d, wave_fn=triangle, decay=0.45 if last else None)
        parts.append(lead * 0.5 + harmony * 0.2 + bass * 0.5)
    return np.concatenate(parts)


# ---------- música: samba 8 bits ----------

BPM = 104
STEP = 60 / BPM / 4      # semicolcheia (s)
BAR = 16                 # semicolcheias por compasso

# Um acorde por compasso (G Em Am D G Em C D), em loop.
CHORDS = ["G", "E", "A", "D", "G", "E", "C", "D"]

# Melodia original: (nota, semicolcheias). Agrupamentos 3+3+2 dão o balanço do samba.
MELODY = [
    ("B4", 3), ("D5", 3), ("G5", 2), ("F#5", 2), ("G5", 2), ("D5", 4),
    ("E5", 3), ("G5", 3), ("B5", 2), ("A5", 2), ("G5", 2), ("E5", 4),
    ("C5", 3), ("E5", 3), ("A5", 2), ("G5", 2), ("E5", 2), ("C5", 2), ("E5", 2),
    ("F#5", 3), ("A5", 3), ("D6", 2), ("C6", 2), ("A5", 2), ("F#5", 2), ("R", 2),
    ("G5", 2), ("B5", 2), ("D6", 3), ("B5", 3), ("G5", 2), ("A5", 2), ("B5", 2),
    ("G5", 3), ("E5", 3), ("B4", 2), ("E5", 2), ("G5", 2), ("B5", 4),
    ("C6", 3), ("B5", 3), ("A5", 2), ("G5", 2), ("E5", 2), ("G5", 2), ("C6", 2),
    ("B5", 3), ("A5", 3), ("F#5", 2), ("D5", 2), ("F#5", 2), ("A5", 4),
]

# Padrões de percussão (posições da semicolcheia dentro do compasso).
SURDO = {4: 0.55, 12: 0.55, 0: 0.25, 8: 0.25}   # marcação forte nos tempos 2 e 4
TAMBORIM = [0, 2, 5, 7, 8, 10, 13, 15]          # teleco-teco
BASS = [(0, 1.0), (6, 1.5), (8, 1.0), (14, 2.0)]  # (posição, razão sobre a fundamental)


def mus_samba():
    """Música de fundo: samba 8 bits em Sol maior, 104 BPM, 8 compassos (~18 s), loop sem emenda."""
    bars = len(CHORDS)
    total = seconds(bars * BAR * STEP)
    mix = np.zeros(total)

    def add(sig, start):
        idx = (np.arange(len(sig)) + start) % total  # o que passa do fim volta ao começo
        np.add.at(mix, idx, sig)

    def at(k):
        return int(round(k * STEP * ms.SR))

    pos = 0
    for name, length in MELODY:
        if name != "R":
            n = at(length) - seconds(0.012)
            sig = square(freq(name), n, duty=0.25) * envelope(n, release=0.02, decay=0.35)
            add(sig * 0.26, at(pos))
        pos += length
    assert pos == bars * BAR, f"melodia tem {pos} semicolcheias, esperado {bars * BAR}"

    for b, root in enumerate(CHORDS):
        base = freq(f"{root}2")
        start = b * BAR
        for k, ratio in BASS:
            n = at(2) - seconds(0.01)
            add(triangle(base * ratio, n) * envelope(n, release=0.03, decay=0.25) * 0.5, at(start + k))

        for k, vol in SURDO.items():
            n = seconds(0.22)
            thump = sine(np.linspace(95, 48, n), n) * envelope(n, decay=0.09)
            add(thump * vol, at(start + k))

        for k in TAMBORIM:
            n = seconds(0.035)
            click = square(1250, n, duty=0.5) * envelope(n, attack=0.001, decay=0.01)
            add(click * (0.13 if k in (0, 8) else 0.08), at(start + k))

        for k in range(BAR):  # ganzá: chiado em toda semicolcheia, acento na segunda de cada tempo
            n = seconds(0.04)
            shaker = np.diff(noise(n + 1, 500 + b * BAR + k)) * envelope(n, attack=0.004, decay=0.015)
            add(shaker * (0.07 if k % 4 == 1 else 0.035), at(start + k))

    return mix


# nome do arquivo -> (função, pico de volume)
SOUNDS = {
    "sfx_whistle": (sfx_whistle, 0.55),
    "sfx_final_whistle": (sfx_final_whistle, 0.55),
    "sfx_select": (sfx_select, 0.45),
    "sfx_correct": (ms.snd_coin, 0.7),
    "sfx_wrong": (sfx_wrong, 0.6),
    "sfx_tick": (sfx_tick, 0.4),
    "sfx_trick": (sfx_trick, 0.75),
    "sfx_final_round": (ms.snd_heart, 0.65),
    "sfx_victory": (sfx_victory, 0.75),
    "sfx_defeat": (ms.snd_gameover, 0.65),
    "mus_samba": (mus_samba, 0.7),
}


def main():
    os.makedirs(ms.OUT, exist_ok=True)
    names = sys.argv[1:] or list(SOUNDS)
    unknown = [n for n in names if n not in SOUNDS]
    if unknown:
        sys.exit(f"som desconhecido: {', '.join(unknown)}. Disponíveis: {', '.join(SOUNDS)}")
    for name in names:
        fn, peak = SOUNDS[name]
        ms.save(name, fn(), peak=peak)


if __name__ == "__main__":
    main()
