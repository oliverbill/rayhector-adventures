// RayHector Adventures — level1.js
// Fase 0, 'ninho': Ninho da Árvore. Mesmo cenário da floresta; elenco
// manso (lagartola + sapdota), obstáculos suaves, casa da chegada.
window.FG = window.FG || {};

(function () {
  'use strict';

  var kit = FG.levelkit, forest = FG.forest;
  var solids = forest.makeSolids();
  var hazards = forest.makeHazards();
  var checkpoints = forest.makeCheckpoints();
  var waters = forest.waters || [];

  // Nenhum inimigo nos primeiros 900px (tutorial).
  var enemyDefs = [
    { type: 'lagartola', x: 1180, y: 590, range: 90 },
    { type: 'sapdota',   x: 1580, y: 560, range: 70 },
    { type: 'lagartola', x: 2140, y: 590, range: 80 },
    { type: 'sapdota',   x: 2680, y: 580, range: 80 },
    { type: 'lagartola', x: 3620, y: 590, range: 100 },
    { type: 'sapdota',   x: 4520, y: 460, range: 70 },
    { type: 'lagartola', x: 5860, y: 590, range: 110 },
    { type: 'sapdota',   x: 7280, y: 500, range: 80 },
  ];

  var obstacleDefs = [
    // vão 2030–2140, bem acima da pedra fixa em y=544
    { type: 'plataforma', x: 2040, y: 400, w: 90, dx: 80, dy: 0, period: 4.2, phase: 0 },
    // vão 2500–2580, entre o degrau 2360 e a laje 2580 (não empilha)
    { type: 'desmorona',  x: 2508, y: 468, w: 68 },
    { type: 'tronco',     x: 3220, y: 600, w: 120 },
    // elevador no vão 6530–6660; não senta em ilha nenhuma
    { type: 'plataforma', x: 6548, y: 500, w: 90, dx: 0, dy: -70, period: 5.0, phase: 0 },
  ];

  var lumis = [];
  function L(x, y, n, dx, tint) { kit.lumiLine(lumis, x, y, n, dx, tint); }
  function C(x, y, n, dy, tint) { kit.lumiCol(lumis, x, y, n, dy, tint); }
  function A(cx, apexY, span, sag, n, tint) { kit.lumiArc(lumis, cx, apexY, span, sag, n, tint); }

  // (1) sai da casa — prateleira à direita do tronco (o tronco é 20–110)
  L(250, 530, 4, 52);
  L(128, 438, 2, 24);
  // (2) tutorial de degraus
  A(1320, 478, 170, 28, 5);
  L(1480, 448, 3, 40);
  L(1700, 404, 3, 36);
  L(1920, 460, 3, 40);
  L(2380, 454, 3, 42);
  L(2600, 404, 2, 40, 'purple');
  // (3) cachoeira
  A(3310, 560, 220, 36, 6);
  L(3680, 472, 3, 40);
  L(3900, 422, 3, 36, 'purple');
  L(4100, 494, 2, 40, 'purple');
  // (4) colinas + vão
  A(4380, 500, 140, 28, 4);
  C(4720, 500, 4, -42);               // face direita do penhasco (acaba em 4670)
  L(4780, 324, 3, 44);
  L(5040, 464, 3, 48);
  A(5530, 500, 240, 48, 6, 'purple');
  // (5) copa
  L(6400, 484, 3, 44);
  L(6680, 404, 3, 40);
  L(6960, 324, 3, 36, 'purple');
  L(7240, 394, 3, 40);
  L(7520, 464, 3, 44);
  L(7800, 504, 2, 40);
  // (6) reta até a casa
  L(8400, 584, 4, 58);
  L(9040, 530, 3, 48);

  var sparks = kit.makeSparks(64);
  var sprGold = null, sprPurple = null;
  function sprites() {
    if (!sprGold) {
      sprGold = kit.makeLumiSprite();
      sprPurple = kit.makeLumiSpritePurple();
    }
  }

  function reset() {
    for (var i = 0; i < lumis.length; i++) lumis[i].taken = false;
    kit.apagarFaiscas(sparks);
  }

  function update(dt) {
    kit.coletarLumis(lumis, sparks, dt);
  }

  function drawBack(ctx, cam) {
    forest.drawBack(ctx, cam, FG.engine.time);
  }

  function drawSolids(ctx, cam) {
    sprites();
    forest.drawSolids(ctx, cam);
    var t = FG.engine.time;
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    kit.desenharLumis(ctx, cam, lumis, sprGold, t, sprPurple);
    kit.desenharFaiscas(ctx, sparks);
    ctx.restore();
  }

  function drawFront(ctx, cam) {
    forest.drawFront(ctx, cam);
  }

  FG.levels = FG.levels || [];
  FG.levels.push({
    id: 'ninho',
    nome: 'Ninho da Árvore',
    musica: 'overworld',
    W: forest.W,
    H: forest.H,
    playerStart: forest.playerStart,
    solids: solids,
    hazards: hazards,
    checkpoints: checkpoints,
    waters: waters,
    enemyDefs: enemyDefs,
    obstacleDefs: obstacleDefs,
    lumis: lumis,
    bossId: null,
    goal: { x: 9100, y: 520, w: 70, h: 100 },
    reset: reset,
    update: update,
    drawBack: drawBack,
    drawSolids: drawSolids,
    drawFront: drawFront,
  });
})();
