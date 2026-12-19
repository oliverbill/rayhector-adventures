// RayHector Adventures — boss-mugly.js
// Chefão da Colina do Zumbi: MUGLY, o dinossauro amarelo gordinho de
// chifres vermelhos, sorriso roxo e garras vermelhas. Canvas puro, sem
// sprite. Máquina de estados no molde dos chefões do RayHector, afrouxada:
// 6 HP, 4 ataques com telegraph ≥1.1s, janela `exposto` ~3.2s, forceExpose,
// takeHit, dano de contato 1, morte de 2.5s → victory. No load só se registra em FG.enemies.
window.FG = window.FG || {};

(function () {
  'use strict';

  var GRAV = 2200;

  var spawnParticle = function (x, y, vx, vy, life, size, color, grav) {
    FG.enemies.fx.spawnParticle(x, y, vx, vy, life, size, color, grav);
  };
  var goldBurst = function (cx, cy, n, lumiCount) {
    FG.enemies.fx.goldBurst(cx, cy, n, lumiCount);
  };
  var groundYAt = function (x, yMin) { return FG.enemies.fx.groundYAt(x, yMin); };
  var rand = function (a, b) { return FG.enemies.fx.rand(a, b); };

  // Geometria local: origem no eixo (boss.x) e na linha do chão (bodyY).
  // +x local = focinho (depois vira com boss.facing).
  var BODY_HULL = { x: -88, y: -168, w: 176, h: 168 };
  var HEAD_HULL = { x: 18, y: -210, w: 102, h: 96 };

  var BELLY_X = 6;
  var BELLY_HIGH = 200;
  var BELLY_LOW = 150;     // ponto fraco ~150px do chão na janela
  var WEAK_W = 104, WEAK_H = 92;

  var MAXSPIT = 8;
  var spits = [];
  for (var si = 0; si < MAXSPIT; si++) {
    spits.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 12 });
  }

  var MAXSPIKE = 8;
  var spikes = [];
  for (var ki = 0; ki < MAXSPIKE; ki++) {
    spikes.push({
      active: false, state: 'shadow',
      x: 0, y: 0, w: 18, h: 28, vy: 0, timer: 0, groundY: 0,
    });
  }

  var waves = [
    { active: false, x: 0, y: 0, w: 64, h: 28, vx: -300 },
    { active: false, x: 0, y: 0, w: 64, h: 28, vx: 300 },
  ];

  var _rect = { x: 0, y: 0, w: 0, h: 0 };
  function circleRect(cx, cy, r) {
    _rect.x = cx - r; _rect.y = cy - r; _rect.w = r * 2; _rect.h = r * 2;
    return _rect;
  }

  function faceBox(r, box) {
    if (boss.facing >= 0) box.x = boss.x + r.x;
    else box.x = boss.x - r.x - r.w;
    box.y = boss.bodyY + r.y;
    box.w = r.w;
    box.h = r.h;
    return box;
  }

  var SPIT_ARCS = [
    { vx: -280, vy: -520 },
    { vx: -180, vy: -430 },
    { vx: -400, vy: -560 },
    { vx: -500, vy: -470 },
  ];

  var boss = {
    id: 'mugly',
    nome: 'Mugly',

    started: false,
    active: false,
    dead: false,
    hp: 6,
    maxHp: 6,

    homeX: 0,
    x: 0,
    groundY: 0,
    bodyY: 0,
    vy: 0,
    facing: -1,

    bent: 0,
    charge: 0,
    crouch: 0,
    glow: 0,
    safe: 0,
    dieScale: 1,
    poof: 0,
    tickle: 0,

    state: 'dormant',
    phase: 0,
    timer: 0,
    attackIndex: 0,
    stunHit: false,
    flash: 0,
    dieTimer: 0,
    victoryFired: false,

    headBox: { x: 0, y: 0, w: 0, h: 0 },
    bodyBox: { x: 0, y: 0, w: 0, h: 0 },
    weakBox: { x: 0, y: 0, w: 0, h: 0 },
    coreBox: null,

    start: function () {
      if (this.started) return;
      this.started = true;
      this.resolveGeometry();
      this.state = 'intro';
      this.timer = 1.5;
      FG.audio.sfx('bossRoar');
      FG.audio.music('boss');
    },

    resolveGeometry: function () {
      var a = FG.level && FG.level.arena;
      if (!a) return;
      this.groundY = groundYAt(a.x + a.w * 0.75, 300);
      this.homeX = a.x + a.w - 180;
      this.x = this.homeX;
      this.bodyY = this.groundY;
      this.vy = 0;
    },

    reset: function () {
      this.started = false;
      this.active = false;
      this.dead = false;
      this.hp = this.maxHp;
      this.state = 'dormant';
      this.phase = 0;
      this.timer = 0;
      this.attackIndex = 0;
      this.stunHit = false;
      this.flash = 0;
      this.bent = 0;
      this.charge = 0;
      this.crouch = 0;
      this.glow = 0;
      this.safe = 0;
      this.dieScale = 1;
      this.poof = 0;
      this.tickle = 0;
      this.dieTimer = 0;
      this.victoryFired = false;
      this.vy = 0;
      this.facing = -1;
      var i;
      for (i = 0; i < MAXSPIT; i++) spits[i].active = false;
      for (i = 0; i < MAXSPIKE; i++) spikes[i].active = false;
      waves[0].active = false;
      waves[1].active = false;
    },

    isPhase2: function () { return this.hp <= 2; },

    expose: function (dur) {
      this.state = 'exposto';
      this.timer = dur;
      this.phase = 0;
      this.stunHit = false;
      this.vy = 0;
      this.bodyY = this.groundY;
    },

    takeHit: function () {
      this.hp--;
      this.flash = 0.25;
      this.stunHit = true;
      FG.audio.sfx('bossHit');
      goldBurst(this.weakBox.x + this.weakBox.w / 2, this.weakBox.y + this.weakBox.h / 2, 10, 0);
      if (this.hp <= 0) {
        this.dead = true;
        this.state = 'dying';
        this.dieTimer = 0;
        this.timer = 0;
      } else {
        this.state = 'idle';
        this.timer = this.isPhase2() ? 1.2 : 1.6;
        this.safe = 0.6;
      }
    },

    forceExpose: function () {
      if (!this.started || this.dead) return false;
      if (this.state === 'exposto' || this.state === 'dying' ||
          this.state === 'intro' || this.state === 'dormant') return false;
      this.expose(2.8);
      this.tickle = 2.8;
      FG.audio.sfx('bossHit');
      return true;
    },

    facePlayer: function () {
      var p = FG.player;
      if (!p) return;
      this.facing = ((p.x + p.w / 2) >= this.x) ? 1 : -1;
    },

    step: function (dt) {
      var p = FG.player;
      var ov = FG.engine.rectsOverlap;
      if (this.flash > 0) this.flash -= dt;
      if (this.safe > 0) this.safe -= dt;
      if (this.tickle > 0) this.tickle -= dt;

      if (this.state === 'dying') {
        this.dieTimer += dt;
        var k = this.dieTimer / 2.5;
        this.dieScale = Math.max(0.05, 1 - k * 0.95);
        this.poof = Math.min(1, k * 1.4);
        this.charge = Math.max(0, 0.3 - k);
        this.bodyY = this.groundY;
        if (Math.random() < 0.6) {
          spawnParticle(this.x + rand(-90, 90), this.groundY - rand(0, 160),
            rand(-140, 140), rand(-260, -60), 0.8, 4 + Math.random() * 5, '#ffd24a', 300);
        }
        if (this.dieTimer >= 2.5 && !this.victoryFired) {
          this.victoryFired = true;
          goldBurst(this.x, this.groundY - 100, 40, 5);
          FG.audio.sfx('victory');
          FG.engine.setState('victory');
        }
        return;
      }

      if (!this.started) return;

      this.bodyY = this.bodyY || this.groundY;
      faceBox(HEAD_HULL, this.headBox);
      faceBox(BODY_HULL, this.bodyBox);
      var bellyH = BELLY_HIGH - (BELLY_HIGH - BELLY_LOW) * this.bent;
      this.weakBox.x = this.x + BELLY_X * this.facing - WEAK_W / 2;
      this.weakBox.y = this.bodyY - bellyH - WEAK_H / 2;
      this.weakBox.w = WEAK_W;
      this.weakBox.h = WEAK_H;
      this.coreBox = this.weakBox;

      if (this.state === 'intro') {
        this.timer -= dt;
        this.charge = 0.5 + Math.sin(FG.engine.time * 8) * 0.2;
        this.facePlayer();
        if (this.timer <= 0) {
          this.active = true;
          this.state = 'idle';
          this.timer = 1.0;
          this.charge = 0;
        }
        return;
      }

      var p2 = this.isPhase2();
      var speedMul = p2 ? 0.92 : 1;
      this.timer -= dt;

      if (this.state === 'idle') {
        this.charge += (0 - this.charge) * Math.min(1, dt * 5);
        this.crouch += (0 - this.crouch) * Math.min(1, dt * 5);
        this.bent += (0 - this.bent) * Math.min(1, dt * 6);
        this.x += (this.homeX - this.x) * Math.min(1, dt * 4);
        this.bodyY = this.groundY;
        this.vy = 0;
        this.glow = 0;
        this.facePlayer();
        if (this.timer <= 0) {
          var attacks = ['investida', 'cuspe', 'slam', 'chuva'];
          this.state = attacks[this.attackIndex % 4];
          this.attackIndex++;
          this.phase = 0;
          this.timer = 0;
        }

      } else if (this.state === 'exposto') {
        this.bent = Math.min(1, this.bent + dt * 5);
        this.charge += (0 - this.charge) * Math.min(1, dt * 6);
        this.crouch += (0 - this.crouch) * Math.min(1, dt * 4);
        this.x += (this.homeX - this.x) * Math.min(1, dt * 3);
        this.bodyY = this.groundY;
        this.glow = 0.6 + 0.4 * Math.sin(FG.engine.time * 12);
        this.facePlayer();
        if (Math.random() < 0.35) {
          spawnParticle(this.weakBox.x + this.weakBox.w / 2 + rand(-20, 20),
            this.weakBox.y + this.weakBox.h,
            rand(-20, 20), rand(20, 60), 0.45, 3, 'rgba(255,230,120,0.8)', 400);
        }
        if (!this.stunHit && p.attackBox && p.attackBox.active && ov(p.attackBox, this.weakBox)) {
          this.takeHit();
        } else if (!this.stunHit && p.vy > 0 && ov(p, this.weakBox)) {
          p.vy = -420;
          this.takeHit();
        }
        if (this.timer <= 0 && this.state === 'exposto') {
          this.state = 'idle';
          this.timer = 1.3 * speedMul;
          this.glow = 0;
          this.safe = 0.5;
        }

      } else if (this.state === 'investida') {
        var a = FG.level.arena;
        if (this.phase === 0) {
          this.phase = 1;
          this.timer = 1.2;
          this.facePlayer();
        } else if (this.phase === 1) {
          this.charge = Math.min(1, this.charge + dt * 1.2);
          this.crouch = this.charge;
          this.x = this.homeX + Math.sin(FG.engine.time * 34) * 3;
          if (this.timer <= 0) { this.phase = 2; this.timer = 0.7; this.facing = -1; }
        } else if (this.phase === 2) {
          var targetX = a.x + 150;
          this.x += (targetX - this.x) * Math.min(1, dt * (p2 ? 5 : 4));
          this.charge = Math.max(0.4, this.charge - dt * 0.4);
          this.facing = -1;
          if (this.timer <= 0) { this.phase = 3; this.timer = 0.55; }
        } else if (this.phase === 3) {
          this.x += (this.homeX - this.x) * Math.min(1, dt * 4);
          this.facing = 1;
          if (this.timer <= 0) this.expose(3.2 * speedMul);
        }

      } else if (this.state === 'cuspe') {
        if (this.phase === 0) {
          this.phase = 1;
          this.timer = 1.15;
          this.facePlayer();
        } else if (this.phase === 1) {
          this.charge = Math.min(1, this.charge + dt * 1.3);
          this.x += (this.homeX + 20 - this.x) * Math.min(1, dt * 3);
          if (Math.random() < 0.35) {
            spawnParticle(this.x + this.facing * 70, this.bodyY - 150,
              rand(-30, 30), rand(-60, -10), 0.35, 3, 'rgba(160,80,200,0.85)', 200);
          }
          if (this.timer <= 0) {
            var n = p2 ? 3 : 2;
            var spawned = 0;
            for (var i = 0; i < MAXSPIT && spawned < n; i++) {
              var s = spits[i];
              if (s.active) continue;
              s.active = true;
              s.x = this.x + this.facing * 78;
              s.y = this.bodyY - 148;
              s.vx = Math.abs(SPIT_ARCS[spawned].vx) * this.facing;
              s.vy = SPIT_ARCS[spawned].vy;
              s.r = 12;
              spawned++;
            }
            FG.audio.sfx('bossSpit');
            this.phase = 2;
            this.timer = 0.7;
          }
        } else if (this.phase === 2) {
          this.charge = Math.max(0, this.charge - dt * 2.5);
          if (this.timer <= 0) this.expose(3.2 * speedMul);
        }

      } else if (this.state === 'slam') {
        if (this.phase === 0) {
          this.phase = 1;
          this.timer = 1.1;
          this.facePlayer();
        } else if (this.phase === 1) {
          this.crouch = Math.min(1, this.crouch + dt * 1.5);
          this.charge = this.crouch;
          if (this.timer <= 0) {
            this.vy = p2 ? -880 : -780;
            this.phase = 2;
            this.timer = 1.4;
            FG.audio.sfx('bossRoar');
          }
        } else if (this.phase === 2) {
          this.crouch = Math.max(0, this.crouch - dt * 4);
          this.vy += GRAV * dt;
          this.bodyY += this.vy * dt;
          if (this.bodyY >= this.groundY && this.vy > 0) {
            this.bodyY = this.groundY;
            this.vy = 0;
            if (FG.engine.shakeCamera) FG.engine.shakeCamera(16, 0.5);
            var wv = p2 ? 300 : 250;
            for (var w = 0; w < 2; w++) {
              var wave = waves[w];
              wave.active = true;
              wave.x = this.x - wave.w / 2;
              wave.vx = w === 0 ? -wv : wv;
              wave.y = groundYAt(wave.x + wave.w / 2, 300) - wave.h;
            }
            for (var d = 0; d < 16; d++) {
              spawnParticle(this.x + rand(-80, 80), this.groundY, rand(-240, 240), rand(-340, -80),
                0.55, 4 + Math.random() * 4, '#c8a040', 460);
            }
            this.phase = 3;
            this.timer = 0.45;
          }
        } else if (this.phase === 3) {
          this.bodyY = this.groundY;
          if (this.timer <= 0) this.expose(3.2 * speedMul);
        }

      } else if (this.state === 'chuva') {
        if (this.phase === 0) {
          var ar = FG.level.arena;
          var nn = p2 ? 4 : 3;
          var span = ar.w - 360;
          var spawnedS = 0;
          for (var f = 0; f < MAXSPIKE && spawnedS < nn; f++) {
            var sp = spikes[f];
            if (sp.active) continue;
            sp.active = true;
            sp.state = 'shadow';
            sp.w = 18; sp.h = 28;
            sp.x = ar.x + 50 + (spawnedS / nn) * span + rand(-30, 30);
            sp.groundY = groundYAt(sp.x + sp.w / 2, 300);
            sp.y = sp.groundY - 520;
            sp.vy = 0;
            sp.timer = 1.05 + spawnedS * (p2 ? 0.32 : 0.42);
            spawnedS++;
          }
          this.charge = 0.3;
          this.phase = 1;
          this.timer = 1.05 + nn * (p2 ? 0.32 : 0.42) + 0.6;
        } else if (this.phase === 1) {
          this.charge = 0.3 + 0.15 * Math.sin(FG.engine.time * 9);
          this.x = this.homeX + Math.sin(FG.engine.time * 14) * 2;
          this.facePlayer();
          if (this.timer <= 0) {
            this.x = this.homeX;
            this.expose(3.2 * speedMul);
          }
        }
      }

      // contato: na janela NADA machuca; na carência, empurra
      if (this.state === 'exposto') {
        // no-op: corpo e projéteis inofensivos (projéteis tratados em updateStuff)
      } else if (this.safe > 0) {
        if (ov(p, this.headBox) || ov(p, this.bodyBox)) {
          var lado = (p.x + p.w / 2) < this.x ? -1 : 1;
          p.vx = lado * 300;
        }
      } else if (this.bent <= 0.15 && (ov(p, this.headBox) || ov(p, this.bodyBox))) {
        p.hurt(1, this.x + this.facing * -40);
      }
    },

    update: function (dt) {
      this.step(dt);
      if (this.started || this.dead) updateStuff(dt);
    },

    draw: function (ctx, cam) {
      drawMugly(ctx, cam);
      drawStuff(ctx, cam);
    },
  };

  boss.coreBox = boss.weakBox;

  function updateStuff(dt) {
    var p = FG.player;
    var ov = FG.engine.rectsOverlap;
    var a = FG.level.arena;
    var janela = boss.state === 'exposto';

    for (var i = 0; i < MAXSPIT; i++) {
      var s = spits[i];
      if (!s.active) continue;
      s.vy += GRAV * 0.75 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (Math.random() < 0.4) {
        spawnParticle(s.x, s.y, rand(-15, 15), rand(-20, 15), 0.25, 2.5, '#a050c8', 120);
      }
      var gy = groundYAt(s.x, 300);
      if (s.y >= gy - 8) {
        s.active = false;
        for (var k = 0; k < 5; k++) {
          spawnParticle(s.x, gy, rand(-70, 70), rand(-140, -20), 0.35, 3, '#8a3cbc', 400);
        }
      } else if (!janela && ov(p, circleRect(s.x, s.y, s.r))) {
        s.active = false;
        p.hurt(1, s.x);
      }
      if (a && (s.x < a.x - 120 || s.x > a.x + a.w + 120)) s.active = false;
    }

    for (var j = 0; j < MAXSPIKE; j++) {
      var f = spikes[j];
      if (!f.active) continue;
      if (f.state === 'shadow') {
        f.timer -= dt;
        if (f.timer <= 0) { f.state = 'fall'; f.vy = 60; }
      } else {
        f.vy += GRAV * 1.05 * dt;
        f.y += f.vy * dt;
        if (!janela && ov(p, f)) {
          f.active = false;
          p.hurt(1, f.x + f.w / 2);
          continue;
        }
        if (f.y + f.h >= f.groundY) {
          f.active = false;
          for (var q = 0; q < 4; q++) {
            spawnParticle(f.x + f.w / 2, f.groundY, rand(-70, 70), rand(-120, -30),
              0.35, 3.5, 'rgba(200,40,40,0.85)', 400);
          }
        }
      }
    }

    for (var w = 0; w < 2; w++) {
      var wave = waves[w];
      if (!wave.active) continue;
      wave.x += wave.vx * dt;
      wave.y = groundYAt(wave.x + wave.w / 2, 300) - wave.h;
      if (Math.random() < 0.5) {
        spawnParticle(wave.x + (wave.vx < 0 ? 0 : wave.w), wave.y + wave.h,
          rand(-30, 30), rand(-110, -30), 0.3, 3.5, 'rgba(200,80,60,0.85)', 320);
      }
      if (!janela && ov(p, wave)) {
        wave.active = false;
        p.hurt(1, wave.x + wave.w / 2);
      }
      if (a && (wave.x + wave.w < a.x - 40 || wave.x > a.x + a.w + 40)) wave.active = false;
    }
  }

  function drawStuff(ctx, cam) {
    var VIEW_W = FG.enemies.fx.VIEW_W;
    var i, sx, sy;
    ctx.save();
    for (i = 0; i < MAXSPIT; i++) {
      var s = spits[i];
      if (!s.active) continue;
      sx = s.x - cam.x; sy = s.y - cam.y;
      if (sx < -40 || sx > VIEW_W + 40) continue;
      var g = ctx.createRadialGradient(sx - 3, sy - 3, 1, sx, sy, s.r + 3);
      g.addColorStop(0, '#e8b0ff');
      g.addColorStop(0.5, '#a050c8');
      g.addColorStop(1, '#5a1a88');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
    }
    for (i = 0; i < MAXSPIKE; i++) {
      var f = spikes[i];
      if (!f.active) continue;
      sx = f.x - cam.x; sy = f.y - cam.y;
      if (f.state === 'shadow') {
        var gy = f.groundY - cam.y;
        ctx.fillStyle = 'rgba(40,8,8,' + (0.25 + 0.2 * Math.sin(FG.engine.time * 10)) + ')';
        ctx.beginPath();
        ctx.ellipse(sx + f.w / 2, gy + 4, 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#e03030';
        ctx.beginPath();
        ctx.moveTo(sx + f.w / 2, sy);
        ctx.lineTo(sx + f.w, sy + f.h);
        ctx.lineTo(sx, sy + f.h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#8a1010';
        ctx.beginPath();
        ctx.moveTo(sx + f.w / 2, sy + 6);
        ctx.lineTo(sx + f.w - 3, sy + f.h);
        ctx.lineTo(sx + 3, sy + f.h);
        ctx.closePath();
        ctx.fill();
      }
    }
    for (i = 0; i < 2; i++) {
      var wave = waves[i];
      if (!wave.active) continue;
      sx = wave.x - cam.x; sy = wave.y - cam.y;
      ctx.fillStyle = 'rgba(220,60,50,0.55)';
      ctx.beginPath();
      ctx.ellipse(sx + wave.w / 2, sy + wave.h, wave.w / 2, wave.h * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMugly(ctx, cam) {
    var VIEW_W = FG.enemies.fx.VIEW_W;
    var a = FG.level && FG.level.arena;
    if (!a) return;
    if (cam.x + VIEW_W < a.x - 200 || cam.x > a.x + a.w + 200) return;
    if (!boss.started) boss.resolveGeometry();
    if (!boss.groundY) return;

    var t = FG.engine.time;
    var p2 = boss.isPhase2();
    var dying = boss.state === 'dying';
    if (dying && boss.dieTimer >= 2.5) return;

    var shX = 0, shY = 0;
    if (dying) { shX = rand(-3, 3); shY = rand(-2, 2); }
    else if (p2 && boss.active) { shX = rand(-1.2, 1.2); shY = rand(-1, 1); }
    else if (boss.tickle > 0) { shX = rand(-4, 4); shY = rand(-3, 3); }

    var breathe = (boss.active || dying) ? Math.sin(t * 2.4) * 1.6 : Math.sin(t * 1.6) * 3;
    var sc = boss.dieScale;
    var X = boss.x - cam.x + shX;
    var BY = boss.bodyY - cam.y + shY + breathe;
    var GY = boss.groundY - cam.y;
    var squat = boss.bent * 18 + boss.crouch * 10;

    ctx.save();
    ctx.beginPath();
    ctx.rect(-200, -1000, VIEW_W + 400, GY + 30 + 1000);
    ctx.clip();

    ctx.fillStyle = 'rgba(10,6,4,0.35)';
    ctx.beginPath();
    ctx.ellipse(X, GY + 4, 90 * sc, 18 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    if (dying && boss.poof > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, boss.poof);
      var pg = ctx.createRadialGradient(X, BY - 80, 4, X, BY - 80, 60 + boss.poof * 140);
      pg.addColorStop(0, 'rgba(200,200,210,0.7)');
      pg.addColorStop(0.6, 'rgba(150,150,165,0.35)');
      pg.addColorStop(1, 'rgba(150,150,165,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(X, BY - 80, 60 + boss.poof * 140, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.translate(X, BY + squat);
    ctx.scale(boss.facing * sc, sc * (1 - boss.bent * 0.12 - boss.crouch * 0.08));

    // pernas traseiras
    drawLeg(ctx, -36, -8, 0.15);
    drawLeg(ctx, 28, -6, -0.1);

    // rabo
    ctx.fillStyle = '#f4d430';
    ctx.beginPath();
    ctx.moveTo(-70, -70);
    ctx.quadraticCurveTo(-130, -90, -118, -140);
    ctx.quadraticCurveTo(-90, -100, -50, -80);
    ctx.closePath();
    ctx.fill();

    // corpo
    var bodyG = ctx.createRadialGradient(-10, -110, 20, 0, -90, 110);
    bodyG.addColorStop(0, '#ffe566');
    bodyG.addColorStop(0.55, '#f4d430');
    bodyG.addColorStop(1, '#d4a810');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.ellipse(0, -88, 92, 80, 0, 0, Math.PI * 2);
    ctx.fill();

    // pintas da barriga / flanco
    ctx.fillStyle = 'rgba(255,240,160,0.85)';
    ctx.beginPath(); ctx.ellipse(-8, -70, 16, 12, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, -52, 13, 10, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, -74, 11, 9, 0.4, 0, Math.PI * 2); ctx.fill();

    // ponto fraco brilhando
    if (boss.glow > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.4 * boss.glow;
      var wg = ctx.createRadialGradient(8, -70, 4, 8, -70, 48);
      wg.addColorStop(0, 'rgba(255,255,180,0.95)');
      wg.addColorStop(1, 'rgba(255,220,40,0)');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.arc(8, -70, 48, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // espinhos das costas
    ctx.fillStyle = '#e03030';
    var spikesBack = [
      { x: -20, y: -160, s: 16 },
      { x: -42, y: -148, s: 14 },
      { x: -62, y: -128, s: 12 },
      { x: -78, y: -108, s: 10 },
    ];
    for (var b = 0; b < spikesBack.length; b++) {
      var sp = spikesBack[b];
      ctx.beginPath();
      ctx.moveTo(sp.x - 7, sp.y + 8);
      ctx.lineTo(sp.x, sp.y - sp.s);
      ctx.lineTo(sp.x + 7, sp.y + 8);
      ctx.closePath();
      ctx.fill();
    }

    // pernas da frente
    drawLeg(ctx, 18, 0, -0.05);
    drawLeg(ctx, 52, 2, 0.12);

    // focinho / cabeça (continua o blob, boca à frente)
    ctx.fillStyle = '#f4d430';
    ctx.beginPath();
    ctx.ellipse(58, -118, 52, 42, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // chifres vermelhos
    ctx.fillStyle = '#e03030';
    ctx.beginPath();
    ctx.moveTo(28, -158); ctx.lineTo(36, -198); ctx.lineTo(48, -154); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(50, -160); ctx.lineTo(62, -204); ctx.lineTo(72, -156); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(74, -150); ctx.lineTo(86, -186); ctx.lineTo(94, -146); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff6a4a';
    ctx.beginPath();
    ctx.moveTo(36, -198); ctx.lineTo(38, -168); ctx.lineTo(42, -166); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(62, -204); ctx.lineTo(64, -170); ctx.lineTo(68, -168); ctx.closePath(); ctx.fill();

    // olho
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(48, -132, 12, 13, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1810';
    ctx.beginPath(); ctx.ellipse(52, -130, 5.5, 6, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(54, -133, 2.2, 0, Math.PI * 2); ctx.fill();
    // sobrancelha
    ctx.strokeStyle = '#2a1810';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(38, -146); ctx.quadraticCurveTo(48, -150, 60, -144);
    ctx.stroke();

    // sorriso roxo
    ctx.save();
    ctx.translate(70, -108);
    ctx.rotate(0.18);
    ctx.fillStyle = '#7a3cb8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 44, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9a58d4';
    ctx.beginPath();
    ctx.ellipse(0, -10, 42, 8, 0, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 10, 42, 8, 0, 0, Math.PI);
    ctx.fill();
    // dentes
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(-32, -8, 10, 16, 3);
      ctx.roundRect(-20, -9, 11, 18, 3);
      ctx.roundRect(-7, -9, 11, 18, 3);
      ctx.roundRect(6, -9, 11, 18, 3);
      ctx.roundRect(19, -8, 10, 16, 3);
    } else {
      ctx.rect(-32, -8, 10, 16);
      ctx.rect(-20, -9, 11, 18);
      ctx.rect(-7, -9, 11, 18);
      ctx.rect(6, -9, 11, 18);
      ctx.rect(19, -8, 10, 16);
    }
    ctx.fill();
    ctx.restore();

    if (boss.flash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, boss.flash * 4) * 0.5;
      ctx.fillStyle = '#ffe8c0';
      ctx.beginPath();
      ctx.ellipse(0, -88, 92, 80, 0, 0, Math.PI * 2);
      ctx.ellipse(58, -118, 52, 42, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawLeg(ctx, x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#f4d430';
    ctx.beginPath();
    ctx.ellipse(0, -28, 16, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e03030';
    ctx.beginPath();
    ctx.moveTo(-12, -2); ctx.lineTo(-10, 10); ctx.lineTo(-4, -2);
    ctx.moveTo(-2, -2); ctx.lineTo(0, 12); ctx.lineTo(6, -2);
    ctx.moveTo(8, -2); ctx.lineTo(12, 10); ctx.lineTo(16, -2);
    ctx.fill();
    ctx.restore();
  }

  if (FG.enemies && FG.enemies.registerBoss) FG.enemies.registerBoss('mugly', boss);
})();
