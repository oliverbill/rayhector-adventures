// RayHector Adventures — enemies.js
// FG.enemies: cinco bichos da floresta (lagartola, parrotune, sapdota,
// grilotola, abelhota), pool de partículas e o registro de chefões.
// Cada chefão mora no seu arquivo e chama registerBoss no load; aqui só
// se escolhe pelo bossId da fase. Nenhuma referência a outros módulos
// FG no load — só dentro de funções chamadas em runtime.
window.FG = window.FG || {};

(function () {
  'use strict';

  var GRAV = 2200;
  var VIEW_W = 960;
  var CULL = 140;

  // ------------------------------------------------------------------
  // Pool de partículas — reuso total, nada de alocar por frame.
  // ------------------------------------------------------------------
  var MAXP = 160;
  var particles = [];
  for (var pi = 0; pi < MAXP; pi++) {
    particles.push({
      active: false, x: 0, y: 0, vx: 0, vy: 0,
      life: 0, maxLife: 1, size: 4, color: '#fff', grav: 0,
    });
  }
  var pNext = 0;

  function spawnParticle(x, y, vx, vy, life, size, color, grav) {
    var p = particles[pNext];
    pNext = (pNext + 1) % MAXP;
    p.active = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life;
    p.size = size; p.color = color; p.grav = grav || 0;
  }

  function puff(cx, cy) {
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2;
      spawnParticle(cx, cy, Math.cos(a) * 70 + rand(-20, 20), Math.sin(a) * 70 - 40,
        0.45 + Math.random() * 0.2, 7 + Math.random() * 5, 'rgba(240,235,225,0.9)', -120);
    }
  }

  function goldBurst(cx, cy, n, lumiCount) {
    for (var i = 0; i < n; i++) {
      spawnParticle(cx, cy, rand(-140, 140), rand(-220, -40),
        0.5 + Math.random() * 0.5, 3 + Math.random() * 4, '#ffd870', 500);
    }
    for (var k = 0; k < lumiCount; k++) FG.engine.addLumi();
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  function updateParticles(dt) {
    for (var i = 0; i < MAXP; i++) {
      var p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function drawParticles(ctx, cam) {
    ctx.save();
    for (var i = 0; i < MAXP; i++) {
      var p = particles[i];
      if (!p.active) continue;
      var sx = p.x - cam.x, sy = p.y - cam.y;
      if (sx < -40 || sx > VIEW_W + 40) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * (0.4 + 0.6 * (p.life / p.maxLife)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function groundYAt(x, yMin) {
    var solids = FG.level.solids;
    var best = FG.level.H;
    for (var i = 0; i < solids.length; i++) {
      var s = solids[i];
      if (x >= s.x && x <= s.x + s.w && s.y >= yMin && s.y < best) best = s.y;
    }
    return best;
  }

  // ==================================================================
  // Inimigos comuns
  // ==================================================================
  var KNOWN = {
    lagartola: { w: 64, h: 28 },
    parrotune: { w: 40, h: 34 },
    sapdota: { w: 38, h: 34 },
    grilotola: { w: 48, h: 30 },
    abelhota: { w: 36, h: 34 },
  };

  function makeEnemy(def) {
    var spec = KNOWN[def.type];
    if (!spec) return null; // tipo desconhecido: ignora, nunca throw
    var e = {
      type: def.type,
      spawnX: def.x, spawnY: def.y,
      range: def.range || 120,
      x: def.x, y: def.y, vx: 0, vy: 0,
      w: spec.w, h: spec.h,
      onGround: false,
      dir: 1,
      timer: 0,
      phase: Math.random() * Math.PI * 2,
      st: 'parado',
      hp: 1,
      dmg: 1,
      hitCd: 0,
      dead: false,
    };
    if (e.type === 'grilotola') e.timer = rand(0.3, 1.1);
    if (e.type === 'abelhota') e.timer = rand(0.4, 1.2);
    if (e.type === 'sapdota') e.timer = rand(0.2, 0.8);
    return e;
  }

  function killEnemy(e) {
    e.dead = true;
    var cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    puff(cx, cy);
    goldBurst(cx, cy, 8, 2);
    FG.audio.sfx('hitEnemy');
  }

  function isStomp(p, e) {
    return p.vy > 0 && (p.y + p.h) < e.y + e.h * 0.55;
  }

  function updateEnemy(e, dt) {
    var p = FG.player;
    var ov = FG.engine.rectsOverlap;
    var t = FG.engine.time + e.phase;
    var dx, dy, d, wantVx;

    if (e.type === 'lagartola') {
      // Patrulha no chão, vira na parede ou no range. Espinhos: pisão dói.
      e.vx = e.dir * 46;
      e.vy += GRAV * dt;
      wantVx = e.vx;
      FG.engine.moveAndCollide(e, dt);
      if ((wantVx !== 0 && e.vx === 0) ||
          (e.dir > 0 && e.x > e.spawnX + e.range) ||
          (e.dir < 0 && e.x < e.spawnX - e.range)) {
        e.dir = -e.dir;
      }

    } else if (e.type === 'parrotune') {
      e.x += e.dir * 70 * dt;
      if (e.dir > 0 && e.x > e.spawnX + e.range) e.dir = -1;
      if (e.dir < 0 && e.x < e.spawnX - e.range) e.dir = 1;
      e.y = e.spawnY + Math.sin(t * 2.4) * 34;
      e.vy = Math.cos(t * 2.4) * 2.4 * 34;

    } else if (e.type === 'sapdota') {
      e.vy += GRAV * dt;
      dx = (p.x + p.w / 2) - (e.x + e.w / 2);
      if (e.onGround) {
        e.vx *= 0.7;
        e.timer -= dt;
        if (Math.abs(dx) < 400 && e.timer <= 0) {
          e.dir = dx >= 0 ? 1 : -1;
          e.vx = e.dir * rand(150, 210);
          e.vy = -rand(460, 560);
          e.timer = rand(0.7, 1.2);
        }
      }
      FG.engine.moveAndCollide(e, dt);

    } else if (e.type === 'grilotola') {
      // Pulos curtos no chão, pausa entre eles. Vira no range.
      e.vy += GRAV * dt;
      if (e.onGround) {
        e.vx *= 0.55;
        e.timer -= dt;
        if (e.timer <= 0) {
          if ((e.dir > 0 && e.x > e.spawnX + e.range) ||
              (e.dir < 0 && e.x < e.spawnX - e.range)) {
            e.dir = -e.dir;
          }
          e.vx = e.dir * rand(90, 130);
          e.vy = -rand(240, 310);
          e.timer = rand(0.7, 1.15);
        }
      }
      FG.engine.moveAndCollide(e, dt);

    } else if (e.type === 'abelhota') {
      dx = (p.x + p.w / 2) - (e.x + e.w / 2);
      dy = (p.y + p.h / 2) - (e.y + e.h / 2);
      if (e.st === 'investe') {
        e.timer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.vx !== 0) e.dir = e.vx >= 0 ? 1 : -1;
        if (Math.random() < 0.4) {
          spawnParticle(e.x + e.w * 0.5, e.y + e.h * 0.6,
            rand(-20, 20), rand(-10, 20), 0.25, 2.5, 'rgba(255,230,80,0.7)', -40);
        }
        if (e.timer <= 0) {
          e.st = 'cd';
          e.timer = 1.15;
          e.vx = 0; e.vy = 0;
        }
      } else if (e.st === 'cd') {
        e.timer -= dt;
        e.x += (e.spawnX - e.x) * Math.min(1, dt * 2.2);
        e.y += (e.spawnY + Math.sin(t * 2.2) * 18 - e.y) * Math.min(1, dt * 2.2);
        e.dir = dx >= 0 ? 1 : -1;
        if (e.timer <= 0) { e.st = 'parado'; e.timer = 0.35; }
      } else {
        e.x += e.dir * 36 * dt;
        if (e.dir > 0 && e.x > e.spawnX + e.range) e.dir = -1;
        if (e.dir < 0 && e.x < e.spawnX - e.range) e.dir = 1;
        e.y = e.spawnY + Math.sin(t * 2.2) * 18;
        e.dir = Math.abs(dx) > 8 ? (dx >= 0 ? 1 : -1) : e.dir;
        e.timer -= dt;
        d = dx * dx + dy * dy;
        if (e.timer <= 0 && d < 280 * 280) {
          d = Math.sqrt(d) || 1;
          var BOTE = 340;
          e.vx = (dx / d) * BOTE;
          e.vy = (dy / d) * BOTE;
          e.st = 'investe';
          e.timer = 0.48;
        }
      }
    }

    if (e.hitCd > 0) e.hitCd -= dt;

    if (p.attackBox && p.attackBox.active && e.hitCd <= 0 && ov(p.attackBox, e)) {
      e.hp -= 1;
      e.hitCd = 0.3;
      if (e.hp <= 0) { killEnemy(e); return; }
      FG.audio.sfx('hitEnemy');
      return;
    }
    if (ov(p, e)) {
      // lagartola: espinhos — pisão machuca o jogador em vez de matar
      if (e.type !== 'lagartola' && isStomp(p, e)) {
        if (e.hitCd <= 0) { e.hp -= 1; e.hitCd = 0.3; }
        p.vy = -420;
        if (e.hp <= 0) { killEnemy(e); return; }
      } else {
        p.hurt(e.dmg || 1, e.x + e.w / 2);
      }
    }
  }

  // ---------- pintura (coordenadas de mundo; o draw() já deslocou a câmera) ----------
  function drawLagartola(ctx, e, t) {
    var segs = 3, segR = e.h * 0.42;
    var cy = e.y + e.h - segR - 4;
    var headI = e.dir > 0 ? segs - 1 : 0;
    ctx.save();
    for (var i = segs - 1; i >= 0; i--) {
      var sx = e.x + segR + 2 + i * ((e.w - segR * 2 - 4) / (segs - 1));
      var wob = Math.sin(t * 8 + i * 1.3 + e.phase) * 1.6;
      // dois espinhos laranja por bola
      ctx.fillStyle = '#ff8a2a';
      ctx.strokeStyle = '#e05a10';
      ctx.lineWidth = 1;
      for (var k = -1; k <= 1; k += 2) {
        var a = -Math.PI / 2 + k * 0.38;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a - 0.22) * segR, cy + wob + Math.sin(a - 0.22) * segR);
        ctx.lineTo(sx + Math.cos(a) * (segR + 10), cy + wob + Math.sin(a) * (segR + 10));
        ctx.lineTo(sx + Math.cos(a + 0.22) * segR, cy + wob + Math.sin(a + 0.22) * segR);
        ctx.closePath();
        ctx.fill();
      }
      var g = ctx.createRadialGradient(sx - 3, cy + wob - 4, 2, sx, cy + wob, segR + 1);
      g.addColorStop(0, '#c07aee');
      g.addColorStop(0.65, '#8a3cbc');
      g.addColorStop(1, '#5a1a88');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, cy + wob, segR, 0, Math.PI * 2);
      ctx.fill();
      if (i === 1) {
        ctx.fillStyle = '#e8a84a';
        ctx.beginPath(); ctx.arc(sx - 3, cy + wob + 2, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(sx + 4, cy + wob + 4, 1.6, 0, Math.PI * 2); ctx.fill();
      }
      // perninhas
      ctx.strokeStyle = '#1a1220';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 4, cy + wob + segR - 2);
      ctx.lineTo(sx - 6, e.y + e.h);
      ctx.moveTo(sx + 4, cy + wob + segR - 2);
      ctx.lineTo(sx + 6, e.y + e.h);
      ctx.stroke();
    }
    var hx = e.dir > 0 ? e.x + e.w - segR - 2 : e.x + segR + 2;
    var hy = cy + Math.sin(t * 8 + headI * 1.3 + e.phase) * 1.6;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(hx + e.dir * 3, hy - 3, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hx - e.dir * 4, hy - 2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1220';
    ctx.beginPath(); ctx.arc(hx + e.dir * 4.2, hy - 3, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hx - e.dir * 3, hy - 2, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawParrotune(ctx, e, t) {
    var cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    var flap = Math.sin(t * 16 + e.phase);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(e.dir, 1);
    // asa
    ctx.save();
    ctx.rotate(-0.25 + flap * 0.35);
    ctx.fillStyle = '#5cb85a';
    ctx.beginPath();
    ctx.ellipse(-2, 4, 14, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2e7a32';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, 2); ctx.lineTo(-12, 8);
    ctx.moveTo(-2, 5); ctx.lineTo(-10, 11);
    ctx.stroke();
    ctx.restore();
    // corpo
    ctx.fillStyle = '#6fd36a';
    ctx.beginPath();
    ctx.ellipse(2, 4, 12, 11, 0.15, 0, Math.PI * 2);
    ctx.fill();
    // cabeça
    ctx.beginPath();
    ctx.ellipse(10, -6, 11, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // crista
    ctx.fillStyle = '#4caf50';
    ctx.beginPath();
    ctx.ellipse(10, -16, 5, 6, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(16, -14, 4, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // bico cinza
    ctx.fillStyle = '#4a4a52';
    ctx.beginPath();
    ctx.moveTo(18, -6);
    ctx.quadraticCurveTo(28, -2, 20, 2);
    ctx.quadraticCurveTo(18, 0, 16, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2e2e34';
    ctx.beginPath();
    ctx.moveTo(18, -2);
    ctx.quadraticCurveTo(26, 2, 19, 4);
    ctx.lineTo(16, 0);
    ctx.closePath();
    ctx.fill();
    // olho
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(12, -8, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(13.4, -8, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(14.4, -9.2, 1, 0, Math.PI * 2); ctx.fill();
    // pés
    ctx.strokeStyle = '#3a3a42';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 14); ctx.lineTo(-2, 18); ctx.lineTo(2, 18);
    ctx.moveTo(6, 14); ctx.lineTo(4, 18); ctx.lineTo(8, 18);
    ctx.stroke();
    ctx.restore();
  }

  function drawSapdota(ctx, e, t) {
    var cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    var squash = e.onGround ? 1 : 0.92;
    var stretch = e.onGround ? 1 : 1.08;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(e.dir * squash, stretch);
    // pés de trás
    ctx.fillStyle = '#c41c28';
    ctx.beginPath(); ctx.ellipse(-10, 12, 7, 4, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e7ad4';
    ctx.beginPath(); ctx.ellipse(10, 12, 7, 4, 0.3, 0, Math.PI * 2); ctx.fill();
    // corpo partido
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 14, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#e23a3a';
    ctx.fillRect(-18, -16, 18, 34);
    ctx.fillStyle = '#2a8af0';
    ctx.fillRect(0, -16, 18, 34);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 14, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(20,10,30,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // olhos
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-7, -10, 6, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -10, 6, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(-6, -10, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -10, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-5, -11.4, 1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -11.4, 1, 0, Math.PI * 2); ctx.fill();
    // sorriso
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 2, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();
    // pés da frente
    ctx.fillStyle = '#c41c28';
    ctx.beginPath(); ctx.ellipse(-8, 14, 6, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e7ad4';
    ctx.beginPath(); ctx.ellipse(8, 14, 6, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawGrilotola(ctx, e, t) {
    var cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    var hop = e.onGround ? 0 : -2;
    ctx.save();
    ctx.translate(cx, cy + hop);
    ctx.scale(e.dir, 1);
    // pernas traseiras dobradas
    ctx.strokeStyle = '#3d8c3a';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, 4); ctx.quadraticCurveTo(18, -2, 20, 12);
    ctx.moveTo(4, 6); ctx.quadraticCurveTo(16, 2, 18, 13);
    ctx.stroke();
    // abdômen
    ctx.fillStyle = '#5cb85a';
    ctx.beginPath();
    ctx.ellipse(8, 2, 14, 10, 0.15, 0, Math.PI * 2);
    ctx.fill();
    // colar vermelho com pintas
    ctx.fillStyle = '#c43a3a';
    ctx.beginPath();
    ctx.ellipse(-2, 2, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0d060';
    ctx.beginPath(); ctx.arc(-2, -2, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-4, 3, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 5, 1.3, 0, Math.PI * 2); ctx.fill();
    // cabeça
    ctx.fillStyle = '#6fd36a';
    ctx.beginPath();
    ctx.ellipse(-10, -2, 12, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // bochechas rosa
    ctx.fillStyle = '#f08aa0';
    ctx.beginPath(); ctx.ellipse(-16, 2, 4, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-4, 2, 4, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    // olhos
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-14, -4, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-6, -4, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(-13.2, -4, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-5.2, -4, 2.1, 0, Math.PI * 2); ctx.fill();
    // antenas
    ctx.strokeStyle = '#2a4a28';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, -12); ctx.quadraticCurveTo(-20, -22, -18, -24);
    ctx.moveTo(-8, -12); ctx.quadraticCurveTo(-6, -22, -4, -24);
    ctx.stroke();
    ctx.fillStyle = '#2a4a28';
    ctx.beginPath(); ctx.arc(-18, -24, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-4, -24, 1.6, 0, Math.PI * 2); ctx.fill();
    // sorriso
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-10, 2, 4, 0.15, Math.PI - 0.15);
    ctx.stroke();
    // patinhas da frente
    ctx.strokeStyle = '#3d8c3a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, 8); ctx.lineTo(-14, 14);
    ctx.moveTo(-6, 8); ctx.lineTo(-4, 14);
    ctx.stroke();
    ctx.restore();
  }

  function drawAbelhota(ctx, e, t) {
    var cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    var flap = Math.sin(t * 28 + e.phase);
    var mad = e.st === 'investe' ? 1 : 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(e.dir, 1);
    // asas
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#d8eeff';
    ctx.strokeStyle = 'rgba(80,110,140,0.5)';
    ctx.lineWidth = 1;
    ctx.save();
    ctx.translate(-2, -8);
    ctx.rotate(-0.4 - flap * 0.5);
    ctx.beginPath(); ctx.ellipse(-10, 0, 12, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(4, -8);
    ctx.rotate(0.3 + flap * 0.45);
    ctx.beginPath(); ctx.ellipse(8, 0, 10, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
    // abdômen verde (a bolota que ela segura)
    ctx.fillStyle = '#7edc5a';
    ctx.beginPath();
    ctx.ellipse(0, 12, 11, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(-3, 8, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // faixas do tórax
    ctx.fillStyle = '#f4d030';
    ctx.beginPath(); ctx.ellipse(0, 2, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.ellipse(0, 4, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    // cabeça
    ctx.fillStyle = '#f4d030';
    ctx.beginPath(); ctx.ellipse(0, -8, 14, 12, 0, 0, Math.PI * 2); ctx.fill();
    // bochechas
    ctx.fillStyle = '#f08aa0';
    ctx.beginPath(); ctx.ellipse(-9, -4, 3.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -4, 3.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    // olhos zangados
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-5.5, -10, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5.5, -10, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(-4.6, -10, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4.6, -10, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -16); ctx.lineTo(-2, -13);
    ctx.moveTo(10, -16); ctx.lineTo(2, -13);
    ctx.stroke();
    if (mad) {
      ctx.beginPath();
      ctx.moveTo(-4, -2); ctx.lineTo(4, -2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, -1, 4, 0.15, Math.PI - 0.15, true);
      ctx.stroke();
    }
    // antenas
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -18); ctx.lineTo(-8, -24);
    ctx.moveTo(6, -18); ctx.lineTo(8, -24);
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(-8, -24, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -24, 1.5, 0, Math.PI * 2); ctx.fill();
    // bracinhos pretos abraçando o abdômen
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, 2); ctx.quadraticCurveTo(-14, 10, -6, 14);
    ctx.moveTo(10, 2); ctx.quadraticCurveTo(14, 10, 6, 14);
    ctx.stroke();
    ctx.restore();
  }

  // ==================================================================
  // Registro de chefões
  // ==================================================================
  var bossList = [];
  var bossById = Object.create(null);

  function registerBoss(id, b) {
    if (bossById[id]) return;
    bossById[id] = b;
    bossList.push(b);
    if (!enemies.boss) enemies.boss = b;
  }

  var enemies = {
    list: [],
    boss: null,
    registerBoss: registerBoss,
    fx: { spawnParticle: spawnParticle, goldBurst: goldBurst, groundYAt: groundYAt, rand: rand, VIEW_W: VIEW_W },

    kill: function (e) { if (e && !e.dead) killEnemy(e); },

    reset: function () {
      this.list.length = 0;
      var defs = (FG.level && FG.level.enemyDefs) || [];
      for (var i = 0; i < defs.length; i++) {
        var e = makeEnemy(defs[i]);
        if (e) this.list.push(e);
      }
      for (var b = 0; b < bossList.length; b++) bossList[b].reset();
      this.boss = (FG.level && FG.level.bossId)
        ? (bossById[FG.level.bossId] || bossList[0] || null)
        : null;
      for (var p = 0; p < MAXP; p++) particles[p].active = false;
    },

    clearRegulares: function () {
      for (var i = 0; i < this.list.length; i++) this.list[i].dead = true;
      this.list.length = 0;
    },

    update: function (dt) {
      var list = this.list;
      for (var i = list.length - 1; i >= 0; i--) {
        var e = list[i];
        updateEnemy(e, dt);
        if (e.dead) {
          list[i] = list[list.length - 1];
          list.pop();
        }
      }
      if (this.boss) this.boss.update(dt);
      updateParticles(dt);
    },

    draw: function (ctx, cam) {
      var t = FG.engine.time;
      ctx.save();
      ctx.translate(-cam.x, -cam.y);
      var list = this.list;
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (e.x + e.w < cam.x - CULL || e.x > cam.x + VIEW_W + CULL) continue;
        if (e.type === 'lagartola') drawLagartola(ctx, e, t);
        else if (e.type === 'parrotune') drawParrotune(ctx, e, t);
        else if (e.type === 'sapdota') drawSapdota(ctx, e, t);
        else if (e.type === 'grilotola') drawGrilotola(ctx, e, t);
        else if (e.type === 'abelhota') drawAbelhota(ctx, e, t);
      }
      ctx.restore();
      if (this.boss) this.boss.draw(ctx, cam);
      drawParticles(ctx, cam);
    },
  };

  FG.enemies = enemies;
})();
