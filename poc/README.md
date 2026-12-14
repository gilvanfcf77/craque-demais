# Craque Demais: prova de conceito

Versão de teste do jogo num aparelho só, com **Svelte 5 + Vite** no front e uma **API Node** de verdade. Sem banco: a API lê os lotes JSON de `api/data/` e guarda partidas e respostas em memória (some ao reiniciar).

## Rodar

```bash
cd poc
npm install
npm run dev        # API em :3001 + front em :5173 (com proxy /api)
```

Abrir http://localhost:5173. No celular da mesma rede, usar o IP da máquina que o Vite mostra.

Outros comandos: `npm test` (lógica da API, `node --test`), `npm run validate` (valida os dados).

Para rodar como em produção, num processo só:

```bash
npm run build      # compila o front em web/dist
npm start          # API + front em http://localhost:3001
```

## Online (Render, plano grátis)

O [render.yaml](../render.yaml) na raiz do repositório descreve o serviço: um único servidor Node que entrega a API em `/api` e o front compilado no resto.

1. No [Render](https://render.com), **New > Blueprint** e escolher este repositório do GitHub.
2. Confirmar. O build instala, compila o front e roda os testes; se um teste falhar, o deploy não sobe.
3. A cada push na branch `main`, o Render publica de novo.

Limites do plano grátis: o serviço dorme após 15 min sem acesso (a primeira visita depois leva ~1 min) e a memória se perde quando ele dorme ou reinicia, então partidas e porcentagens voltam do zero. Partidas também expiram depois de 2 h.

## Estrutura

```
api/
  data/world-cup.json   lote de dados (formato espelha o schema do plano)
  src/rng.js            RNG com semente
  src/questions.js      gerador: pares por recorte, diferença mínima, invertidas, pegadinhas
  src/scoring.js        velocidade + sequência (até 2x) + rodada final em dobro
  src/matches.js        partidas em memória; tempo e pontos calculados no servidor
  src/server.js         HTTP sem dependências
web/
  src/App.svelte        máquina de telas
  src/screens/          Home, Question, Reveal, Final
  src/lib/sound.svelte.js  efeitos e música (Web Audio API)
  src/assets/audio/     sons gerados (.wav, 22 kHz)
  scripts/make_audio.py gera os sons a partir do toolbox
```

## API

| Rota | O que faz |
|---|---|
| `GET /api/health` | contagem de dados |
| `POST /api/matches` `{rounds, seed?}` | cria partida (mesma semente = mesmas perguntas) |
| `GET /api/matches/:id/rounds/:n` | abre a rodada e inicia o relógio; **não** manda os números |
| `POST /api/matches/:id/rounds/:n/answer` `{choice: 'a'\|'b'\|null}` | corrige, pontua e devolve a revelação (números, % de cada lado, fonte, pegadinha) |
| `GET /api/matches/:id/summary` | placar final e dados dos prêmios |

## Limites desta PoC

- **Dados**: 36 números conferidos em 14/12/2026 no RSSSF, a fonte única do jogo (gols pela lista de artilheiros de Copas 1930-2026, expulsões pelas páginas de cada Copa). Cada número tem a URL da página e, nas expulsões, uma nota com jogo e minuto. Segundo amarelo conta como expulsão. Só jogadores aposentados da seleção, para os totais não mudarem.
- Avatar provisório (iniciais + cores do país) até a decisão sobre imagens.
- Um jogador por partida. As % de cada lado somam as respostas de todas as partidas desde que a API subiu.
- A diferença mínima é absoluta por estatística (2 gols, 1 expulsão); o valor final ainda está em aberto no plano.

## Sons

Os `.wav` em `web/src/assets/audio/` são gerados por [web/scripts/make_audio.py](web/scripts/make_audio.py), que usa o sintetizador do projeto **toolbox** (`audio/make_sounds.py`) como biblioteca. Os arquivos gerados ficam no repositório, então o build não precisa de Python.

Para regerar (precisa de Python 3.10+, numpy e o toolbox ao lado desta pasta de projetos, ou `TOOLBOX_DIR` apontando para ele):

```bash
cd web
python scripts/make_audio.py              # todos
python scripts/make_audio.py sfx_trick    # só um
```
