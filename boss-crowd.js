// RayHector Adventures — boss-crowd.js
// FG.crowd: 30 réplicas do explorador do pântano atrás de uma cerca, em
// cada arena de chefão. Torcem pelo chefão o tempo todo; quando o jogador
// leva dano, comemoram (pulam, trocam de pose, gritaria).
//
// Sem referência a outros módulos FG no load. player.js não é tocado:
// o dano é detectado pela queda de hp entre frames.
window.FG = window.FG || {};

(function () {
  'use strict';

  var COUNT = 30;
  var ROWS = 3;
  var CHEER_DUR = 1.45;
  var DRAW_H = 96;           // altura visual de um torcedor (pés no y)
  var FENCE_H = 58;

  function carrega(src) {
    if (typeof Image === 'undefined') {
      return { complete: false, naturalWidth: 0, naturalHeight: 0 };
    }
    var im = new Image();
    im.src = src;
    return im;
  }

  var sprIdle = carrega('assets/crowd-idle.png');
  var sprCheer = carrega('assets/crowd-cheer.png');
  var sprDance = carrega('assets/crowd-dance.png');

  function sprOk(im) {
    return im && im.complete && (im.naturalWidth || im.width) > 0;
  }

  function seed01(i, salt) {
    var v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  var fans = [];
  var fence = null;          // { x, y, w, groundY }
  var lastHp = null;
  var cheerT = 0;
  var laid = false;

  function groundYAt(x) {
    var solids = FG.level && FG.level.solids;
    if (!solids) return 620;
    var best = 620;
    for (var i = 0; i < solids.length; i++) {
      var s = solids[i];
      if (x >= s.x && x <= s.x + s.w && s.y < best) best = s.y;
    }
    return best;
  }

  function layout() {
    fans.length = 0;
    fence = null;
    laid = false;
    lastHp = null;
    cheerT = 0;
    var a = FG.level && FG.level.arena;
    if (!a || !FG.level.bossId) return;

    var gy = groundYAt(a.x + a.w * 0.5);
    var per = COUNT / ROWS;
    var i;
    for (i = 0; i < COUNT; i++) {
      var row = (i / per) | 0;             // 0 = fundo (mais alto na tela)
      var col = i % per;
      var sd = seed01(i, 17);
      var t = (col + 0.5 + (sd - 0.5) * 0.38) / per;
      var x = a.x + 28 + t * (a.w - 56);
      // arquibancada: fundo mais alto e um pouco menor
      var y = gy - 8 - (ROWS - 1 - row) * 16 - sd * 4;
      fans.push({
        x: x,
        y: y,
        row: row,
        sd: sd,
        flip: sd > 0.42 ? 1 : -1,
        scale: (0.72 + row * 0.12) + sd * 0.16,
        pose: (i + (sd > 0.5 ? 1 : 0)) % 2,  // 0 cheer, 1 dance
        delay: sd * 0.22,
      });
    }
    // desenha fundo → frente, esquerda → direita (cerca por cima no fim)
    fans.sort(function (p, q) {
      if (p.row !== q.row) return p.row - q.row;
      return p.x - q.x;
    });
    fence = { x: a.x + 8, y: gy - FENCE_H, w: a.w - 16, groundY: gy };
    laid = true;
  }

  function naArena() {
    var a = FG.level && FG.level.arena;
    var p = FG.player;
    if (!a || !p) return false;
    var cx = p.x + p.w / 2;
    return cx > a.x - 80 && cx < a.x + a.w + 80;
  }

  function comemorar() {
    cheerT = CHEER_DUR;
    if (FG.audio && FG.audio.sfx) FG.audio.sfx('crowdCheer');
  }

  function update(dt) {
    if (!laid) return;
    var p = FG.player;
    if (p) {
      if (lastHp != null && p.hp < lastHp && naArena()) comemorar();
      lastHp = p.hp;
    }
    if (cheerT > 0) cheerT = Math.max(0, cheerT - dt);
  }

  function drawFan(ctx, fan, cam, t) {
    var hopping = cheerT > 0 && (CHEER_DUR - cheerT) > fan.delay;
    var img = sprIdle;
    if (hopping) img = fan.pose ? sprDance : sprCheer;
    if (!sprOk(img)) return;

    var hop = 0;
    var squash = 1;
    if (hopping) {
      var u = (CHEER_DUR - cheerT - fan.delay) * (6.2 + fan.sd * 2);
      hop = Math.abs(Math.sin(u)) * (14 + fan.sd * 8);
      squash = 1 + Math.sin(u) * 0.08;
    } else {
      hop = Math.sin(t * 2.4 + fan.sd * 18) * 1.8;
    }

    var h = DRAW_H * fan.scale * squash;
    var w = h * (img.naturalWidth || img.width) / (img.naturalHeight || img.height || 1);
    var sx = fan.x - cam.x;
    var sy = fan.y - cam.y - hop;
    if (sx + w < -20 || sx - w > 980) return;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(fan.flip, 1);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }

  function drawFence(ctx, cam) {
    if (!fence) return;
    var x = fence.x - cam.x;
    var y = fence.y - cam.y;
    var w = fence.w;
    var h = FENCE_H;
    var gy = fence.groundY - cam.y;
    ctx.save();

    // sombra no chão
    ctx.fillStyle = 'rgba(20,12,8,0.28)';
    ctx.fillRect(x, gy - 4, w, 6);

    // tábuas horizontais
    var rails = [8, 24, 40];
    var i;
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 5;
    ctx.lineCap = 'butt';
    for (i = 0; i < rails.length; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y + rails[i]);
      ctx.lineTo(x + w, y + rails[i]);
      ctx.stroke();
      ctx.strokeStyle = i === 1 ? '#7a5230' : '#4a3018';
    }
    ctx.strokeStyle = '#c4a070';
    ctx.lineWidth = 1.2;
    for (i = 0; i < rails.length; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y + rails[i] - 2);
      ctx.lineTo(x + w, y + rails[i] - 2);
      ctx.stroke();
    }

    // mourões
    var gap = 46;
    var n = Math.max(2, Math.round(w / gap));
    for (i = 0; i <= n; i++) {
      var px = x + (i / n) * w;
      ctx.fillStyle = '#3a2414';
      ctx.fillRect(px - 4, y - 6, 8, h + 10);
      ctx.fillStyle = '#8a5a32';
      ctx.fillRect(px - 3, y - 6, 3, h + 10);
      ctx.fillStyle = '#d0b080';
      ctx.fillRect(px - 3, y - 6, 8, 3);
    }

    // arame frouxo entre os mourões (X leve)
    ctx.strokeStyle = 'rgba(40,32,24,0.55)';
    ctx.lineWidth = 1;
    for (i = 0; i < n; i++) {
      var a = x + (i / n) * w;
      var b = x + ((i + 1) / n) * w;
      ctx.beginPath();
      ctx.moveTo(a + 4, y + 10);
      ctx.lineTo(b - 4, y + 38);
      ctx.moveTo(a + 4, y + 38);
      ctx.lineTo(b - 4, y + 10);
      ctx.stroke();
    }

    ctx.restore();
  }

  function draw(ctx, cam) {
    if (!laid || !fence) return;
    var t = (FG.engine && FG.engine.time) || 0;
    var i;
    // culling horizontal da cerca: se a arena inteira está fora, sai
    var x0 = fence.x - cam.x;
    if (x0 + fence.w < -40 || x0 > 1000) return;
    for (i = 0; i < fans.length; i++) drawFan(ctx, fans[i], cam, t);
    drawFence(ctx, cam);
  }

  function reset() { layout(); }

  FG.crowd = {
    reset: reset,
    update: update,
    draw: draw,
    // testes
    count: function () { return fans.length; },
    cheering: function () { return cheerT > 0; },
    laidOut: function () { return laid; },
  };
})();
