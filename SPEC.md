# RayHector Adventures — especificação

Jogo novo, irmão do RayHector (`/Users/william/vscode-projects/rayhector`).
Canvas 960×540, namespace `window.FG`, sem build, `file://`.
Por agora **só o bioma Floresta: 3 fases + 1 chefão no fim da terceira**.

Título no mapa: **SELVA**. Nome do jogo: **RayHector Adventures**. Texto do jogo em português.

## O que já está no disco (não reescrever)

| arquivo | papel |
|---|---|
| `player.js` | Heitor — física e desenho. NÃO mexer. |
| `companion.js` | MurphOliver. NÃO reescrever o desenho; o engine o resgata na fase 1. |
| `assets.js` | cabeças do Heitor e do Murph. NÃO mexer. |
| `audio.js` | WebAudio. Usar `musica: 'overworld'` nas fases e `'boss'` no chefão. |
| `obstacles.js` | tipos `plataforma`, `desmorona`, `sopro`, `pendulo`, `espinhorolo`, `cipo`, `tronco`. Só esses. |
| `levelkit.js` | kit. Pode ganhar lumi roxa (ver abaixo). |
| `touch.js` | toque. Patch mínimo: botão B usa `FG.kalimba` no lugar de `FG.babachops`. |
| `engine.js` | copiado do rayhector — PATCH, não reescrever do zero. |
| `assets/mapa-floresta.jpg` | fundo do mapa (estilo DKC, layout do desenho da criança). |
| `assets/mugly.jpg` | retrato do chefão (referência visual). |
| `assets/kalimba.jpg` | retrato da Crazy Kalimba. |
| `assets/inimigos.jpg` | folha dos 5 inimigos. |
| `assets/floresta-cenario.jpg` | referência do cenário (casa na árvore, cachoeira, lumis-coelho, sol). |

## Contratos novos

### Mapa (`map.js` → `FG.map`) — PRIMEIRA TELA

O jogo **abre no mapa**, não num menu de título. Estado do engine: `'map'`.

- Fundo: desenhar `assets/mapa-floresta.jpg` cobrindo 960×540 (`drawImage` cover).
- Três nós jogáveis (pads azuis da arte), nesta ordem, em coordenadas de canvas 960×540 (frações da imagem 16:9):

| i | id | nome | x | y | fase |
|---|---|---|---|---|---|
| 0 | `ninho` | Ninho da Árvore | 307 | 281 | level 0 |
| 1 | `vagalume` | Vaga-lume Voadora | 403 | 367 | level 1 |
| 2 | `colina` | Colina do Zumbi | 528 | 313 | level 2 (chefão no fim) |

Há um quarto pad na arte (o de cima, perto da cachoeira, ~307,205) — **decorativo**, não entra. A estrela dourada e o coliseu de olho vermelho são o marco do chefão (fim da 3ª fase), não um quarto nó.

- Polyline de caminhada (canvas px):  
  `(175,230)` casa na árvore → `(307,281)` → `(403,367)` → `(528,313)` → `(691,259)` estrela.
- O avatar (Heitor pequenino + Murph voando atrás) anda pela polyline com ← → / A D. Sem pulo no mapa: ESPAÇO / PULO **entra** no nó em que está, se desbloqueado.
- Progresso: `FG.engine.mapUnlocked` = índice do maior nó liberado (começa em 0). Completar a fase i libera i+1.
- Nós travados: pad cinza, sem brilho. Nós abertos: brilho dourado. Nó completo: estrela pequena.
- Ao voltar do `'fase'` (fase 1 ou 2 completa), o avatar fica no nó recém-concluído.
- `quitToMenu` do pause volta para `'map'`, não para um menu.
- Primeiro gesto destrava áudio (`FG.engine.gesture`).

### Fases — mesmo cenário, mesma duração

`forest.js` exporta `FG.forest`:

```
W = 9600, H = 720
makeSolids()  // a MESMA geometria para as 3 fases
drawBack(ctx, cam, t)
drawSolids(ctx, cam)
drawFront(ctx, cam)
playerStart: { x: 220, y: 520 }   // sai da casa na árvore à esquerda
```

As três fases **compartilham** W, H, solids, checkpoints, paleta e pintura.
Só mudam `enemyDefs`, `obstacleDefs` e as lumis (mesma quantidade ±10%, mesmas cores).
Duração = mesmo W. Não alongar a 3ª.

Ritmo do sólido (todos os 9600 px, as 3 fases):

1. **0–900** casa na árvore à esquerda (tronco sólido, plataforma da porta, chão de grama). O jogador SAI da casa.
2. **900–2800** tutorial de grama, degraus suaves, sem fosso mortal.
3. **2800–4200** cachoeira (visual + poça rasa `waters` ou hazard leve) com pedras em volta. Lumis amarelas em volta, algumas roxas.
4. **4200–6200** colinas da selva, plataformas, um vão pulável com duplo.
5. **6200–8200** copa / ilhas / um cipo ou sopro (a fase decide se usa).
6. **8200–9600** reta final:
   - fases 0 e 1: **casa na árvore da chegada** (`goal` = porta, AABB). Entrar completa a fase.
   - fase 2: **arena do Mugly** (chão plano, `bossTriggerX` ~ 8500, `arena` ~ 8200..9600). Sem `goal`.

Alturas: pulo simples ~118px, duplo ~236px. Nada inalcançável. `tests/reach.js` tem de passar nas 3.

Checkpoints: 3 por fase, nos mesmos X nas três (ex. 2500, 5000, 7500).

### Lumis

- Amarela (`tint: 'gold'`, `value: 1`) — orbe com orelhas de coelho (o desenho da criança).
- Roxa (`tint: 'purple'`, `value: 2`) — a mesma forma, vale o dobro.
- `coletarLumis` chama `FG.engine.addLumi(l.value || 1)`.
- Contador atravessa fases; zera só em jogo novo (voltar ao mapa NÃO zera; só um “jogo novo” explícito, se houver — por agora o mapa persiste a partida).

### Sem chefão nas fases 1 e 2

- `bossId: null`, sem `bossTriggerX` (ou `Infinity`).
- `goal: { x, y, w, h }` na porta da casa do fim. Overlap com o player → `FG.engine.setState('fase')`.
- Engine: se `!FG.level.bossId` ou `!FG.enemies.boss`, **não** chama `boss.start()`. Guardar todos os acessos a `boss`.

### Fase 3

- `bossId: 'mugly'`, `bossTriggerX` perto do fim, `arena`.
- Vitória do Mugly → `setState('victory')` (é a última fase).
- Ajudante: Crazy Kalimba (`FG.kalimba`), tecla B, mesmo contrato do Baba Chops.

### MurphOliver desde a fase 1

Em `loadLevel`, depois do `companion.reset(false)`:

```
if (FG.companion && !FG.companion.active && FG.companion.rescue)
  FG.companion.rescue(FG.level.playerStart.x - 60, FG.level.playerStart.y);
```

`startGame`/`abrir partida pelo mapa` ainda chama `companion.reset(true)` e em seguida o `loadLevel` o resgata. Ele está ativo em todas as 3 fases.

### Engine — patches obrigatórios

1. Estado inicial `'map'`. `draw()` se `state==='map'` chama `FG.map.update/draw`.
2. `setAction`: em `'map'`, jump entra no nó; left/right andam. Em `'fase'`, jump volta ao mapa (não `nextLevel`). Em `'victory'`, jump volta ao mapa e zera a partida (lumis, unlocked=0) OU deixa vitória até ESPAÇO — ESPAÇO recomeça no mapa com progresso zerado.
3. `quitToMenu` → `'map'`.
4. `loadLevel` resgata o Murph sempre.
5. Goal AABB se `FG.level.goal`.
6. Boss opcional.
7. Atualizar/desenhar `FG.kalimba` no lugar da cadeia babachops/allister/simon/poe/icky/rabie/maggie/touille. Remover as outras referências (os arquivos não existem neste jogo).
8. HUD: nome da fase, lumis, corações. Título do jogo **RayHector Adventures**.
9. `drawMenu` pode morrer ou virar um overlay no mapa (nome + dica). Preferir overlay no mapa.
10. `?fase=N` ainda funciona (pula o mapa, entra na fase). `?chefe=1` só na fase 3.

### Inimigos (`enemies.js` novo, curto)

Tipos (nomes EXATOS dos desenhos):

| type | visual | IA |
|---|---|---|
| `lagartola` | 3 bolas roxas com 2 espinhos laranja cada, perninhas | patrulha no chão. **Não pise** (espinhos). Soco mata. |
| `parrotune` | papagaio verde, bico cinza | voo em senoide (como voadeira). Piso e soco matam. |
| `sapdota` | sapo metade vermelho / metade azul | pula em arcos na direção do player. Piso e soco. |
| `grilotola` | grilo verde gordinho, bochechas rosa | pulos curtos no chão, parado entre pulos. Piso e soco. |
| `abelhota` | abelha amarela/preta, abdômen verde, zangada | paira e investe em linha no player, recarrega. Piso e soco. |

Pintura canvas fiel a `assets/inimigos.jpg`. Mesmo contrato: `list`, `reset`, `update`, `draw`, `registerBoss`, `kill`, `clearRegulares`, `fx`, `boss`.

Elenco por fase (mesma duração, densidade crescente):

- Fase 1: lagartola + sapdota (~8)
- Fase 2: parrotune + grilotola + lagartola (~10)
- Fase 3: os cinco (~12), longe da arena

### Mugly (`boss-mugly.js`)

Registra `FG.enemies.registerBoss('mugly', ...)`.
Visual: `assets/mugly.jpg` — dinossauro amarelo gordo, chifres vermelhos, boca roxa, garras vermelhas, pintas na barriga. Canvas, sem sprite obrigatório.
Contrato comum dos chefões do rayhector, afrouxado: 6 HP, 3 ataques com telegraph ≥1.1s, estado `exposto` ~3.2s com ponto fraco ~150px do chão, dano de contato 1, nada machuca na janela, `forceExpose`, `takeHit`, morte ~2.5s → `setState('victory')`. Kalimba recarrega a cada 18s.
Ataques temáticos: cusparada roxa, salto com tremor, chuva de dentes/espinhos vermelhos. (Investida/corrida removida.)

### Crazy Kalimba (`crazykalimba.js` → `FG.kalimba`)

Cópia do contrato de `babachops.js` do rayhector (`/Users/william/vscode-projects/rayhector/babachops.js`):
- `disponivel()` só com `bossId==='mugly'` e boss started && !dead
- `podeComandar()`, `command()`, `reset`, `update`, `draw`
- mode `fora|entra|soca|sai`, REST_MAX 18, um `takeHit`
- Visual: `assets/kalimba.jpg` — corpo partido azul/vermelho, kalimba de palhetas de madeira NA CABEÇA, bracinhos, voa e dá um soco.
- Engine chama `FG.kalimba.update/draw` e `command()` na borda do `baba` (tecla B).
- touch.js: o botão `baba` consulta `FG.kalimba.disponivel/podeComandar/restTimer`.

### index.html

Ordem:

```
assets.js audio.js levelkit.js forest.js
level1.js level2.js level3.js
obstacles.js player.js companion.js
crazykalimba.js enemies.js boss-mugly.js
map.js engine.js touch.js
```

Título: RayHector Adventures. Mesmo shell do rayhector (canvas 960×540, input de senha).

### Testes

`tests/smoke.js` reescrito para este jogo:
- abre no mapa
- entra na fase 1, teleporta no `goal`, confirma estado `'fase'`, volta ao mapa
- fase 2 idem
- fase 3: arena, Mugly dispara, Kalimba (B) tira 1 HP, mata o chefão, `'victory'`
- MurphOliver `active===true` já na fase 1

`tests/reach.js`: ARQS = `levelkit.js forest.js level1.js level2.js level3.js`. Passar nas 3.

Não precisa portar toque.js/som.js neste round se o tempo apertar; smoke + reach são obrigatórios.
