// RayHector Adventures — level3.js
// Fase 2, 'colina': Colina do Zumbi. Mesmo cenário; os cinco inimigos;
// obstáculos mais densos; arena do Mugly no fim, sem goal.
window.FG = window.FG || {};

(function () {
  'use strict';

  var kit = FG.levelkit, forest = FG.forest;
  var solids = forest.makeSolids();
  var hazards = forest.makeHazards();
  var checkpoints = forest.makeCheckpoints();
  var waters = forest.waters || [];

  // Nenhum regular depois de x=8200 — a arena é do chefão.
  var enemyDefs = [
    { type: 'lagartola',  x: 1100, y: 590, range: 90 },
    { type: 'sapdota',    x: 1520, y: 550, range: 70 },
    { type: 'grilotola',  x: 1900, y: 456, range: 60 },
    { type: 'parrotune',  x: 2360, y: 380, range: 140 },
    { type: 'abelhota',   x: 2800, y: 460, range: 120 },
    { type: 'lagartola',  x: 3660, y: 468, range: 80 },
    { type: 'sapdota',    x: 4300, y: 520, range: 80 },
    { type: 'grilotola',  x: 5000, y: 460, range: 70 },
    { type: 'parrotune',  x: 5800, y: 430, range: 150 },
    { type: 'abelhota',   x: 6680, y: 300, range: 130 },
    { type: 'lagartola',  x: 7220, y: 390, range: 80 },
    { type: 'sapdota',    x: 7780, y: 500, range: 80 },
  ];

  var obstacleDefs = [
    { type: 'pendulo',     x: 1920, y: 300, len: 175, arc: 0.85, period: 2.7 },
    { type: 'espinhorolo', x: 2360, y: 576, w: 44, range: 160, speed: 120 },
    { type: 'desmorona',   x: 2580, y: 420, w: 80 },
    { type: 'sopro',       x: 3880, y: 300, w: 64, h: 160 },
    { type: 'pendulo',     x: 4780, y: 200, len: 170, arc: 0.8, period: 2.8 },
    { type: 'cipo',        x1: 5380, y1: 460, x2: 5680, y2: 470, sag: 78 },
    { type: 'espinhorolo', x: 5900, y: 576, w: 44, range: 180, speed: 135 },
    { type: 'sopro',       x: 6920, y: 220, w: 74, h: 200 },
    { type: 'pendulo',     x: 7300, y: 220, len: 165, arc: 0.7, period: 2.5 },
    { type: 'desmorona',   x: 7780, y: 520, w: 90 },
  ];

  var lumis = [];
  function L(x, y, n, dx, tint) { kit.lumiLine(lumis, x, y, n, dx, tint); }
  function C(x, y, n, dy, tint) { kit.lumiCol(lumis, x, y, n, dy, tint); }
  function A(cx, apexY, span, sag, n, tint) { kit.lumiArc(lumis, cx, apexY, span, sag, n, tint); }

  L(250, 530, 4, 52);
  L(128, 438, 2, 24);
  A(1320, 478, 170, 28, 5);
  L(1480, 448, 3, 40);
  L(1700, 404, 3, 36);
  L(1920, 460, 3, 40);
  L(2380, 454, 3, 42);
  L(2600, 404, 2, 40, 'purple');
  A(3310, 560, 220, 36, 6);
  L(3680, 472, 3, 40);
  C(3910, 430, 3, -44, 'purple');
  L(4100, 494, 2, 40);
  A(4380, 500, 140, 28, 4);
  C(4720, 500, 4, -42);
  L(4780, 324, 3, 44);
  L(5040, 464, 3, 48);
  A(5530, 480, 250, 40, 6, 'purple');
  L(6400, 484, 3, 44);
  L(6680, 404, 3, 40);
  C(6955, 330, 4, -44, 'purple');
  L(7240, 394, 3, 40);
  L(7520, 464, 3, 44);
  L(7800, 504, 2, 40, 'purple');
  L(8400, 584, 3, 58);               // um pouco menos na arena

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
    id: 'colina',
    nome: 'Colina do Zumbi',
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
    bossId: 'mugly',
    bossTriggerX: 8500,
    arena: { x: 8200, w: 1400 },
    reset: reset,
    update: update,
    drawBack: drawBack,
    drawSolids: drawSolids,
    drawFront: drawFront,
  });
})();
