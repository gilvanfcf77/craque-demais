# Craque Demais

**Dois craques, uma estatística: quem tem mais?**

Jogo de perguntas de futebol para navegador e celular. A cada rodada aparecem dois jogadores e uma pergunta, como *"Quem fez mais gols em Copas do Mundo: Klose ou Ronaldo Fenômeno?"*. Acerte rápido, emende sequências e cuidado com as pegadinhas.

### ▶ Jogar agora: **https://craque-demais.onrender.com/**

> Hospedado no plano grátis do Render: se ninguém acessou nos últimos 15 minutos, a primeira abertura leva cerca de 1 minuto. Depois disso fica rápido.

Projeto de fã, sem afiliação oficial com FIFA, clubes ou jogadores.

---

## Como jogar

1. Escolha 5, 10 ou 15 rodadas e toque em **Começar**.
2. Em cada rodada, escolha um dos dois jogadores antes de o tempo (15 s) acabar.
3. A revelação mostra os números reais, quantos % escolheram cada lado, a fonte do dado e, quando for o caso, o carimbo **PEGADINHA!**.
4. No fim aparecem a pontuação, a melhor sequência e os prêmios da partida.

**Pontuação**

| Regra | Valor |
|---|---|
| Acerto | 100 pontos |
| Bônus de velocidade | até +100, proporcional ao tempo que sobrou |
| Sequência de acertos | multiplica: 1,25x, 1,5x, 1,75x, até 2x |
| Rodada final | vale o dobro |
| Erro ou tempo esgotado | 0 e zera a sequência |

**Tipos de pergunta**

- **Normais:** dois jogadores sorteados com a mesma estatística no mesmo recorte, com diferença mínima entre eles (2 gols ou 1 expulsão) para a resposta não depender de detalhe de fonte.
- **Ao contrário:** "Quem fez **MENOS** gols?", para pegar quem só olha os nomes.
- **Pegadinhas:** pares escolhidos à mão em que a intuição erra (ex.: Klose, conhecido como cavalheiro, foi expulso em Copa; Pelé nunca foi). Aparecem a cada 3 ou 4 rodadas, sem aviso.

**Prêmios:** 🏆 Craque Demais · 🤡 Caiu em Todas (pegadinhas) · 🟥 Expulso (erros seguidos) · 💀 Perdeu o Pênalti sem Goleiro (errou o que quase todo mundo acerta).

**Repetir uma partida:** toda partida tem uma *semente*. Digitando a mesma semente na tela inicial, saem as mesmas perguntas na mesma ordem.

**Som:** apito do juiz no começo e no fim, "plim" no acerto, buzina no erro, tique nos últimos 5 segundos, "boing" na pegadinha, fanfarra de vitória e uma música de fundo em ritmo de samba 8 bits. Os botões 🎵 e 🔊 no topo ligam e desligam música e efeitos, e a escolha fica salva no navegador.

---

## Os dados

- **30 jogadores, 36 números:** gols e expulsões em Copas do Mundo, em [api/data/world-cup.json](poc/api/data/world-cup.json).
- **Fonte única: [RSSSF](https://www.rsssf.org)**, arquivo histórico de estatísticas de futebol. Cada número guarda a URL da página e a data da conferência. As expulsões trazem também uma nota com o jogo e o minuto.
- **Só jogadores aposentados da seleção**, para os totais não mudarem a cada Copa.
- **Segundo amarelo conta como expulsão.**
- Regra de qualidade: número sem fonte não entra. Um script de validação (`npm run validate`) rejeita dados sem URL, duplicados ou pares curados empatados, e roda também quando a API sobe.

---

## Como funciona

**Arquitetura**

```mermaid
flowchart LR
    rsssf[("RSSSF<br/>rsssf.org")]
    player(["Jogador<br/>celular ou PC"])

    subgraph browser["Navegador"]
        ui["Front Svelte 5<br/>Início · Pergunta · Revelação · Final<br/>cronômetro só visual"]
    end

    subgraph render["Render · um único serviço Node"]
        static["Arquivos do front<br/>web/dist"]
        api["API HTTP<br/>/api/*"]
        engine["Regras do jogo<br/>sorteio com semente<br/>tempo e pontuação"]
        memory[("Memória<br/>partidas e % de respostas")]
        data[("world-cup.json<br/>30 jogadores · 36 números")]
    end

    player --> ui
    ui -->|"carrega a página"| static
    ui -->|"HTTP / JSON"| api
    api --> engine
    engine <--> memory
    data -->|"lido e validado<br/>ao iniciar"| engine
    rsssf -.->|"conferência dos números<br/>URL + data em cada um"| data
```

**Uma rodada, do clique à revelação**

O navegador nunca recebe os números antes de responder: tempo, correção e pontos ficam no servidor.

```mermaid
sequenceDiagram
    actor J as Jogador
    participant F as Front (Svelte)
    participant A as API (Node)

    J->>F: Começar
    F->>A: POST /api/matches
    A-->>F: id da partida e semente

    loop cada rodada
        F->>A: GET /api/matches/:id/rounds/:n
        Note right of A: inicia o relógio da rodada
        A-->>F: pergunta e os dois jogadores, sem os números
        J->>F: escolhe um jogador (até 15 s)
        F->>A: POST .../rounds/:n/answer
        Note right of A: mede o tempo, corrige<br/>e calcula os pontos
        A-->>F: revelação: números, % de cada lado,<br/>fonte, pegadinha, pontos
    end

    F->>A: GET /api/matches/:id/summary
    A-->>F: placar final e prêmios
```

| Parte | Tecnologia |
|---|---|
| Front | Svelte 5 (runes) + Vite |
| API | Node 24, `node:http` puro, **sem dependências** |
| Som | Web Audio API; sons sintetizados em Python (ver abaixo) |
| Testes | `node --test` (17 testes) |
| Hospedagem | Render, plano grátis, um único serviço ([render.yaml](render.yaml)) |

**Decisões que valem destacar**

- **O servidor é a autoridade.** O navegador recebe a pergunta **sem** os números, e só os vê depois de responder. O tempo de cada rodada é medido no servidor (com 1,5 s de tolerância para a rede), e é o servidor que corrige e pontua. Abrir o DevTools não entrega a resposta.
- **Sorteio com semente.** O gerador usa um RNG determinístico (hash da semente + mulberry32): a mesma semente produz a mesma partida, o que facilita testes e vai permitir que todos numa sala multiplayer vejam a mesma sequência.
- **Sem banco por enquanto.** A API lê os lotes JSON e guarda partidas e respostas em memória. A estrutura do JSON já espelha as tabelas planejadas (`players`, `scopes`, `stats`, `curated_questions`), então trocar para um banco não muda o resto.
- **Pronta para ficar exposta.** Partidas expiram em 2 h (máximo de 2.000 em memória), o corpo das requisições é limitado, URLs malformadas não derrubam o servidor e caminhos com `../` não saem da pasta do site.
- **Um processo só em produção.** O mesmo servidor entrega a API em `/api` e o front compilado no resto. O deploy roda os testes e não sobe se algum falhar.

**API**

| Rota | O que faz |
|---|---|
| `GET /api/health` | estado e contagem dos dados |
| `POST /api/matches` | cria partida `{rounds, seed?}` |
| `GET /api/matches/:id/rounds/:n` | abre a rodada e inicia o relógio (sem os números) |
| `POST /api/matches/:id/rounds/:n/answer` | `{choice: "a" \| "b" \| null}`: corrige, pontua e devolve a revelação |
| `GET /api/matches/:id/summary` | placar final e dados dos prêmios |

---

**Sons sintetizados, sem samples**

Todos os efeitos e a música são gerados por código, com o sintetizador 8 bits do meu projeto *toolbox* (osciladores de onda quadrada, triangular e ruído, mais envelopes de volume). Os sons de futebol e o samba (melodia original, Sol maior, 104 BPM, com surdo, tamborim e ganzá) ficam em [make_audio.py](poc/web/scripts/make_audio.py). Por não usar gravações de terceiros, são livres de direitos autorais. No navegador, a [Web Audio API](poc/web/src/lib/sound.svelte.js) toca os efeitos com pouca latência e a música em loop sem emenda, só depois do primeiro clique (exigência dos navegadores).

## Rodar localmente

Requer Node 22 ou mais novo.

```bash
cd poc
npm install
npm run dev     # API em :3001 + front em :5173
npm test        # testes da API
```

Abrir http://localhost:5173. Mais detalhes, estrutura de pastas e deploy em [poc/README.md](poc/README.md).

---

## Limites conhecidos e próximos passos

Esta é uma **prova de conceito** de um jogador por aparelho. Limites atuais:

- **Memória volátil:** no plano grátis o servidor dorme ou reinicia, e partidas e porcentagens voltam do zero.
- **Avatar provisório:** iniciais nas cores do país, até decidir como tratar imagens de jogadores (direito de imagem).
- **Um recorte só:** Copas do Mundo, com gols e expulsões.

Próximos passos planejados:

1. **Banco de dados** (Postgres) no lugar do JSON e da memória.
2. **Multiplayer:** sala com código curto, cada pessoa responde no próprio celular, sem cadastro.
3. **Mais dados:** Champions, ligas, seleções, assistências e mais pegadinhas curadas.
