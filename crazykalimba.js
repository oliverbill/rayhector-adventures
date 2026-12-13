// RayHector Adventures — crazykalimba.js
// FG.kalimba: a Crazy Kalimba, corpo partido azul/vermelho com palhetas
// de madeira na cabeça. Ajudante exclusivo da luta contra o Mugly.
// Contrato idêntico ao Baba Chops: entra voando, dá um soco (takeHit) e
// sai. Recarga de 30s. Sem referência a outros módulos FG no load.
window.FG = window.FG || {};

(function () {
  'use strict';

  var spr = null;
  var sprOk = false;
  if (typeof Image !== 'undefined') {
    try {
      spr = new Image();
      spr.onload = function () { sprOk = !!(spr.naturalWidth || spr.width); };
      spr.onerror = function () { sprOk = false; };
      spr.src = 'assets/kalimba.png';
    } catch (e) {
      spr = null;
      sprOk = false;
    }
  }

  var pows = [];
  for (var ni = 0; ni < 4; ni++) pows.push({ x: 0, y: 0, life: 0, max: 1 });
  pows.i = 0;

  var notas = [];
  for (var ei = 0; ei < 14; ei++) {
    notas.push({ x: 0, y: 0, life: 0, max: 1, size: 0, rot: 0, kind: 0 });
  }
  notas.i = 0;

  var kalimba = {
    mode: 'fora',
    x: 0, y: 0,
    facing: 1,
    t: 0,
    punch: 0,
    hoverY: 0,
    socou: false,
    restTimer: 0,
    REST_MAX: 30,

    disponivel: function () {
      if (!FG.level || FG.level.bossId !== 'mugly') return false;
      var b = FG.enemies && FG.enemies.boss;
      return !!(b && b.id === 'mugly' && b.started && !b.dead);
    },

    podeComandar: function () {
      if (!this.disponivel() || this.mode !== 'fora' || this.restTimer > 0) return false;
      var b = FG.enemies.boss;
      return !!(b.active && typeof b.takeHit === 'function');
    },

    command: function () {
      if (!this.podeComandar()) return;
      var a = FG.level.arena;
      var fx = FG.enemies.fx;
      this.mode = 'entra';
      this.t = 0;
      this.punch = 0;
      this.socou = false;
      this.facing = 1;
      this.x = a.x + 20;
      this.y = fx.groundYAt(a.x + a.w * 0.5, 300) - 320;
      FG.audio.sfx('select');
    },

    reset: function (novoJogo) {
      for (var i = 0; i < pows.length; i++) pows[i].life = 0;
      pows.i = 0;
      for (var ze = 0; ze < notas.length; ze++) notas[ze].life = 0;
      notas.i = 0;
      if (novoJogo === true || (this.mode !== 'fora' && !this.socou)) {
        this.restTimer = 0;
      }
      this.mode = 'fora';
      this.punch = 0;
    },

    update: function (dt) {
      if (this.restTimer > 0) this.restTimer = Math.max(0, this.restTimer - dt);

      for (var i = 0; i < pows.length; i++) {
        var n = pows[i];
        if (n.life <= 0) continue;
        n.life -= dt;
        n.y -= 46 * dt;
      }
      for (var se = 0; se < notas.length; se++) {
        var es2 = notas[se];
        if (es2.life <= 0) continue;
        es2.life -= dt;
        es2.y -= 18 * dt;
        es2.rot += dt * 2;
      }

      if (this.mode === 'fora') return;

      var b = FG.enemies && FG.enemies.boss;
      var vivo = b && b.id === 'mugly' && b.started && !b.dead;
      var fx = FG.enemies.fx;
      this.t += dt;

      if (this.mode === 'entra' || this.mode === 'sai') {
        if (Math.random() < dt * 28) {
          var es = notas[notas.i];
          notas.i = (notas.i + 1) % notas.length;
          es.x = this.x - this.facing * 18 + (Math.random() - 0.5) * 16;
          es.y = this.y - 40 + (Math.random() - 0.5) * 26;
          es.max = 0.7;
          es.life = 0.7;
          es.size = 4 + Math.random() * 4;
          es.rot = Math.random() * Math.PI;
          es.kind = Math.random() < 0.5 ? 0 : 1;
        }
      }

      if (this.mode === 'entra') {
        if (!vivo) { this.mode = 'sai'; this.t = 0; return; }
        var alvoX = b.x - 115;
        var alvoY = fx.groundYAt(b.x, 300) - 130;
        this.hoverY = alvoY;
        this.facing = alvoX >= this.x ? 1 : -1;
        var dx = alvoX - this.x, dy = alvoY - this.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var vel = 560;
        if (dist < vel * dt || this.t > 2.2) {
          this.x = alvoX;
          this.y = alvoY;
          this.mode = 'soca';
          this.t = 0;
        } else {
          this.x += (dx / dist) * vel * dt;
          this.y += (dy / dist) * vel * dt;
        }

      } else if (this.mode === 'soca') {
        if (vivo) this.facing = b.x >= this.x ? 1 : -1;
        this.y = this.hoverY + Math.sin(this.t * 6) * 5;
        var k = this.t;
        if (k < 0.35) { this.punch = -Math.min(1, k / 0.3); }
        else if (k < 0.45) { this.punch = -1 + (k - 0.35) / 0.1 * 2; }
        else this.punch = 1;
        if (!this.socou && k >= 0.43) {
          this.socou = true;
          this.restTimer = this.REST_MAX;
          FG.audio.sfx('punch');
          FG.audio.sfx('bossRoar');
          if (FG.engine.shakeCamera) FG.engine.shakeCamera(13, 0.5);
          if (vivo && typeof b.takeHit === 'function') b.takeHit();
          var nh = pows[pows.i];
          pows.i = (pows.i + 1) % pows.length;
          nh.x = this.x + this.facing * 32;
          nh.y = this.y - 42;
          nh.max = 0.9;
          nh.life = 0.9;
          for (var p = 0; p < 10; p++) {
            fx.spawnParticle(this.x + this.facing * 28, this.y - 32,
              fx.rand(-160, 160), fx.rand(-260, -60), 0.5,
              3 + Math.random() * 4, '#7ec8ff', 420);
          }
          for (var extra = 0; extra < 6; extra++) {
            var nt = notas[notas.i];
            notas.i = (notas.i + 1) % notas.length;
            nt.x = this.x + this.facing * 24 + (Math.random() - 0.5) * 30;
            nt.y = this.y - 50 + (Math.random() - 0.5) * 20;
            nt.max = 0.8;
            nt.life = 0.8;
            nt.size = 5 + Math.random() * 4;
            nt.rot = Math.random() * Math.PI;
            nt.kind = extra % 2;
          }
        }
        if (this.t > 0.85) { this.mode = 'sai'; this.t = 0; this.facing = -1; }

      } else if (this.mode === 'sai') {
        this.punch = Math.max(0, this.punch - dt * 4);
        this.x += this.facing * 480 * dt;
        this.y -= 300 * dt;
        var a = FG.level.arena;
        var teto = fx.groundYAt(a.x + a.w * 0.5, 300) - 560;
        if (this.x < a.x - 80 || this.x > a.x + a.w + 80 ||
            this.y < teto || this.t > 3) {
          this.mode = 'fora';
        }
      }
    },

    draw: function (ctx, cam) {
      ctx.save();
      ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe9a0';
      ctx.strokeStyle = 'rgba(30,20,10,0.8)';
      ctx.lineWidth = 3;
      for (var i = 0; i < pows.length; i++) {
        var n = pows[i];
        if (n.life <= 0) continue;
        ctx.globalAlpha = Math.max(0, n.life / n.max);
        ctx.strokeText('POW!', n.x - cam.x, n.y - cam.y);
        ctx.fillText('POW!', n.x - cam.x, n.y - cam.y);
      }
      ctx.restore();

      ctx.save();
      for (var se2 = 0; se2 < notas.length; se2++) {
        var e4 = notas[se2];
        if (e4.life <= 0) continue;
        var esx = e4.x - cam.x, esy = e4.y - cam.y;
        if (esx < -20 || esx > 980) continue;
        var kk = e4.life / e4.max;
        ctx.globalAlpha = kk;
        ctx.save();
        ctx.translate(esx, esy);
        ctx.rotate(e4.rot * 0.3);
        ctx.fillStyle = e4.kind === 0 ? '#ffe9a0' : '#7ec8ff';
        ctx.strokeStyle = 'rgba(30,20,40,0.55)';
        ctx.lineWidth = 1.4;
        drawNota(ctx, e4.size * (0.5 + kk * 0.5));
        ctx.restore();
      }
      ctx.restore();

      if (this.mode === 'fora') return;
      var sx = this.x - cam.x, sy = this.y - cam.y;
      if (sx < -160 || sx > 960 + 160 || sy < -220) return;

      var t = FG.engine.time;
      var voando = this.mode === 'entra' || this.mode === 'sai';
      var ciclo = Math.sin(t * 5) * 0.45;

      ctx.save();
      ctx.translate(sx, sy);
      // frente-para-a-câmera: azul fica à esquerda, vermelho à direita.
      // o facing só empurra o soco, não espelha o totem.
      var SCALE = 0.72;
      ctx.scale(SCALE, SCALE);
      desenharKalimba(ctx, t, {
        ciclo: ciclo,
        voando: voando,
        punch: this.punch,
        socando: this.mode === 'soca',
        facing: this.facing,
      });
      ctx.restore();
    },
  };

  function drawNota(ctx, s) {
    ctx.beginPath();
    ctx.ellipse(0, s * 0.35, s * 0.45, s * 0.32, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.38, s * 0.2);
    ctx.lineTo(s * 0.38, -s * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.38, -s * 0.9);
    ctx.quadraticCurveTo(s * 0.9, -s * 0.6, s * 0.38, -s * 0.3);
    ctx.fill();
  }

  var AZUL = '#2aa8d4';
  var VERM = '#e05048';
  var TRACO = '#1a1220';
  var MADEIRA = '#e0b060';
  var MADEIRA_ESC = '#8a4a20';
  var CORDA = '#c4a06a';

  function spritePronto() {
    return !!(sprOk && spr && (spr.naturalWidth || spr.width));
  }

  function desenharKalimba(ctx, t, o) {
    var punch = o.punch || 0;
    var bob = Math.sin(t * 4) * 2.4;
    var face = o.facing || 1;
    var lean = o.socando ? punch * 0.16 * face : Math.sin(t * 2.2) * 0.04;
    var CORPO_Y = -48;

    ctx.save();
    ctx.translate(punch * 22 * face, bob);
    ctx.rotate(lean);
    if (o.socando && punch > 0) {
      ctx.scale(1 + punch * 0.1, 1 - punch * 0.05);
    }

    if (spritePronto()) {
      var iw = spr.naturalWidth || spr.width;
      var ih = spr.naturalHeight || spr.height;
      var H = 168;
      var W = iw / ih * H;
      ctx.drawImage(spr, -W / 2, -H + 28, W, H);
      ctx.restore();
      return;
    }

    desenharKalimbaFallback(ctx, t, o, punch, bob, CORPO_Y);
    ctx.restore();
  }

  function desenharKalimbaFallback(ctx, t, o, punch, bob, CORPO_Y) {
    var tines = [
      { a: -0.72, h: 52, w: 14, c: '#c8a060' },
      { a: -0.48, h: 70, w: 16, c: '#d8b878' },
      { a: -0.24, h: 86, w: 15, c: '#e8d090' },
      { a: -0.04, h: 96, w: 18, c: '#f0d8a0' },
      { a: 0.18,  h: 88, w: 16, c: '#e0c070' },
      { a: 0.42,  h: 72, w: 17, c: '#d4a050' },
      { a: 0.64,  h: 56, w: 15, c: '#c07838' },
    ];
    ctx.save();
    ctx.translate(0, CORPO_Y - 22);
    for (var ti = 0; ti < tines.length; ti++) {
      var tn = tines[ti];
      ctx.save();
      ctx.rotate(tn.a + Math.sin(t * 3 + ti) * 0.02);
      ctx.fillStyle = tn.c;
      ctx.strokeStyle = MADEIRA_ESC;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-tn.w / 2, 8);
      ctx.lineTo(-tn.w / 2 + 1, -tn.h);
      ctx.lineTo(tn.w / 2 - 1, -tn.h);
      ctx.lineTo(tn.w / 2, 8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(90,40,10,0.45)';
      ctx.beginPath();
      ctx.moveTo(-5, -tn.h * 0.42);
      ctx.lineTo(0, -tn.h * 0.28);
      ctx.lineTo(5, -tn.h * 0.42);
      ctx.lineTo(0, -tn.h * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // faixa de corda
    ctx.save();
    ctx.translate(0, CORPO_Y - 20);
    ctx.fillStyle = CORDA;
    ctx.strokeStyle = '#6a4a20';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // garras de madeira
    function garra(x, y, dir, swing) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(swing);
      ctx.strokeStyle = '#5a3010';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dir * 10, 4, dir * 18, -2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * 18, -2);
      ctx.lineTo(dir * 24, -10);
      ctx.moveTo(dir * 18, -2);
      ctx.lineTo(dir * 26, 2);
      ctx.stroke();
      ctx.restore();
    }
    var swingL = o.socando ? -0.4 : -0.2 + o.ciclo * 0.35;
    var swingR = o.socando ? 0.5 + punch * 0.6 : 0.2 - o.ciclo * 0.35;
    garra(-34, CORPO_Y + 4, -1, swingL);
    garra(34, CORPO_Y + 4, 1, swingR);

    // cabeça partida, dentes na base
    ctx.save();
    ctx.translate(0, CORPO_Y + 8);
    ctx.beginPath();
    scallopBody(ctx, 0, 0, 32, 28);
    ctx.clip();
    ctx.fillStyle = AZUL;
    ctx.fillRect(-40, -36, 40, 72);
    ctx.fillStyle = VERM;
    ctx.fillRect(0, -36, 40, 72);
    ctx.restore();
    ctx.save();
    ctx.translate(0, CORPO_Y + 8);
    ctx.strokeStyle = TRACO;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    scallopBody(ctx, 0, 0, 32, 28);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(0, 24);
    ctx.stroke();
    ctx.restore();

    // olhos grandes
    ctx.save();
    ctx.translate(0, CORPO_Y + 4);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = TRACO;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(-11, -2, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(11, -2, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#141018';
    ctx.beginPath(); ctx.arc(-9, -1, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(13, -1, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-7.5, -3, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14.5, -3, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = TRACO;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 12);
    ctx.quadraticCurveTo(0, 15, 4, 12);
    ctx.stroke();
    ctx.restore();
  }

  function scallopBody(ctx, cx, cy, rx, ry) {
    var n = 10;
    ctx.moveTo(cx, cy - ry);
    for (var i = 0; i <= n; i++) {
      var a0 = -Math.PI / 2 + (i / n) * Math.PI;
      var a1 = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI;
      var x0 = cx + Math.cos(a0) * rx;
      var y0 = cy + Math.sin(a0) * ry;
      if (i === 0) ctx.moveTo(x0, y0);
      var x1 = cx + Math.cos(a1) * (rx + 4);
      var y1 = cy + Math.sin(a1) * (ry + 4);
      var a2 = -Math.PI / 2 + ((i + 1) / n) * Math.PI;
      var x2 = cx + Math.cos(a2) * rx;
      var y2 = cy + Math.sin(a2) * ry;
      ctx.quadraticCurveTo(x1, y1, x2, y2);
    }
    for (var j = 0; j <= n; j++) {
      var b0 = Math.PI / 2 + (j / n) * Math.PI;
      var b1 = Math.PI / 2 + ((j + 0.5) / n) * Math.PI;
      var u1 = cx + Math.cos(b1) * (rx + 5);
      var v1 = cy + Math.sin(b1) * (ry + 5);
      var b2 = Math.PI / 2 + ((j + 1) / n) * Math.PI;
      var u2 = cx + Math.cos(b2) * rx;
      var v2 = cy + Math.sin(b2) * ry;
      ctx.quadraticCurveTo(u1, v1, u2, v2);
    }
    ctx.closePath();
  }

  FG.kalimba = kalimba;
  FG.babachops = kalimba;
})();
