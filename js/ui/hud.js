// HUD в очилата: задачи (с отметки), залез, топлина, глас на разказвача (субтитри),
// съобщения от духовете и бели заглавни надписи (начало/край на ниво).
import * as THREE from 'three';

export class Hud {
  constructor(camera) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, fog: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), mat);
    this.mesh.position.set(0, -0.15, -0.9);
    this.mesh.renderOrder = 10001; // над затъмняването
    camera.add(this.mesh);

    this.tasks = []; // [{text, done}]
    this.carried = '';
    this.clock = '';
    this.warmth = 100;
    this.room = '';
    this.subtitle = null;
    this.messages = [];
    this.title = null;
    this.showGame = false; // задачите/топлината се показват само по време на игра
    this.dirty = true;
    this.acc = 0;
  }

  setTasks(tasks, carried) {
    const key = JSON.stringify(tasks) + carried;
    if (key !== this._tk) { this._tk = key; this.tasks = tasks; this.carried = carried; this.dirty = true; }
  }
  setClock(text) { if (text !== this.clock) { this.clock = text; this.dirty = true; } }
  setWarmth(w) { if (Math.round(w) !== Math.round(this.warmth)) this.dirty = true; this.warmth = w; }
  setRoom(code) { this.room = code; this.dirty = true; }
  setGameVisible(v) { this.showGame = v; this.dirty = true; }
  showSubtitle(text, seconds = 6) { this.subtitle = { text, life: seconds }; this.dirty = true; }
  showMessage(text, color = '#ffffff', seconds = 6) {
    this.messages.push({ text, color, life: seconds });
    if (this.messages.length > 3) this.messages.shift();
    this.dirty = true;
  }
  // бял надпис (име на ниво); seconds = Infinity → остава завинаги
  showTitle(title, sub = '', seconds = 5) { this.title = { title, sub, life: seconds }; this.dirty = true; }

  update(dt) {
    const tick = (o) => o && (o.life -= dt);
    this.messages.forEach(tick);
    tick(this.subtitle);
    tick(this.title);
    const n = this.messages.length;
    this.messages = this.messages.filter((m) => m.life > 0);
    if (n !== this.messages.length) this.dirty = true;
    if (this.subtitle && this.subtitle.life <= 0) { this.subtitle = null; this.dirty = true; }
    if (this.title && this.title.life <= 0) { this.title = null; this.dirty = true; }
    this.acc += dt;
    const fading = this.messages.some((m) => m.life < 1) || (this.title && this.title.life < 1.5) || (this.subtitle && this.subtitle.life < 1);
    if (this.dirty || (this.acc > 0.08 && fading)) { this.draw(); this.dirty = false; this.acc = 0; }
  }

  draw() {
    const g = this.ctx, W = 1024;
    g.clearRect(0, 0, W, 512);
    g.textBaseline = 'middle';

    if (this.title) {
      g.globalAlpha = Math.min(1, this.title.life / 1.5);
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.font = '700 72px Cinzel, Georgia, serif';
      g.fillText(this.title.title, W / 2, 200);
      if (this.title.sub) { g.font = '500 40px Cinzel, Georgia, serif'; g.fillText(this.title.sub, W / 2, 275); }
      g.globalAlpha = 1;
      this.tex.needsUpdate = true;
      return; // при заглавие не се показва нищо друго
    }

    if (this.showGame) {
      panel(g, 16, 10, W - 32, 98);
      let x = 36;
      g.textAlign = 'left';
      g.font = 'bold 25px sans-serif';
      for (const t of this.tasks) {
        const s = (t.done ? '✓ ' : '○ ') + t.text;
        g.fillStyle = t.done ? '#8fe08a' : '#f3e9d2';
        g.fillText(s, x, 40);
        x += g.measureText(s).width + 26;
      }
      g.font = '22px sans-serif';
      g.fillStyle = '#b9c4cf';
      g.fillText(this.carried, 36, 82);
      g.textAlign = 'right';
      g.fillStyle = '#ffcf9a';
      g.fillText(this.clock, W - 36, 82);
    }

    if (this.subtitle) {
      g.globalAlpha = Math.min(1, this.subtitle.life);
      g.font = 'italic 27px serif';
      g.textAlign = 'center';
      const lines = wrap(g, this.subtitle.text, W - 140);
      panel(g, 50, 150, W - 100, 22 + lines.length * 36);
      g.fillStyle = '#dbe8ff';
      lines.forEach((l, i) => g.fillText(l, W / 2, 170 + 18 + i * 36));
      g.globalAlpha = 1;
    }

    let y = 430;
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const m = this.messages[i];
      g.globalAlpha = Math.min(1, m.life);
      g.font = 'bold 26px sans-serif';
      const text = fit(g, m.text, W - 80);
      const w = g.measureText(text).width + 40;
      panel(g, W / 2 - w / 2, y - 22, w, 44);
      g.textAlign = 'center';
      g.fillStyle = m.color;
      g.fillText(text, W / 2, y);
      y -= 50;
    }
    g.globalAlpha = 1;

    if (this.showGame) {
      const k = Math.max(0, Math.min(1, this.warmth / 100));
      g.textAlign = 'left';
      g.font = 'bold 22px sans-serif';
      g.fillStyle = '#dfe7ee';
      g.fillText('WARMTH', 24, 488);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(140, 476, 400, 24);
      const c1 = [90, 169, 230], c2 = [255, 154, 60];
      g.fillStyle = `rgb(${c1.map((v, i) => Math.round(v + (c2[i] - v) * k)).join(',')})`;
      g.fillRect(142, 478, 396 * k, 20);
      if (this.room) {
        g.textAlign = 'right';
        g.fillStyle = '#9fb0c2';
        g.fillText('Code: ' + this.room, W - 24, 488);
      }
    }
    this.tex.needsUpdate = true;
  }
}

function panel(g, x, y, w, h) {
  g.fillStyle = 'rgba(10,14,20,0.55)';
  g.beginPath();
  g.roundRect(x, y, w, h, 16);
  g.fill();
}
function fit(g, text, maxW) {
  if (g.measureText(text).width <= maxW) return text;
  while (text.length > 3 && g.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}
function wrap(g, text, maxW) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}
