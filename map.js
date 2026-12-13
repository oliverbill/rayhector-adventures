// RayHector Adventures — FG.map: primeira tela. Avatar anda na polyline; pulo entra no nó.
// Nenhuma referência a outros módulos FG no load — só em runtime.
window.FG = window.FG || {};

(function () {
  'use strict';

  var VIEW_W = 960, VIEW_H = 540;
  var SPEED = 180;
  var ENTER_R = 36;

  var NODES = [
    { i: 0, id: 'ninho',    nome: 'Ninho da Árvore',     x: 307, y: 281 },
    { i: 1, id: 'vagalume', nome: 'Vaga-lume Voadora',   x: 403, y: 367 },
    { i: 2, id: 'colina',   nome: 'Colina do Zumbi',     x: 528, y: 313 },
  ];

  var POLY = [
    { x: 175, y: 230 },
    { x: 307, y: 281 },
    { x: 403, y: 367 },
    { x: 528, y: 313 },
    { x: 691, y: 259 },
  ];

  var segs = [];
  var totalLen = 0;
  for (var i = 0; i < POLY.length - 1; i++) {
    var dx = POLY[i + 1].x - POLY[i].x;
    var dy = POLY[i + 1].y - POLY[i].y;
    var len = Math.sqrt(dx * dx + dy * dy);
    segs.push({
      x0: POLY[i].x, y0: POLY[i].y,
      x1: POLY[i + 1].x, y1: POLY[i + 1].y,
      len: len, s0: totalLen,
    });
    totalLen += len;
  }

  function sAtXY(x, y) {
    var bestS = 0, bestD = Infinity;
    for (var k = 0; k < segs.length; k++) {
      var g = segs[k];
      var vx = g.x1 - g.x0, vy = g.y1 - g.y0;
      var t = g.len > 0 ? ((x - g.x0) * vx + (y - g.y0) * vy) / (g.len * g.len) : 0;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      var px = g.x0 + t * vx, py = g.y0 + t * vy;
      var ddx = px - x, ddy = py - y;
      var d = ddx * ddx + ddy * ddy;
      if (d < bestD) { bestD = d; bestS = g.s0 + t * g.len; }
    }
    return bestS;
  }

  function posAtS(s) {
    if (s <= 0) return { x: POLY[0].x, y: POLY[0].y };
    if (s >= totalLen) return { x: POLY[POLY.length - 1].x, y: POLY[POLY.length - 1].y };
    for (var k = 0; k < segs.length; k++) {
      var g = segs[k];
      if (s <= g.s0 + g.len) {
        var t = g.len > 0 ? (s - g.s0) / g.len : 0;
        return { x: g.x0 + (g.x1 - g.x0) * t, y: g.y0 + (g.y1 - g.y0) * t };
      }
    }
    return { x: POLY[POLY.length - 1].x, y: POLY[POLY.length - 1].y };
  }

  var nodeS = [];
  for (var ni = 0; ni < NODES.length; ni++) nodeS.push(sAtXY(NODES[ni].x, NODES[ni].y));

  var img = null;
  var imgOk = false;
  if (typeof Image !== 'undefined') {
    try {
      img = new Image();
      img.onload = function () { imgOk = !!(img.naturalWidth || img.width); };
      img.onerror = function () { imgOk = false; };
      img.src = 'assets/mapa-floresta.jpg';
    } catch (e) {
      img = null;
      imgOk = false;
    }
  }

  // Começa no início da trilha, longe do ninho: o mapa só some quando o
  // jogador chega no nó e aperta ESPAÇO. Depois de uma fase, volta ao nó.
  var s = 0;
  var facing = 1;
  var tAnim = 0;
  var moving = false;

  function unlockedMax() {
    var u = 0;
    if (FG.engine && FG.engine.mapUnlocked != null) u = FG.engine.mapUnlocked;
    if (u < 0) u = 0;
    return u;
  }

  function nodeNear() {
    var p = posAtS(s);
    var near = null, best = ENTER_R * ENTER_R;
    for (var k = 0; k < NODES.length; k++) {
      var n = NODES[k];
      var ddx = p.x - n.x, ddy = p.y - n.y;
      var d = ddx * ddx + ddy * ddy;
      if (d <= best) { best = d; near = n; }
    }
    return near;
  }

  function tryEnter() {
    var n = nodeNear();
    if (!n) return false;
    if (n.i > unlockedMax()) return false;
    if (FG.engine && typeof FG.engine.enterLevel === 'function') FG.engine.enterLevel(n.i);
    return true;
  }

  function placeOnNode(i) {
    var idx = i | 0;
    if (idx < 0) idx = 0;
    if (idx > NODES.length - 1) idx = NODES.length - 1;
    s = nodeS[idx];
  }

  function reset(novoJogo) {
    tAnim = 0;
    facing = 1;
    moving = false;
    if (novoJogo) { s = 0; facing = 1; }
    else placeOnNode(Math.min(unlockedMax(), NODES.length - 1));
  }

  function update(dt) {
    tAnim += dt;
    var dir = 0;
    var inp = FG.input;
    if (inp) {
      if (inp.right) dir += 1;
      if (inp.left) dir -= 1;
    }
    moving = dir !== 0;
    if (dir !== 0) facing = dir;
    s += dir * SPEED * dt;
    if (s < 0) s = 0;
    if (s > totalLen) s = totalLen;
  }

  function drawCover(ctx) {
    var iw = img && (img.naturalWidth || img.width);
    var ih = img && (img.naturalHeight || img.height);
    if (imgOk && img && iw && ih) {
      var sc = Math.max(VIEW_W / iw, VIEW_H / ih);
      var dw = iw * sc, dh = ih * sc;
      ctx.drawImage(img, (VIEW_W - dw) / 2, (VIEW_H - dh) / 2, dw, dh);
      return;
    }
    drawFallback(ctx);
  }

  function drawFallback(ctx) {
    var g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#4aa0d8');
    g.addColorStop(0.45, '#2e7ab0');
    g.addColorStop(1, '#1a4a78');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.fillStyle = '#3d9ad6';
    ctx.beginPath();
    ctx.ellipse(480, 430, 520, 90, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2f7a3a';
    ctx.beginPath();
    ctx.ellipse(470, 320, 310, 170, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9448';
    ctx.beginPath();
    ctx.ellipse(500, 300, 240, 130, -0.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#c9a36a';
    ctx.beginPath();
    ctx.moveTo(POLY[0].x, POLY[0].y);
    for (var p = 1; p < POLY.length; p++) ctx.lineTo(POLY[p].x, POLY[p].y);
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#c9a36a';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = '#1e5a28';
    for (var t = 0; t < 7; t++) {
      var tx = 220 + t * 90, ty = 210 + ((t * 37) % 50);
      ctx.beginPath();
      ctx.moveTo(tx, ty + 50);
      ctx.lineTo(tx - 22, ty + 50);
      ctx.lineTo(tx, ty);
      ctx.lineTo(tx + 22, ty + 50);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#8ec8e8';
    ctx.fillRect(280, 70, 18, 110);
    ctx.beginPath();
    ctx.moveTo(289, 70);
    ctx.lineTo(250, 200);
    ctx.lineTo(328, 200);
    ctx.closePath();
    ctx.fill();
  }

  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (var k = 0; k < 5; k++) {
      var a = -Math.PI / 2 + k * Math.PI * 2 / 5;
      var b = a + Math.PI / 5;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(b) * r * 0.42, y + Math.sin(b) * r * 0.42);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffe56a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,120,0,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Mesmo Heitor da fase (foto + corpo). Pés no pad; estado do player
  // é emprestado só no draw e devolvido na hora.
  function drawHeitor(ctx, x, y) {
    var p = FG.player;
    if (!p || typeof p.draw !== 'function') return;
    var bob = moving ? Math.abs(Math.sin(tAnim * 12)) * 2.2 : Math.sin(tAnim * 2) * 0.6;
    var saved = {
      x: p.x, y: p.y, vx: p.vx, vy: p.vy,
      facing: p.facing, onGround: p.onGround, invuln: p.invuln,
      hang: p.hang, ride: p.ride, paralisado: p.paralisado,
    };
    var atk = p.attackBox && p.attackBox.active;
    p.x = x - p.w / 2;
    p.y = y - p.h - bob;
    p.vx = moving ? facing * 180 : 0;
    p.vy = 0;
    p.facing = facing < 0 ? -1 : 1;
    p.onGround = true;
    p.invuln = 0;
    p.hang = null;
    p.ride = null;
    p.paralisado = 0;
    if (p.attackBox) p.attackBox.active = false;
    p.draw(ctx, { x: 0, y: 0 });
    p.x = saved.x; p.y = saved.y; p.vx = saved.vx; p.vy = saved.vy;
    p.facing = saved.facing; p.onGround = saved.onGround; p.invuln = saved.invuln;
    p.hang = saved.hang; p.ride = saved.ride; p.paralisado = saved.paralisado;
    if (p.attackBox) p.attackBox.active = atk;
  }

  function draw(ctx) {
    ctx.save();
    drawCover(ctx);

    ctx.strokeStyle = 'rgba(255, 220, 120, 0.35)';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(POLY[0].x, POLY[0].y);
    for (var p = 1; p < POLY.length; p++) ctx.lineTo(POLY[p].x, POLY[p].y);
    ctx.stroke();

    var u = unlockedMax();
    for (var k = 0; k < NODES.length; k++) {
      var n = NODES[k];
      var locked = n.i > u;
      var done = n.i < u;
      if (locked) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, 22, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(50, 52, 58, 0.62)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(160, 160, 170, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        var pulse = 0.5 + 0.5 * Math.sin(tAnim * 3 + k);
        ctx.beginPath();
        ctx.arc(n.x, n.y, 18 + pulse * 5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 210, 70, ' + (0.35 + 0.5 * pulse) + ')';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(n.x, n.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 210, 80, 0.28)';
        ctx.fill();
      }
      if (done) star(ctx, n.x, n.y - 28, 7);
    }

    var pos = posAtS(s);
    drawHeitor(ctx, pos.x, pos.y);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 42px "Trebuchet MS", sans-serif';
    var ty = 48 + Math.sin(tAnim * 1.4) * 3;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(20,10,0,0.55)';
    ctx.strokeText('SELVA', VIEW_W / 2, ty);
    ctx.fillStyle = '#ffd870';
    ctx.shadowColor = '#ff8000';
    ctx.shadowBlur = 18;
    ctx.fillText('SELVA', VIEW_W / 2, ty);
    ctx.shadowBlur = 0;

    var near = nodeNear();
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
    if (near) {
      if (near.i > u) {
        ctx.fillStyle = 'rgba(200,200,210,0.85)';
        ctx.fillText(near.nome + ' — ainda trancado', VIEW_W / 2, VIEW_H - 52);
      } else {
        ctx.fillStyle = '#ffe8b0';
        ctx.fillText(near.nome, VIEW_W / 2, VIEW_H - 52);
      }
    }

    var toque = FG.touch && FG.touch.active;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * Math.sin(tAnim * 2.4)) + ')';
    ctx.font = '16px "Trebuchet MS", sans-serif';
    ctx.fillText(
      toque
        ? '◀ ▶ para andar  ·  toque em PULO para entrar'
        : '← → para andar  ·  ESPAÇO entra na fase',
      VIEW_W / 2, VIEW_H - 24
    );

    ctx.restore();
  }

  FG.map = {
    reset: reset,
    update: update,
    draw: draw,
    tryEnter: tryEnter,
    placeOnNode: placeOnNode,
    nodeNear: nodeNear,
  };
})();
