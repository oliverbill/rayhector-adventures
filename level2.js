// RayHector Adventures — level2.js
// Fase 1, 'vagalume': Vaga-lume Voadora. Mesmo cenário; parrotune,
// grilotola e lagartola; cipó no vão, sopro na copa. Sem chefão.
window.FG = window.FG || {};

(function () {
  'use strict';

  var kit = FG.levelkit, forest = FG.forest;
  var solids = forest.makeSolids();
  var hazards = forest.makeHazards();
  var checkpoints = forest.makeCheckpoints();
  var waters = forest.waters || [];

  var enemyDefs = [
    { type: 'lagartola',  x: 1120, y: 590, range: 90 },
    { type: 'grilotola',  x: 1680, y: 400, range: 60 },
    { type: 'parrotune',  x: 2100, y: 420, range: 130 },
    { type: 'lagartola',  x: 2700, y: 590, range: 100 },
    { type: 'grilotola',  x: 3680, y: 468, range: 70 },
    { type: 'parrotune',  x: 4300, y: 430, range: 140 },
    { type: 'lagartola',  x: 5040, y: 460, range: 80 },
    { type: 'grilotola',  x: 5900, y: 580, range: 70 },
    { type: 'parrotune',  x: 6680, y: 320, range: 150 },
    { type: 'lagartola',  x: 7780, y: 500, range: 90 },
  ];

  var obstacleDefs = [
    { type: 'plataforma', x: 1980, y: 460, w: 90, dx: 80, dy: -10, period: 4.0, phase: 0 },
    { type: 'desmorona',  x: 3880, y: 438, w: 80 },
    { type: 'cipo',       x1: 5380, y1: 470, x2: 5680, y2: 470, sag: 72 },
    { type: 'sopro',      x: 6920, y: 230, w: 70, h: 190 },
    { type: 'plataforma', x: 5480, y: 500, w: 90, dx: 70, dy: -30, period: 4.6, phase: 0.8 },
    { type: 'desmorona',  x: 7780, y: 520, w: 90 },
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
  L(3900, 422, 3, 36, 'purple');
  L(4100, 494, 2, 40);
  A(4380, 500, 140, 28, 4);
  C(4720, 500, 4, -42);
  L(4780, 324, 3, 44);
  L(5040, 464, 3, 48);
  A(5530, 480, 250, 40, 6, 'purple'); // sobre o cipó
  L(6400, 484, 3, 44);
  L(6680, 404, 3, 40);
  C(6955, 340, 4, -42, 'purple');     // dentro do sopro
  L(7240, 394, 3, 40);
  L(7520, 464, 3, 44);
  L(7800, 504, 2, 40, 'purple');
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
    id: 'vagalume',
    nome: 'Vaga-lume Voadora',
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
