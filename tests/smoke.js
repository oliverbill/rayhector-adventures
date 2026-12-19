// Smoke headless do RayHector Adventures: mapa → 3 fases → Mugly + Kalimba → vitória.
'use strict';
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..');

function makeGradient() { return { addColorStop() {} }; }
function makeCtx() {
  const base = {
    canvas: null,
    save() {}, restore() {}, beginPath() {}, closePath() {}, clip() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    arc() {}, ellipse() {}, rect() {}, fill() {}, stroke() {},
    fillRect() {}, strokeRect() {}, clearRect() {}, fillText() {}, strokeText() {},
    translate() {}, rotate() {}, scale() {}, setTransform() {}, transform() {},
    drawImage() {}, measureText() { return { width: 10 }; },
    createLinearGradient: makeGradient, createRadialGradient: makeGradient,
    createPattern() { return {}; },
    getImageData() { return { data: new Uint8ClampedArray(4) }; },
    putImageData() {}, setLineDash() {},
  };
  return new Proxy(base, {
    get(t, k) { if (k in t) return t[k]; return undefined; },
    set(t, k, v) { t[k] = v; return true; },
  });
}
var senhaInput = {
  id: 'pularSenhaInput', value: '', maxLength: 11, inputMode: 'text',
  style: {}, focus() {}, blur() {}, addEventListener() {},
};
function makeCanvas(w, h) {
  const c = {
    width: w || 300, height: h || 150, style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: w || 960, height: h || 540 }),
    addEventListener() {},
  };
  const ctx = makeCtx();
  ctx.canvas = c;
  c.getContext = () => ctx;
  return c;
}

const listeners = {};
global.window = {
  innerWidth: 1280, innerHeight: 720,
  addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
  removeEventListener() {},
};
global.document = {
  getElementById: (id) => (id === 'game' ? gameCanvas
    : id === 'pularSenhaInput' ? senhaInput : null),
  createElement: (tag) => (tag === 'canvas' ? makeCanvas() : {}),
};
const gameCanvas = makeCanvas(960, 540);

let rafCb = null;
global.requestAnimationFrame = (cb) => { rafCb = cb; };
global.performance = global.performance || { now: () => 0 };
global.window.AudioContext = undefined;
global.window.webkitAudioContext = undefined;

function ImageStub() { this.complete = true; this.naturalWidth = 68; this.naturalHeight = 96; }
Object.defineProperty(ImageStub.prototype, 'src', { set() {} });
global.Image = ImageStub;

global.window.FG = {};
const order = [
  'assets.js', 'audio.js',
  'levelkit.js', 'forest.js', 'level1.js', 'level2.js', 'level3.js',
  'obstacles.js', 'player.js', 'companion.js',
  'crazykalimba.js', 'enemies.js', 'boss-mugly.js', 'boss-crowd.js',
  'map.js', 'engine.js', 'touch.js',
].filter((f) => fs.existsSync(path.join(DIR, f)));
for (const f of order) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  const fn = new Function('window', 'document', 'requestAnimationFrame', 'performance', 'FG', 'Image', src);
  fn(global.window, global.document, global.requestAnimationFrame, global.performance, global.window.FG, ImageStub);
}
const FG = global.window.FG;
if (!FG || !FG.engine || !FG.player || !FG.levels || !FG.enemies || !FG.audio || !FG.map) {
  console.error('FALHOU: módulos ausentes', Object.keys(FG || {}));
  process.exit(1);
}
if (FG.levels.length !== 3) throw new Error('esperava 3 fases, veio ' + FG.levels.length);
console.log('carregados: %s · fases: %d', order.join(' '), FG.levels.length);

let now = 0;
function frames(n) {
  for (let i = 0; i < n; i++) {
    now += 16.7;
    const cb = rafCb; rafCb = null;
    cb(now);
    if (!rafCb) throw new Error('loop parou de agendar rAF');
  }
}
function key(code, down) {
  const list = down ? listeners.keydown : listeners.keyup;
  for (const fn of list || []) fn({ code, preventDefault() {} });
}
function tap(code, framesHeld) {
  key(code, true); frames(framesHeld || 2); key(code, false);
}

// ---------- 1. abre no mapa ----------
frames(20);
if (FG.engine.state !== 'map') throw new Error('estado inicial != map: ' + FG.engine.state);
// no começo da trilha o ninho ainda não foi selecionado: ESPAÇO não entra
tap('Space', 3); frames(5);
if (FG.engine.state !== 'map') throw new Error('mapa sumiu sem selecionar a fase: ' + FG.engine.state);

// ---------- 2. entra na fase 1; Murph já está lá ----------
FG.engine.enterLevel(0);
frames(8);
if (FG.engine.state !== 'playing') throw new Error('enterLevel não jogou: ' + FG.engine.state);
if (FG.level.id !== 'ninho') throw new Error('fase 1 id ' + FG.level.id);
if (!FG.companion || !FG.companion.active) throw new Error('MurphOliver não nasceu na fase 1');
if (FG.enemies.boss) throw new Error('fase 1 não devia ter chefão');

key('ArrowRight', true);
for (let burst = 0; burst < 6; burst++) {
  frames(30);
  tap('Space', 3); frames(6); tap('Space', 3);
  tap('KeyX', 3);
}
key('ArrowRight', false);
frames(10);
console.log('fase 1 passeio: x=%s hp=%s lumis=%s murph=%s',
  Math.round(FG.player.x), FG.player.hp, FG.engine.lumis, FG.companion.active);

// goal da casa da chegada
const g1 = FG.level.goal;
FG.player.x = g1.x + 10; FG.player.y = g1.y + 10; FG.player.vy = 0;
frames(4);
if (FG.engine.state !== 'fase') throw new Error('goal da fase 1 não completou: ' + FG.engine.state);
tap('Space', 2);
frames(4);
if (FG.engine.state !== 'map') throw new Error('não voltou ao mapa: ' + FG.engine.state);
if (FG.engine.mapUnlocked < 1) throw new Error('nó 2 não desbloqueou: ' + FG.engine.mapUnlocked);
console.log('fase 1 completa → mapa, unlocked=%d', FG.engine.mapUnlocked);

// ---------- 3. fase 2, mesmo cenário, outro elenco ----------
FG.engine.enterLevel(1);
frames(8);
if (FG.level.id !== 'vagalume') throw new Error('fase 2 id ' + FG.level.id);
if (!FG.companion.active) throw new Error('Murph sumiu na fase 2');
if (FG.level.W !== FG.levels[0].W) throw new Error('duração (W) diferente entre fases');
const g2 = FG.level.goal;
FG.player.x = g2.x + 10; FG.player.y = g2.y + 10; FG.player.vy = 0;
frames(4);
if (FG.engine.state !== 'fase') throw new Error('goal da fase 2 não completou: ' + FG.engine.state);
tap('Space', 2);
frames(4);
if (FG.engine.mapUnlocked < 2) throw new Error('nó 3 não desbloqueou');
console.log('fase 2 completa → mapa, unlocked=%d', FG.engine.mapUnlocked);

// ---------- 4. fase 3, Mugly + Crazy Kalimba ----------
FG.engine.enterLevel(2);
frames(8);
if (FG.level.id !== 'colina') throw new Error('fase 3 id ' + FG.level.id);
if (FG.level.bossId !== 'mugly') throw new Error('fase 3 sem mugly');
if (FG.level.goal) throw new Error('fase 3 não devia ter goal');

FG.player.x = FG.level.bossTriggerX + 40;
FG.player.y = 60;
FG.player.vy = 0;
for (let k = 0; k < 90; k++) { FG.player.hp = FG.player.maxHp; frames(1); }

const boss = FG.enemies.boss;
if (!boss) throw new Error('Mugly não publicou em FG.enemies.boss');
if (boss.id !== 'mugly') throw new Error('chefão errado: ' + boss.id);
if (!boss.started) throw new Error('Mugly não disparou na arena');
if (!FG.crowd) throw new Error('plateia do chefão não carregou');
if (FG.crowd.count() !== 30) throw new Error('esperava 30 torcedores, veio ' + FG.crowd.count());
FG.player.invuln = 0;
FG.player.hurt(1, FG.player.x + 80);
frames(2);
if (!FG.crowd.cheering()) throw new Error('plateia não comemorou o dano no jogador');
console.log('plateia: 30 torcedores, comemoração no dano ok');
frames(90);
if (!boss.active) throw new Error('Mugly não ficou ativo após a intro');

const aj = FG.kalimba;
if (!aj) throw new Error('Crazy Kalimba não carregou');
if (!aj.disponivel()) throw new Error('Kalimba indisponível na luta');
if (!aj.podeComandar()) throw new Error('Kalimba não pôde ser comandada');
const hpAntes = boss.hp;
tap('KeyB', 2);
frames(330);
if (boss.hp !== hpAntes - 1) {
  throw new Error('soco da Kalimba não tirou 1 de hp: ' + hpAntes + ' -> ' + boss.hp);
}
if (aj.mode !== 'fora') throw new Error('Kalimba não saiu de cena: ' + aj.mode);
if (!(aj.restTimer > 0)) throw new Error('recarga da Kalimba não armou');
console.log('kalimba: soco ok (hp %d -> %d), recarga %ss', hpAntes, boss.hp, aj.restTimer.toFixed(1));

while (boss.hp > 0) boss.takeHit();
frames(180);
if (FG.engine.state !== 'victory') throw new Error('matar o Mugly não venceu: ' + FG.engine.state);
console.log('vitória após o Mugly');

console.log('SMOKE OK');
