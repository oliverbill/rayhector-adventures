// RayHector Adventures — forest.js
// FG.forest: o cenário compartilhado das três fases da Floresta.
// Mesma geometria, mesma paleta, mesma pintura. As fases só trocam
// inimigos, obstáculos e lumis.
//
// Nada aqui referencia FG.player / FG.engine / FG.audio no load — só
// dentro de funções chamadas em runtime (draw*). Kit é a única
// dependência de load (index.html carrega levelkit.js antes).
window.FG = window.FG || {};

(function () {
  'use strict';

  var kit = FG.levelkit;
  var S = kit.S, makeRand = kit.makeRand, makeCanvas = kit.makeCanvas;
  var visible = kit.visible;

  var VIEW_W = kit.VIEW_W, VIEW_H = kit.VIEW_H;
  var W = 9600, H = 720;
  var CAM_Y_MAX = H - VIEW_H;
  var LAYER_H = 680;
  var ROCK_PAD = 16;
  var ISLE_TIP = 70;

  var playerStart = { x: 220, y: 520 };

  // Casa da largada (porta à direita) e casa da chegada (porta à esquerda).
  var START_HOUSE = { x: 80, y: 564, face: 1 };
  var GOAL_HOUSE = { x: 9080, y: 564, face: -1 };
  var FALL_X = 3280;   // eixo da cachoeira

  // ---------------------------------------------------------------
  // GEOMETRIA — a MESMA para as 3 fases. Ritmo do SPEC:
  //  0–900    casa na árvore + chão de grama; o jogador SAI da porta
  //  900–2800 tutorial de degraus suaves, sem fosso mortal
  //  2800–4200 cachoeira + poça rasa (waters) com pedras
  //  4200–6200 colinas, um vão de pulo duplo (~260px) com leito
  //  6200–8200 copa / ilhas flutuantes sobre chão contínuo
  //  8200–9600 reta plana (casa da chegada nas fases 1–2 / arena Mugly)
  //
  // Pulo simples ~118px, duplo ~236px. Nada de beco sem saída.
  // ---------------------------------------------------------------
  function buildSolids() {
    return [
      // (1) casa + chão até a margem esquerda da poça
      S(0, 620, 3160, 100, 'g'),
      S(70, 564, 180, 18, 'g'),          // alpendre: playerStart y=520, pés em 564
      S(20, 280, 90, 340, 'c'),          // tronco da casa, encosta no chão
      S(40, 460, 100, 16, 'g'),          // prateleira no tronco (~104px do alpendre)

      // (2) tutorial 900–2800
      S(1080, 572, 90, 48, 'r'),
      S(1260, 528, 110, 22, 'g'),
      S(1460, 484, 120, 22, 'g'),
      S(1680, 440, 110, 22, 'g'),
      S(1900, 496, 130, 24, 'g'),
      S(2140, 544, 100, 22, 'r'),
      S(2360, 490, 140, 24, 'g'),
      S(2580, 440, 110, 20, 'g'),

      // (3) cachoeira 2800–4200 — poça rasa, leito oculto, pedras
      S(3160, 688, 300, 52, 'h'),
      S(3200, 642, 55, 16, 'r'),
      S(3290, 636, 70, 16, 'r'),
      S(3380, 642, 50, 16, 'r'),
      S(3060, 558, 80, 18, 'r'),
      S(3500, 558, 90, 18, 'r'),
      S(3660, 508, 130, 22, 'g'),
      S(3880, 458, 120, 22, 'g'),
      S(4080, 530, 110, 22, 'r'),

      // (4) colinas 4200–6200 + vão de pulo duplo
      S(3460, 620, 1940, 100, 'g'),      // 3460–5400
      S(4300, 560, 140, 24, 'g'),
      S(4520, 500, 55, 24, 'g'),         // degrau até o penhasco (não entra na pedra)
      S(4580, 360, 90, 260, 'c'),        // penhasco escalável (encosta no chão)
      S(4760, 360, 160, 22, 'g'),        // topo do penhasco
      S(5000, 500, 180, 24, 'g'),
      S(5400, 700, 260, 40, 'g'),        // leito do vão (sobe-se de volta)

      // (5+6) copa + reta final: chão contínuo 5660–9600
      S(5660, 620, 3940, 100, 'g'),
      S(6380, 520, 150, 36, 'i'),
      S(6660, 440, 140, 36, 'i'),
      S(6940, 360, 130, 36, 'i'),
      S(7220, 430, 140, 36, 'i'),
      S(7500, 500, 150, 36, 'i'),
      S(7780, 540, 120, 20, 'g'),
      S(8040, 480, 100, 20, 'g'),
    ];
  }

  function makeSolids() { return buildSolids(); }

  function makeCheckpoints() {
    return [
      { x: 2500, y: 620 },
      { x: 5000, y: 620 },
      { x: 7500, y: 620 },
    ];
  }

  function makeHazards() { return []; }

  // Poça da cachoeira: rasa, nadável, não mata. Superfície ~650, leito 688.
  var waters = [{ x: 3160, y: 650, w: 300, h: 55 }];

  var checkpoints = makeCheckpoints();

  // ---------------------------------------------------------------
  // DECORAÇÃO determinística por sólido
  // ---------------------------------------------------------------
  var paintSolids = buildSolids();
  var decor = [];
  (function () {
    var r = makeRand(20261213);
    for (var i = 0; i < paintSolids.length; i++) {
      var s = paintSolids[i];
      var d = { tufts: [], spots: [], flowers: [], bushes: [], spr: null, ox: 0, oy: 0 };
      if (s.k === 'g' || s.k === 'i') {
        var nt = Math.max(3, Math.floor(s.w / 50));
        for (var j = 0; j < nt; j++) {
          d.tufts.push({ dx: r() * s.w, len: 7 + r() * 10, lean: r() * 2 - 1 });
        }
        var nf = Math.max(0, Math.floor(s.w / 140));
        for (var f = 0; f < nf; f++) {
          d.flowers.push({
            dx: 10 + r() * Math.max(1, s.w - 20),
            c: r() < 0.35 ? '#e8c04a' : (r() < 0.5 ? '#e070b0' : '#f2f0e4'),
          });
        }
        if (s.h > 30) {
          var ns = 1 + Math.floor(s.w / 130);
          for (var j2 = 0; j2 < ns; j2++) {
            d.spots.push({
              dx: 12 + r() * (s.w - 24),
              dy: 22 + r() * Math.max(1, s.h - 32),
              rad: 4 + r() * 7,
            });
          }
        }
      } else if (s.k === 'r') {
        d.spots.push({ dx: s.w * 0.3, dy: s.h * 0.4, rad: 3 });
        d.spots.push({ dx: s.w * 0.65, dy: s.h * 0.55, rad: 2.4 });
      }
      decor.push(d);
    }
  })();

  // Arbustos roxos (só desenho) — perto da cachoeira, como na referência.
  var bushes = [];
  (function () {
    var r = makeRand(77);
    var spots = [
      { x: 2920, y: 620, s: 1.15, purple: true },
      { x: 3020, y: 620, s: 0.85, purple: true },
      { x: 3580, y: 620, s: 1.05, purple: true },
      { x: 3720, y: 620, s: 0.7, purple: false },
      { x: 1480, y: 620, s: 0.8, purple: true },
      { x: 6100, y: 620, s: 0.9, purple: true },
      { x: 8800, y: 620, s: 0.75, purple: false },
    ];
    for (var i = 0; i < spots.length; i++) bushes.push(spots[i]);
    for (var k = 0; k < 10; k++) {
      bushes.push({
        x: 400 + r() * 8800,
        y: 620,
        s: 0.55 + r() * 0.45,
        purple: r() < 0.35,
      });
    }
  })();

  // ---------------------------------------------------------------
  // OFFSCREENS
  // ---------------------------------------------------------------
  var built = false;
  var skySpr, sunSpr, raysL, farL, midL, mistL, nearL, frontL, vig;
  var houseSpr, coliSpr;

  function buildAll() {
    if (built) return;
    built = true;

    skySpr = makeCanvas(VIEW_W, VIEW_H);
    (function (g) {
      // pôr-do-sol: ouro à direita, teal de selva à esquerda / baixo
      var gr = g.createLinearGradient(0, 0, VIEW_W, VIEW_H);
      gr.addColorStop(0, '#1a6a78');
      gr.addColorStop(0.35, '#3a8a7a');
      gr.addColorStop(0.62, '#e8b45a');
      gr.addColorStop(0.82, '#f0c070');
      gr.addColorStop(1, '#f6d898');
      g.fillStyle = gr;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      var vg = g.createLinearGradient(0, 0, 0, VIEW_H);
      vg.addColorStop(0, 'rgba(80,140,190,0.28)');
      vg.addColorStop(0.45, 'rgba(255,180,80,0.08)');
      vg.addColorStop(1, 'rgba(40,90,70,0.22)');
      g.fillStyle = vg;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
    })(skySpr.getContext('2d'));

    sunSpr = makeCanvas(260, 260);
    (function (g) {
      var gr = g.createRadialGradient(130, 130, 6, 130, 130, 128);
      gr.addColorStop(0, 'rgba(255,250,220,1)');
      gr.addColorStop(0.16, 'rgba(255,210,70,0.95)');
      gr.addColorStop(0.4, 'rgba(255,150,40,0.35)');
      gr.addColorStop(1, 'rgba(255,120,30,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 260, 260);
    })(sunSpr.getContext('2d'));

    raysL = makeCanvas(1200, LAYER_H);
    (function (g) {
      var r = makeRand(31);
      for (var i = 0; i < 4; i++) {
        var bx = 80 + i * 280 + r() * 80, bw = 40 + r() * 50, lean = 140 + r() * 80;
        var gr = g.createLinearGradient(0, 0, 0, LAYER_H);
        gr.addColorStop(0, 'rgba(255,210,90,0.16)');
        gr.addColorStop(0.7, 'rgba(255,180,60,0.04)');
        gr.addColorStop(1, 'rgba(255,180,60,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(bx, 0);
        g.lineTo(bx + bw, 0);
        g.lineTo(bx + bw - lean, LAYER_H);
        g.lineTo(bx - lean, LAYER_H);
        g.closePath();
        g.fill();
      }
    })(raysL.getContext('2d'));

    farL = makeCanvas(2400, LAYER_H); paintFar(farL.getContext('2d'));
    midL = makeCanvas(2400, LAYER_H); paintMid(midL.getContext('2d'));
    mistL = makeCanvas(1600, LAYER_H); paintMist(mistL.getContext('2d'));
    nearL = makeCanvas(2400, LAYER_H); paintNear(nearL.getContext('2d'));
    frontL = makeCanvas(1800, LAYER_H); paintFrontLayer(frontL.getContext('2d'));

    vig = makeCanvas(VIEW_W, VIEW_H);
    (function (g) {
      var gr = g.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 200, VIEW_W / 2, VIEW_H / 2, 640);
      gr.addColorStop(0, 'rgba(20,10,0,0)');
      gr.addColorStop(1, 'rgba(20,8,0,0.42)');
      g.fillStyle = gr;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
    })(vig.getContext('2d'));

    houseSpr = makeCanvas(280, 420);
    paintHouseSprite(houseSpr.getContext('2d'));

    coliSpr = makeCanvas(360, 280);
    paintColiseumSprite(coliSpr.getContext('2d'));

    for (var i = 0; i < paintSolids.length; i++) {
      var s = paintSolids[i], c;
      if (s.k === 'c') {
        c = makeCanvas(s.w + ROCK_PAD * 2, s.h + ROCK_PAD * 2);
        paintCliff(c.getContext('2d'), s.w, s.h, 9001 + i * 137);
        decor[i].spr = c; decor[i].ox = -ROCK_PAD; decor[i].oy = -ROCK_PAD;
      } else if (s.k === 'i') {
        c = makeCanvas(s.w + ROCK_PAD * 2, s.h + ROCK_PAD + ISLE_TIP);
        paintIsland(c.getContext('2d'), s.w, s.h, 4201 + i * 211);
        decor[i].spr = c; decor[i].ox = -ROCK_PAD; decor[i].oy = -ROCK_PAD;
      }
    }
  }

  function paintCliff(g, w, h, seed) {
    var r = makeRand(seed);
    var P = ROCK_PAD;
    g.save();
    g.beginPath(); g.rect(P, P, w, h); g.clip();
    var gr = g.createLinearGradient(0, P, 0, P + h);
    gr.addColorStop(0, '#6a5a48');
    gr.addColorStop(0.45, '#4a3e32');
    gr.addColorStop(1, '#2a221a');
    g.fillStyle = gr;
    g.fillRect(P, P, w, h);

    var band = 36 + r() * 10, row = 0;
    for (var y = P + h; y > P - band; y -= band, row++) {
      var off = (row % 2) * band * 0.5;
      var tone = 0.10 + 0.08 * ((row % 3) / 2);
      for (var x = P - band + off; x < P + w + band; x += band * 0.9) {
        var rr = band * (0.48 + r() * 0.18);
        var px = x + rr, py = y - rr * 0.7;
        g.fillStyle = 'rgba(150,130,100,' + tone.toFixed(3) + ')';
        g.beginPath(); g.ellipse(px, py, rr, rr * 0.7, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,220,150,0.14)';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(px, py, rr - 1, rr * 0.7 - 1, 0, Math.PI * 1.05, Math.PI * 1.78);
        g.stroke();
      }
    }

    g.strokeStyle = 'rgba(40,90,40,0.7)';
    g.lineWidth = 2.2;
    var hx = P + w * 0.35;
    g.beginPath(); g.moveTo(hx, P + h);
    for (var hy = P + h; hy > P; hy -= 28) {
      hx += (r() * 2 - 1) * 12;
      hx = Math.max(P + 4, Math.min(P + w - 4, hx));
      g.quadraticCurveTo(hx + 6, hy - 14, hx, hy - 28);
    }
    g.stroke();
    g.fillStyle = 'rgba(70,150,60,0.8)';
    for (var li = 0; li < Math.floor(h / 36); li++) {
      g.beginPath();
      g.ellipse(P + 6 + r() * Math.max(1, w - 12), P + r() * h, 5, 3, r() * 3, 0, Math.PI * 2);
      g.fill();
    }

    var sg = g.createLinearGradient(P, 0, P + w, 0);
    sg.addColorStop(0, 'rgba(255,230,160,0.12)');
    sg.addColorStop(0.5, 'rgba(0,0,0,0)');
    sg.addColorStop(1, 'rgba(10,6,2,0.45)');
    g.fillStyle = sg;
    g.fillRect(P, P, w, h);
    g.restore();

    g.fillStyle = '#3a6a28';
    g.fillRect(P - 3, P - 2, w + 6, 13);
    g.fillStyle = '#6aaa40';
    g.fillRect(P - 3, P - 2, w + 6, 7);
    g.fillStyle = 'rgba(200,255,140,0.4)';
    g.fillRect(P - 3, P - 3, w + 6, 3);
    g.strokeStyle = '#7aba48';
    g.lineWidth = 2;
    g.lineCap = 'round';
    var nt = Math.max(3, Math.floor(w / 44));
    for (var ti = 0; ti < nt; ti++) {
      var bx = P + r() * w, len = 7 + r() * 10, lean = r() * 2 - 1;
      g.beginPath();
      g.moveTo(bx, P);
      g.quadraticCurveTo(bx + lean * 4, P - len * 0.7, bx + lean * 8, P - len);
      g.stroke();
    }
  }

  function paintIsland(g, w, h, seed) {
    var r = makeRand(seed);
    var P = ROCK_PAD;
    var tip = ISLE_TIP * (0.62 + r() * 0.34);
    var cx = P + w / 2;
    g.save();
    g.beginPath();
    g.moveTo(P, P);
    g.lineTo(P + w, P);
    g.lineTo(P + w - 5, P + h * 0.55);
    g.quadraticCurveTo(P + w * 0.8, P + h + tip * 0.32, cx + 7, P + h + tip);
    g.lineTo(cx - 7, P + h + tip);
    g.quadraticCurveTo(P + w * 0.2, P + h + tip * 0.32, P + 5, P + h * 0.55);
    g.closePath();
    g.save();
    g.clip();
    var gr = g.createLinearGradient(0, P, 0, P + h + tip);
    gr.addColorStop(0, '#6a5844');
    gr.addColorStop(0.45, '#3e3226');
    gr.addColorStop(1, '#1a140e');
    g.fillStyle = gr;
    g.fillRect(0, 0, P * 2 + w, P + h + tip + 8);
    for (var y = P + 16; y < P + h + tip; y += 20 + r() * 12) {
      g.strokeStyle = 'rgba(20,12,6,0.3)';
      g.lineWidth = 2 + r() * 2;
      g.beginPath();
      g.moveTo(P - 4, y);
      g.quadraticCurveTo(cx, y + (r() * 2 - 1) * 6, P + w + 4, y);
      g.stroke();
    }
    g.restore();
    g.restore();
    g.fillStyle = '#3a6a28';
    g.fillRect(P - 4, P - 2, w + 8, 15);
    g.fillStyle = '#6aaa40';
    g.fillRect(P - 4, P - 2, w + 8, 8);
    g.fillStyle = 'rgba(200,255,140,0.4)';
    g.fillRect(P - 4, P - 3, w + 8, 3);
    g.strokeStyle = 'rgba(60,90,40,0.7)';
    g.lineWidth = 1.8;
    for (var v = 0; v < 4; v++) {
      var vx = P + 8 + r() * Math.max(1, w - 16), vl = 16 + r() * 30;
      g.beginPath();
      g.moveTo(vx, P + 12);
      g.quadraticCurveTo(vx + (r() * 2 - 1) * 8, P + 12 + vl * 0.6, vx + (r() * 2 - 1) * 10, P + 12 + vl);
      g.stroke();
    }
  }

  function paintFar(g) {
    var r = makeRand(101);
    var base = LAYER_H;
    g.fillStyle = 'rgba(28,70,72,0.85)';
    g.fillRect(0, base - 280, 2400, 280);
    for (var i = 0; i < 22; i++) {
      var tx = r() * 2400, tw = 14 + r() * 22, th = 160 + r() * 140;
      g.fillStyle = 'rgba(24,55,58,' + (0.45 + r() * 0.35).toFixed(2) + ')';
      g.fillRect(tx, base - th, tw, th);
      g.fillStyle = 'rgba(30,80,70,0.55)';
      g.beginPath();
      g.ellipse(tx + tw / 2, base - th - 8, 46 + r() * 50, 32 + r() * 26, 0, 0, Math.PI * 2);
      g.fill();
    }
    // casa distante à direita (a silhueta do desenho)
    (function () {
      var hx = 1980, hy = base - 210;
      g.fillStyle = 'rgba(40,55,50,0.7)';
      g.fillRect(hx, hy, 28, 90);
      g.fillStyle = 'rgba(50,70,55,0.65)';
      g.fillRect(hx - 18, hy + 18, 64, 36);
      g.fillStyle = 'rgba(255,210,90,0.35)';
      g.beginPath(); g.arc(hx + 8, hy + 34, 5, 0, Math.PI * 2); g.fill();
    })();
  }

  function paintMid(g) {
    var r = makeRand(202);
    var base = LAYER_H;
    g.fillStyle = 'rgba(22,70,40,0.9)';
    g.fillRect(0, base - 70, 2400, 70);
    for (var s = 0; s < 7; s++) {
      var cx = 80 + s * 340 + r() * 80;
      var tw = 36 + r() * 22, th = 280 + r() * 140;
      var tg = g.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
      tg.addColorStop(0, '#6a4a2c');
      tg.addColorStop(0.5, '#4a321c');
      tg.addColorStop(1, '#2a1c10');
      g.fillStyle = tg;
      g.fillRect(cx - tw / 2, base - th, tw, th);
      g.fillStyle = 'rgba(46,110,48,0.95)';
      for (var cb = 0; cb < 4; cb++) {
        g.beginPath();
        g.ellipse(cx + (r() * 2 - 1) * 50, base - th - 6 - r() * 40,
                  52 + r() * 48, 36 + r() * 26, 0, 0, Math.PI * 2);
        g.fill();
      }
      if (r() < 0.45) {
        var hy = base - th + 50 + r() * 40, hw = tw + 50, hh = 44;
        g.fillStyle = '#7a5530';
        g.fillRect(cx - hw / 2, hy, hw, hh);
        g.fillStyle = '#4a3420';
        g.beginPath();
        g.moveTo(cx - hw / 2 - 8, hy);
        g.lineTo(cx, hy - 18);
        g.lineTo(cx + hw / 2 + 8, hy);
        g.closePath();
        g.fill();
        g.fillStyle = '#ffd870';
        g.beginPath(); g.arc(cx - 10, hy + hh * 0.5, 5, 0, Math.PI * 2); g.fill();
      }
    }
  }

  function paintMist(g) {
    var r = makeRand(303);
    var base = LAYER_H;
    var bands = [base - 240, base - 90];
    for (var i = 0; i < bands.length; i++) {
      var by = bands[i], bh = 90 + i * 36;
      var gr = g.createLinearGradient(0, by - bh * 0.5, 0, by + bh * 0.5);
      gr.addColorStop(0, 'rgba(220,240,200,0)');
      gr.addColorStop(0.5, 'rgba(220,240,200,' + (0.07 + i * 0.05).toFixed(2) + ')');
      gr.addColorStop(1, 'rgba(220,240,200,0)');
      g.fillStyle = gr;
      g.fillRect(0, by - bh * 0.5, 1600, bh);
      g.fillStyle = 'rgba(255,240,200,0.05)';
      for (var k = 0; k < 8; k++) {
        g.beginPath();
        g.ellipse(r() * 1600, by + (r() * 2 - 1) * 16, 80 + r() * 150, 14 + r() * 24, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function paintNear(g) {
    var r = makeRand(404);
    var base = LAYER_H;
    for (var i = 0; i < 14; i++) {
      var x = r() * 2400, h = 40 + r() * 70, w = 50 + r() * 80;
      g.fillStyle = r() < 0.3 ? 'rgba(110,60,160,0.55)' : 'rgba(30,90,40,0.7)';
      g.beginPath();
      g.ellipse(x, base - 8, w, h, 0, Math.PI, 0);
      g.fill();
    }
    g.fillStyle = 'rgba(40,110,45,0.85)';
    g.fillRect(0, base - 28, 2400, 28);
  }

  function paintFrontLayer(g) {
    var r = makeRand(505);
    var base = LAYER_H;
    for (var i = 0; i < 10; i++) {
      var x = r() * 1800;
      g.fillStyle = 'rgba(18,70,28,0.72)';
      g.beginPath();
      g.moveTo(x, base);
      g.quadraticCurveTo(x + 30, base - 80 - r() * 60, x + 70 + r() * 40, base);
      g.fill();
      g.strokeStyle = 'rgba(40,120,50,0.8)';
      g.lineWidth = 2;
      for (var k = 0; k < 5; k++) {
        var fx = x + r() * 80;
        g.beginPath();
        g.moveTo(fx, base);
        g.quadraticCurveTo(fx + (r() * 2 - 1) * 18, base - 30, fx + (r() * 2 - 1) * 10, base - 50 - r() * 30);
        g.stroke();
      }
    }
  }

  // Sprite da casa na árvore: tronco + cabana + porta redonda + janela amarela.
  // Origem do blit: o alpendre fica perto da base; face vira com scale.
  function paintHouseSprite(g) {
    var cx = 140, base = 400;
    // copa
    g.fillStyle = '#2e7a32';
    g.beginPath(); g.ellipse(cx, 70, 118, 64, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3e9a3c';
    g.beginPath(); g.ellipse(cx - 50, 90, 70, 48, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 48, 88, 74, 50, 0.25, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#246828';
    g.beginPath(); g.ellipse(cx + 10, 48, 80, 44, 0.1, 0, Math.PI * 2); g.fill();

    // tronco
    var tg = g.createLinearGradient(cx - 48, 0, cx + 48, 0);
    tg.addColorStop(0, '#6a4020');
    tg.addColorStop(0.45, '#8a5a30');
    tg.addColorStop(1, '#3a2410');
    g.fillStyle = tg;
    g.beginPath();
    g.moveTo(cx - 50, base);
    g.quadraticCurveTo(cx - 58, 220, cx - 42, 110);
    g.lineTo(cx + 42, 110);
    g.quadraticCurveTo(cx + 58, 220, cx + 50, base);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(40,20,8,0.35)';
    g.lineWidth = 3;
    for (var i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(cx - 30 + i * 12, 130);
      g.quadraticCurveTo(cx - 20 + i * 10, 250, cx - 28 + i * 14, base - 10);
      g.stroke();
    }

    // cabana
    g.fillStyle = '#7a4e28';
    g.beginPath();
    g.moveTo(cx - 70, 210);
    g.lineTo(cx - 62, 128);
    g.quadraticCurveTo(cx, 108, cx + 62, 128);
    g.lineTo(cx + 70, 210);
    g.closePath();
    g.fill();
    g.fillStyle = '#5a3818';
    g.fillRect(cx - 72, 128, 144, 10);
    // tábuas
    g.strokeStyle = 'rgba(40,22,8,0.35)';
    g.lineWidth = 2;
    for (var b = 0; b < 5; b++) {
      g.beginPath();
      g.moveTo(cx - 66, 150 + b * 14);
      g.lineTo(cx + 66, 150 + b * 14);
      g.stroke();
    }
    // porta redonda (olha para +x no sprite; o blit vira)
    g.fillStyle = '#5a3010';
    g.beginPath(); g.arc(cx + 18, 188, 22, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c4a060';
    g.lineWidth = 3;
    g.beginPath(); g.arc(cx + 18, 188, 22, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#e8c070';
    g.beginPath(); g.arc(cx + 28, 188, 3, 0, Math.PI * 2); g.fill();
    // janela amarela
    g.save();
    g.shadowColor = '#ffd870';
    g.shadowBlur = 12;
    g.fillStyle = '#ffe07a';
    g.beginPath(); g.arc(cx - 28, 168, 10, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = '#5a3818';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx - 28, 158); g.lineTo(cx - 28, 178);
    g.moveTo(cx - 38, 168); g.lineTo(cx - 18, 168);
    g.stroke();

    // alpendre
    g.fillStyle = '#6a4a28';
    g.fillRect(cx - 20, 210, 90, 12);
    g.fillStyle = '#8a6a38';
    g.fillRect(cx - 20, 210, 90, 4);
    g.fillStyle = '#4a3018';
    g.fillRect(cx + 62, 222, 8, 40);
    g.fillRect(cx - 16, 222, 8, 28);
  }

  function paintColiseumSprite(g) {
    var cx = 180, base = 260;
    g.fillStyle = '#6a6258';
    g.beginPath();
    g.ellipse(cx, base - 20, 150, 48, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4a463e';
    g.fillRect(cx - 130, base - 150, 260, 130);
    g.fillStyle = '#5a5448';
    for (var i = 0; i < 7; i++) {
      var px = cx - 110 + i * 36;
      g.fillRect(px, base - 155, 18, 135);
      g.fillStyle = '#3a362e';
      g.fillRect(px + 4, base - 130, 10, 70);
      g.fillStyle = '#5a5448';
    }
    g.fillStyle = '#7a7468';
    g.beginPath();
    g.moveTo(cx - 140, base - 150);
    g.lineTo(cx, base - 200);
    g.lineTo(cx + 140, base - 150);
    g.closePath();
    g.fill();
    // olho vermelho
    g.save();
    g.shadowColor = '#ff3030';
    g.shadowBlur = 18;
    g.fillStyle = '#ff2a2a';
    g.beginPath(); g.ellipse(cx, base - 110, 22, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1a0000';
    g.beginPath(); g.arc(cx, base - 110, 6, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  function drawLayer(ctx, layer, f, cam) {
    var lw = layer.width;
    var y = VIEW_H - layer.height + (CAM_Y_MAX - cam.y) * f;
    var off = -((cam.x * f) % lw);
    if (off > 0) off -= lw;
    ctx.drawImage(layer, off, y);
    if (off + lw < VIEW_W) ctx.drawImage(layer, off + lw, y);
  }

  // ---------------------------------------------------------------
  // CASA NA ÁRVORE reutilizável (alpendre em x,y; face +1 porta à direita)
  // ---------------------------------------------------------------
  function drawTreehouse(ctx, x, y, face) {
    buildAll();
    var f = face == null ? 1 : face;
    ctx.save();
    ctx.translate(x + 40, y + 12);
    ctx.scale(f, 1);
    ctx.drawImage(houseSpr, -140, -400);
    ctx.restore();
  }

  function drawColiseum(ctx, x, y) {
    buildAll();
    ctx.drawImage(coliSpr, x - 180, y - 260);
  }

  function drawWaterfall(ctx, cam, t) {
    buildAll();
    var x = FALL_X, top = 40, bot = 650, w = 110;
    if (!visible(cam, x - 80, top, w + 160, bot - top + 80)) return;

    // rocha atrás da queda
    ctx.fillStyle = '#4a6a58';
    ctx.beginPath();
    ctx.moveTo(x - 90, top + 20);
    ctx.lineTo(x + 90, top + 10);
    ctx.lineTo(x + 70, bot - 20);
    ctx.lineTo(x - 80, bot);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a5848';
    ctx.fillRect(x - 100, top, 40, 200);
    ctx.fillRect(x + 70, top, 36, 180);

    var g = ctx.createLinearGradient(x, top, x, bot);
    g.addColorStop(0, 'rgba(180,230,255,0.85)');
    g.addColorStop(0.5, 'rgba(80,180,230,0.7)');
    g.addColorStop(1, 'rgba(40,140,200,0.35)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top);
    ctx.lineTo(x + w / 2, top);
    ctx.lineTo(x + w / 2 - 8, bot);
    ctx.lineTo(x - w / 2 + 8, bot);
    ctx.closePath();
    ctx.clip();
    ctx.fillRect(x - w / 2, top, w, bot - top);
    ctx.strokeStyle = 'rgba(230,250,255,0.55)';
    ctx.lineWidth = 3;
    for (var i = 0; i < 6; i++) {
      var lx = x - w / 2 + 12 + i * 16;
      var off = ((t * (90 + i * 25) + i * 40) % (bot - top));
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 4 + i);
      ctx.beginPath();
      ctx.moveTo(lx, top + off - 80);
      ctx.lineTo(lx + (i % 2 ? 4 : -3), top + off);
      ctx.stroke();
    }
    ctx.restore();

    // névoa na base
    ctx.save();
    ctx.globalAlpha = 0.45 + 0.15 * Math.sin(t * 3);
    var mg = ctx.createRadialGradient(x, bot, 10, x, bot, 90);
    mg.addColorStop(0, 'rgba(220,245,255,0.7)');
    mg.addColorStop(1, 'rgba(220,245,255,0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.ellipse(x, bot, 90, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawPool(ctx, wt, t) {
    var g = ctx.createLinearGradient(0, wt.y, 0, wt.y + wt.h + 20);
    g.addColorStop(0, 'rgba(90,190,230,0.85)');
    g.addColorStop(0.55, 'rgba(40,130,190,0.9)');
    g.addColorStop(1, 'rgba(20,70,130,0.95)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(wt.x + wt.w / 2, wt.y + 8, wt.w / 2 + 8, wt.h * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(235,250,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var sx = wt.x; sx <= wt.x + wt.w; sx += 14) {
      var sy = wt.y + Math.sin(t * 2.2 + sx * 0.05) * 2;
      if (sx === wt.x) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    // anel de pedras
    var n = 14;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      var rx = wt.x + wt.w / 2 + Math.cos(a) * (wt.w / 2 + 6);
      var ry = wt.y + 10 + Math.sin(a) * (wt.h * 0.55);
      ctx.fillStyle = i % 2 ? '#8a8678' : '#6a6658';
      ctx.beginPath(); ctx.ellipse(rx, ry, 12, 8, a, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBush(ctx, b) {
    var x = b.x, y = b.y, s = b.s;
    ctx.fillStyle = b.purple ? '#7a3aa8' : '#2e7a32';
    ctx.beginPath(); ctx.ellipse(x, y - 18 * s, 32 * s, 22 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.purple ? '#9a58d0' : '#4aaa40';
    ctx.beginPath(); ctx.ellipse(x - 16 * s, y - 10 * s, 22 * s, 16 * s, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 18 * s, y - 12 * s, 24 * s, 16 * s, 0.3, 0, Math.PI * 2); ctx.fill();
    if (b.purple) {
      ctx.fillStyle = 'rgba(180,80,255,0.7)';
      ctx.beginPath(); ctx.arc(x, y - 16 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawTerrain(ctx, s, d) {
    var g = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
    g.addColorStop(0, '#6a4a28');
    g.addColorStop(0.5, '#4a321c');
    g.addColorStop(1, '#2a1c10');
    ctx.fillStyle = g;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = 'rgba(12,8,4,0.4)';
    for (var i = 0; i < d.spots.length; i++) {
      var sp = d.spots[i];
      ctx.beginPath();
      ctx.ellipse(s.x + sp.dx, s.y + sp.dy, sp.rad * 1.5, sp.rad, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3a7a28';
    ctx.fillRect(s.x - 3, s.y - 3, s.w + 6, 12);
    ctx.fillStyle = '#6aba44';
    ctx.fillRect(s.x - 3, s.y - 3, s.w + 6, 6);
    ctx.fillStyle = 'rgba(200,255,140,0.35)';
    ctx.fillRect(s.x - 3, s.y - 3, s.w + 6, 2);
    ctx.strokeStyle = '#7aca50';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (var j = 0; j < d.tufts.length; j++) {
      var tf = d.tufts[j];
      var bx = s.x + tf.dx, by = s.y - 1;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + tf.lean * 4, by - tf.len * 0.7, bx + tf.lean * 8, by - tf.len);
      ctx.stroke();
    }
    for (var f = 0; f < d.flowers.length; f++) {
      var fl = d.flowers[f];
      ctx.fillStyle = fl.c;
      ctx.beginPath(); ctx.arc(s.x + fl.dx, s.y - 7, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawRock(ctx, s, d) {
    ctx.fillStyle = '#7a7668';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + s.h);
    ctx.lineTo(s.x + 4, s.y + 5);
    ctx.quadraticCurveTo(s.x + s.w / 2, s.y - 6, s.x + s.w - 4, s.y + 5);
    ctx.lineTo(s.x + s.w, s.y + s.h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(180,200,140,0.2)';
    ctx.fillRect(s.x + 4, s.y + 2, s.w - 8, 4);
    ctx.fillStyle = 'rgba(20,16,10,0.4)';
    for (var i = 0; i < d.spots.length; i++) {
      var sp = d.spots[i];
      ctx.beginPath(); ctx.arc(s.x + sp.dx, s.y + sp.dy, sp.rad, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawCheckpoint(ctx, cp, lit, t) {
    var x = cp.x, y = cp.y;
    ctx.fillStyle = '#3a2a14';
    ctx.fillRect(x - 4, y - 36, 8, 36);
    ctx.fillStyle = lit ? '#4aaa38' : '#2a5a22';
    ctx.beginPath();
    ctx.ellipse(x, y - 48, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lit ? '#8ae050' : '#3a7a30';
    ctx.beginPath(); ctx.ellipse(x - 8, y - 44, 10, 12, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 8, y - 46, 10, 12, 0.4, 0, Math.PI * 2); ctx.fill();
    if (lit) {
      var fl = 0.75 + 0.25 * Math.sin(t * 6);
      ctx.save();
      ctx.globalAlpha = 0.55 * fl;
      ctx.fillStyle = '#ffe07a';
      ctx.beginPath(); ctx.arc(x, y - 50, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawBack(ctx, cam, t) {
    buildAll();
    if (t == null && FG.engine) t = FG.engine.time;
    t = t || 0;

    ctx.drawImage(skySpr, 0, 0);

    // sol no horizonte DIREITO
    var sx = 820 - cam.x * 0.03, sy = 168 - cam.y * 0.05;
    ctx.drawImage(sunSpr, sx - 130, sy - 130);

    drawLayer(ctx, farL, 0.18, cam);

    ctx.save();
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 0.5);
    drawLayer(ctx, raysL, 0.28, cam);
    ctx.restore();

    drawLayer(ctx, midL, 0.42, cam);

    // vaga-lumes / pólen — posições determinísticas, só o que está na vista
    ctx.save();
    for (var i = 0; i < 28; i++) {
      var fx = (((i * 397 + Math.sin(t * 0.4 + i) * 36) - cam.x * 0.5) % 1040 + 1040) % 1040 - 40;
      var fy = 80 + (i * 211) % 300 + Math.sin(t * 1.1 + i * 1.6) * 18 - cam.y * 0.4;
      var a = 0.25 + 0.35 * Math.sin(t * 3 + i * 2.1);
      if (a <= 0.08) continue;
      var purple = (i % 5 === 0);
      ctx.globalAlpha = a * 0.45;
      ctx.fillStyle = purple ? '#c070ff' : '#ffe07a';
      ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a;
      ctx.fillStyle = purple ? '#f0d0ff' : '#fff6c8';
      ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.7 + 0.12 * Math.sin(t * 0.35);
    drawLayer(ctx, mistL, 0.58, cam);
    ctx.restore();

    drawLayer(ctx, nearL, 0.72, cam);

    // marco do fim: coliseu do Mugly (parallax leve) ou nada — a casa
    // da chegada é mundo, desenhada em drawSolids.
    if (FG.level && FG.level.bossId === 'mugly') {
      ctx.save();
      ctx.translate(-cam.x * 0.88, -cam.y * 0.35);
      if (visible(cam, 8800, 300, 500, 400)) drawColiseum(ctx, 9100, 560);
      ctx.restore();
    }
  }

  function drawSolids(ctx, cam) {
    buildAll();
    var t = (FG.engine && FG.engine.time) || 0;
    var x0 = cam.x - 220, x1 = cam.x + VIEW_W + 220;

    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    drawWaterfall(ctx, cam, t);

    for (var wi = 0; wi < waters.length; wi++) {
      var wt = waters[wi];
      if (wt.x > x1 || wt.x + wt.w < x0) continue;
      drawPool(ctx, wt, t);
    }

    for (var i = 0; i < paintSolids.length; i++) {
      var s = paintSolids[i];
      if (s.k === 'h' || s.x > x1 || s.x + s.w < x0) continue;
      var d = decor[i];
      if (s.k === 'c') ctx.drawImage(d.spr, s.x + d.ox, s.y + d.oy);
      else if (s.k === 'i') ctx.drawImage(d.spr, s.x + d.ox, s.y + d.oy);
      else if (s.k === 'r') drawRock(ctx, s, d);
      else drawTerrain(ctx, s, d);
    }

    for (var b = 0; b < bushes.length; b++) {
      var bu = bushes[b];
      if (bu.x > x1 + 40 || bu.x < x0 - 40) continue;
      drawBush(ctx, bu);
    }

    // casas no mundo: largada sempre; chegada só se NÃO for a arena do Mugly
    if (visible(cam, START_HOUSE.x - 80, 200, 280, 420)) {
      drawTreehouse(ctx, START_HOUSE.x, START_HOUSE.y, START_HOUSE.face);
    }
    if (!(FG.level && FG.level.bossId === 'mugly')) {
      if (visible(cam, GOAL_HOUSE.x - 80, 200, 280, 420)) {
        drawTreehouse(ctx, GOAL_HOUSE.x, GOAL_HOUSE.y, GOAL_HOUSE.face);
      }
    }

    for (var c = 0; c < checkpoints.length; c++) {
      var cp = checkpoints[c];
      if (cp.x > x1 || cp.x < x0) continue;
      var lit = FG.engine && FG.engine.checkpoint && FG.engine.checkpoint.x === cp.x;
      drawCheckpoint(ctx, cp, lit, t);
    }

    ctx.restore();
  }

  function drawFront(ctx, cam) {
    buildAll();
    drawLayer(ctx, frontL, 1.12, cam);
    ctx.drawImage(vig, 0, 0);
  }

  FG.forest = {
    W: W,
    H: H,
    playerStart: playerStart,
    waters: waters,
    makeSolids: makeSolids,
    makeCheckpoints: makeCheckpoints,
    makeHazards: makeHazards,
    drawBack: drawBack,
    drawSolids: drawSolids,
    drawFront: drawFront,
    drawTreehouse: drawTreehouse,
    drawWaterfall: drawWaterfall,
  };
})();
