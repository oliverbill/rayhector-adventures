# RayHector Adventures

Jogo de plataforma 2D em HTML5, irmão do [RayHector](https://oliverbill.github.io/rayhector/). O Heitor e o MurphOliver atravessam a **Selva**: três fases do mesmo bosque, e o chefão **Mugly** só no fim da terceira.

A primeira tela é um **mapa** no estilo Donkey Kong Country — o avatar anda de pad em pad, e cada um abre uma fase.

## Jogar

Produção: [oliverbill.github.io/rayhector-adventures](https://oliverbill.github.io/rayhector-adventures/)

Local: duplo-clique em `index.html`, ou:

```bash
cd ~/vscode-projects/rayhector-adventures
python3 -m http.server 8765
```

Abra http://localhost:8765

Atalhos de teste: `?fase=1` (Ninho da Árvore), `?fase=3&chefe=1` (já na arena do Mugly).

## Controles

| tecla | toque | ação |
|---|---|---|
| ← → / A D | ◀ ▶ | correr (no mapa: andar pelo caminho) |
| ESPAÇO / Z / ↑ / W | PULO | pular / no mapa, **entrar na fase** |
| X / K | SOCO | soco |
| C | MURPH | cócegas no Mugly (só na luta) |
| B | KALIMBA | a Crazy Kalimba voa e dá um soco no Mugly |

## O bioma

| pad | fase | o que muda |
|---|---|---|
| Ninho da Árvore | 1 | lagartola + sapdota; casa na árvore no fim |
| Vaga-lume Voadora | 2 | parrotune, grilotola, cipós |
| Colina do Zumbi | 3 | os cinco bichos + **Mugly** no coliseu |

As três fases têm o **mesmo tamanho** (9600×720) e o **mesmo chão**: casa na árvore à esquerda, cachoeira, selva ao fundo com o sol no horizonte. Só mudam obstáculos e inimigos.

Lumis amarelas valem 1; **roxas valem 2**. As duas têm orelhas de coelho, como no desenho.

## Elenco

- **Heitor** e **MurphOliver** — já juntos na primeira fase
- **Lagartola, Parrotune, Sapdota, Grilotola, Abelhota**
- **Mugly** — o dinossauro amarelo (8 de vida)
- **Crazy Kalimba** — voa na luta e dá um soco (tecla B)
- **Plateia do pântano** — 30 exploradores atrás da cerca, torcendo pelo chefão; comemoram quando o Heitor leva dano

Os outros biomas entram depois.

## Testes

```bash
node tests/smoke.js     # mapa → 3 fases → Kalimba → vitória
node tests/reach.js 0   # alcançabilidade (0, 1 ou 2)
```
