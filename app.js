/**
 * Quadtree Swarm — Spatial Partitioning vs. Brute-Force O(N^2)
 * Zero-dependency ES6 implementation with Canvas 2D + Web Audio API.
 */

// ============================================================================
// 1. Spatial Geometry & Quadtree Data Structure
// ============================================================================

class Rectangle {
  constructor(x, y, w, h) {
    // Center-based AABB: (x, y) is center, (w, h) are half-widths
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
  }

  contains(point) {
    return (
      point.x >= this.x - this.w &&
      point.x <= this.x + this.w &&
      point.y >= this.y - this.h &&
      point.y <= this.y + this.h
    );
  }

  intersects(range) {
    return !(
      range.x - range.w > this.x + this.w ||
      range.x + range.w < this.x - this.w ||
      range.y - range.h > this.y + this.h ||
      range.y + range.h < this.y - this.h
    );
  }
}

class Circle {
  constructor(x, y, r) {
    this.x = x;
    this.y = y;
    this.r = r;
    this.rSquared = r * r;
  }

  setRadius(r) {
    this.r = r;
    this.rSquared = r * r;
  }

  contains(point) {
    const dx = point.x - this.x;
    const dy = point.y - this.y;
    return dx * dx + dy * dy <= this.rSquared;
  }

  intersects(rect) {
    const xDist = Math.abs(rect.x - this.x);
    const yDist = Math.abs(rect.y - this.y);

    const edges = (xDist - rect.w) ** 2 + (yDist - rect.h) ** 2;

    if (xDist > rect.w + this.r || yDist > rect.h + this.r) {
      return false;
    }
    if (xDist <= rect.w || yDist <= rect.h) {
      return true;
    }
    return edges <= this.rSquared;
  }
}

class Quadtree {
  constructor(boundary, capacity = 4, depth = 0, maxDepth = 10) {
    this.boundary = boundary;
    this.capacity = capacity;
    this.depth = depth;
    this.maxDepth = maxDepth;
    this.points = [];
    this.divided = false;
    this.northeast = null;
    this.northwest = null;
    this.southeast = null;
    this.southwest = null;
  }

  subdivide() {
    const { x, y, w, h } = this.boundary;
    const hw = w * 0.5;
    const hh = h * 0.5;
    const nextDepth = this.depth + 1;

    this.northeast = new Quadtree(new Rectangle(x + hw, y - hh, hw, hh), this.capacity, nextDepth, this.maxDepth);
    this.northwest = new Quadtree(new Rectangle(x - hw, y - hh, hw, hh), this.capacity, nextDepth, this.maxDepth);
    this.southeast = new Quadtree(new Rectangle(x + hw, y + hh, hw, hh), this.capacity, nextDepth, this.maxDepth);
    this.southwest = new Quadtree(new Rectangle(x - hw, y + hh, hw, hh), this.capacity, nextDepth, this.maxDepth);

    this.divided = true;
  }

  insert(point) {
    if (!this.boundary.contains(point)) {
      return false;
    }

    if (this.points.length < this.capacity || this.depth >= this.maxDepth) {
      this.points.push(point);
      return true;
    }

    if (!this.divided) {
      this.subdivide();
    }

    return (
      this.northeast.insert(point) ||
      this.northwest.insert(point) ||
      this.southeast.insert(point) ||
      this.southwest.insert(point)
    );
  }

  query(range, found = []) {
    if (!range.intersects(this.boundary)) {
      return found;
    }

    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      if (range.contains(p)) {
        found.push(p);
      }
    }

    if (this.divided) {
      this.northwest.query(range, found);
      this.northeast.query(range, found);
      this.southwest.query(range, found);
      this.southeast.query(range, found);
    }

    return found;
  }

  getStats(stats = { nodes: 0, maxDepth: 0 }) {
    stats.nodes += 1;
    if (this.depth > stats.maxDepth) {
      stats.maxDepth = this.depth;
    }
    if (this.divided) {
      this.northwest.getStats(stats);
      this.northeast.getStats(stats);
      this.southwest.getStats(stats);
      this.southeast.getStats(stats);
    }
    return stats;
  }

  draw(ctx) {
    const { x, y, w, h } = this.boundary;
    const alpha = Math.max(0.08, 0.34 - this.depth * 0.032);
    ctx.strokeStyle = `rgba(45, 212, 191, ${alpha.toFixed(3)})`;
    ctx.lineWidth = this.depth === 0 ? 1.5 : 1;
    ctx.strokeRect(x - w, y - h, w * 2, h * 2);

    if (this.divided) {
      this.northwest.draw(ctx);
      this.northeast.draw(ctx);
      this.southwest.draw(ctx);
      this.southeast.draw(ctx);
    }
  }
}

// ============================================================================
// 2. Web Audio Synthesizer (Zero External Assets)
// ============================================================================

class AbyssAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastCollisionTone = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playSonarPing(hits = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const baseFreq = 440 + Math.min(hits, 40) * 11;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.42);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  playCollisionSpark() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const nowMs = performance.now();
    if (nowMs - this.lastCollisionTone < 85) return;
    this.lastCollisionTone = nowMs;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760 + Math.random() * 320, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);

    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playUiTick(pitch = 620) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }
}

// ============================================================================
// 3. Swarm Entity & Visual Effects
// ============================================================================

class SwarmEntity {
  constructor(id, x, y) {
    this.id = id;
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.7 + Math.random() * 1.5;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius = 3.2 + Math.random() * 2.1;
    this.colliding = false;
    this.highlighted = false;
    this.pulseGlow = 0;
  }

  update(width, height, timeScale = 1) {
    // Gentle abyssal current drift
    this.vx += (Math.random() - 0.5) * 0.05 * timeScale;
    this.vy += (Math.random() - 0.5) * 0.05 * timeScale;

    // Speed clamp
    const maxSpeed = 2.8;
    const speedSq = this.vx * this.vx + this.vy * this.vy;
    if (speedSq > maxSpeed * maxSpeed) {
      const inv = maxSpeed / Math.sqrt(speedSq);
      this.vx *= inv;
      this.vy *= inv;
    }

    this.x += this.vx * timeScale;
    this.y += this.vy * timeScale;

    // Elastic boundary bounce
    const pad = this.radius + 2;
    if (this.x < pad) {
      this.x = pad;
      this.vx = Math.abs(this.vx);
    } else if (this.x > width - pad) {
      this.x = width - pad;
      this.vx = -Math.abs(this.vx);
    }

    if (this.y < pad) {
      this.y = pad;
      this.vy = Math.abs(this.vy);
    } else if (this.y > height - pad) {
      this.y = height - pad;
      this.vy = -Math.abs(this.vy);
    }

    if (this.pulseGlow > 0) {
      this.pulseGlow = Math.max(0, this.pulseGlow - 0.03 * timeScale);
    }
  }
}

// ============================================================================
// 4. Main Game Controller
// ============================================================================

const canvas = document.getElementById('swarm-canvas');
const ctx = canvas.getContext('2d');
const audio = new AbyssAudio();

// HUD & Controls
const hudMode = document.getElementById('hud-mode');
const hudChecks = document.getElementById('hud-checks');
const hudBrute = document.getElementById('hud-brute');
const hudSavings = document.getElementById('hud-savings');
const hudHits = document.getElementById('hud-hits');
const hudFps = document.getElementById('hud-fps');
const simStatusPill = document.getElementById('sim-status-pill');
const treeStatsPill = document.getElementById('tree-stats-pill');

const sliderCount = document.getElementById('slider-count');
const labelCount = document.getElementById('label-count');
const selectCapacity = document.getElementById('select-capacity');
const sliderRadius = document.getElementById('slider-radius');
const labelRadius = document.getElementById('label-radius');

const btnModeQuadtree = document.getElementById('btn-mode-quadtree');
const btnModeBruteforce = document.getElementById('btn-mode-bruteforce');
const btnGrid = document.getElementById('btn-grid');
const gridBadge = document.getElementById('grid-badge');
const btnReset = document.getElementById('btn-reset');
const btnAutoSolve = document.getElementById('btn-autosolve');
const btnStep = document.getElementById('btn-step');
const btnMute = document.getElementById('btn-mute');
const presetButtons = document.querySelectorAll('.preset-btn');

const state = {
  width: 800,
  height: 600,
  dpr: Math.min(window.devicePixelRatio || 1, 2),
  entityCount: 300,
  capacity: 4,
  mode: 'quadtree', // 'quadtree' | 'bruteforce'
  showGrid: true,
  paused: false,
  autoSolve: false,
  autoPhase: 0,
  autoPulseTimer: 0,
  entities: [],
  quadtree: null,
  sonar: new Circle(400, 300, 95),
  draggingSonar: false,
  shockwaves: [],
  keysHeld: new Set(),
  lastFrameTime: performance.now(),
  fpsSmoothed: 60,
  telemetry: {
    checks: 0,
    bruteChecks: 0,
    sonarHits: 0,
    nodes: 0,
    maxDepth: 0,
  },
};

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  state.width = Math.max(300, Math.floor(rect.width));
  state.height = Math.max(300, Math.floor(rect.height));
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = state.width * state.dpr;
  canvas.height = state.height * state.dpr;
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

  state.sonar.x = Math.min(Math.max(state.sonar.x, 20), state.width - 20);
  state.sonar.y = Math.min(Math.max(state.sonar.y, 20), state.height - 20);
}

function spawnSwarm(count = state.entityCount) {
  state.entityCount = count;
  state.entities = [];
  for (let i = 0; i < count; i++) {
    const x = 24 + Math.random() * Math.max(10, state.width - 48);
    const y = 24 + Math.random() * Math.max(10, state.height - 48);
    state.entities.push(new SwarmEntity(i, x, y));
  }
}

function adjustEntityCount(targetCount) {
  state.entityCount = targetCount;
  const current = state.entities.length;
  if (targetCount > current) {
    for (let i = current; i < targetCount; i++) {
      const x = 24 + Math.random() * Math.max(10, state.width - 48);
      const y = 24 + Math.random() * Math.max(10, state.height - 48);
      state.entities.push(new SwarmEntity(i, x, y));
    }
  } else if (targetCount < current) {
    state.entities.length = targetCount;
  }
  labelCount.textContent = String(targetCount);
  sliderCount.value = String(targetCount);
}

function triggerSonarPulse(x = state.sonar.x, y = state.sonar.y) {
  const pulseRange = new Circle(x, y, state.sonar.r);
  const hits = state.quadtree ? state.quadtree.query(pulseRange) : [];

  for (let i = 0; i < hits.length; i++) {
    const e = hits[i];
    const dx = e.x - x;
    const dy = e.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    const force = (1 - Math.min(dist / state.sonar.r, 1)) * 2.6 + 0.6;
    e.vx += (dx / dist) * force;
    e.vy += (dy / dist) * force;
    e.pulseGlow = 1;
  }

  state.shockwaves.push({
    x,
    y,
    r: 12,
    maxR: state.sonar.r * 1.28,
    alpha: 0.9,
  });

  audio.playSonarPing(hits.length);
}

function resolveCollision(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.radius + b.radius;
  const distSq = dx * dx + dy * dy;

  if (distSq < minDist * minDist) {
    a.colliding = true;
    b.colliding = true;

    const dist = Math.sqrt(distSq) || 0.01;
    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = (minDist - dist) * 0.5;

    a.x -= nx * overlap;
    a.y -= ny * overlap;
    b.x += nx * overlap;
    b.y += ny * overlap;

    // Gentle elastic impulse
    const dvx = a.vx - b.vx;
    const dvy = a.vy - b.vy;
    const relVel = dvx * nx + dvy * ny;
    if (relVel > 0) {
      const impulse = relVel * 0.85;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
    }
    return true;
  }
  return false;
}

function stepSimulation() {
  const entities = state.entities;
  const n = entities.length;

  // 1. Keyboard Sonar Navigation
  const moveSpeed = 5.5;
  if (state.keysHeld.has('ArrowLeft') || state.keysHeld.has('KeyA')) state.sonar.x -= moveSpeed;
  if (state.keysHeld.has('ArrowRight') || state.keysHeld.has('KeyD')) state.sonar.x += moveSpeed;
  if (state.keysHeld.has('ArrowUp') || state.keysHeld.has('KeyW')) state.sonar.y -= moveSpeed;
  if (state.keysHeld.has('ArrowDown') || state.keysHeld.has('KeyS')) state.sonar.y += moveSpeed;

  // Auto-Solve autonomous Lissajous sweep
  if (state.autoSolve) {
    state.autoPhase += 0.018;
    state.sonar.x = state.width * 0.5 + Math.sin(state.autoPhase * 1.3) * (state.width * 0.34);
    state.sonar.y = state.height * 0.5 + Math.cos(state.autoPhase * 0.9) * (state.height * 0.32);

    state.autoPulseTimer += 1;
    if (state.autoPulseTimer >= 75) {
      state.autoPulseTimer = 0;
      triggerSonarPulse(state.sonar.x, state.sonar.y);
    }
  }

  state.sonar.x = Math.min(Math.max(state.sonar.x, 12), state.width - 12);
  state.sonar.y = Math.min(Math.max(state.sonar.y, 12), state.height - 12);

  // 2. Move Entities & Reset Flags
  for (let i = 0; i < n; i++) {
    const e = entities[i];
    e.update(state.width, state.height, 1);
    e.colliding = false;
    e.highlighted = false;
  }

  // 3. Build Quadtree every frame
  const boundary = new Rectangle(state.width * 0.5, state.height * 0.5, state.width * 0.5, state.height * 0.5);
  const qt = new Quadtree(boundary, state.capacity);
  for (let i = 0; i < n; i++) {
    qt.insert(entities[i]);
  }
  state.quadtree = qt;

  // 4. Collision Detection (Quadtree vs Brute-Force O(N^2))
  let checks = 0;
  let anyCollision = false;

  if (state.mode === 'quadtree') {
    const queryBox = new Rectangle(0, 0, 12, 12);
    for (let i = 0; i < n; i++) {
      const a = entities[i];
      queryBox.x = a.x;
      queryBox.y = a.y;
      queryBox.w = a.radius * 2 + 2;
      queryBox.h = a.radius * 2 + 2;

      const neighbors = qt.query(queryBox);
      for (let j = 0; j < neighbors.length; j++) {
        const b = neighbors[j];
        if (b.id <= a.id) continue; // Check each pair at most once
        checks += 1;
        if (resolveCollision(a, b)) {
          anyCollision = true;
        }
      }
    }
  } else {
    // True O(N^2) Brute-Force all-pairs check
    for (let i = 0; i < n; i++) {
      const a = entities[i];
      for (let j = i + 1; j < n; j++) {
        checks += 1;
        if (resolveCollision(a, entities[j])) {
          anyCollision = true;
        }
      }
    }
  }

  if (anyCollision && Math.random() < 0.08) {
    audio.playCollisionSpark();
  }

  // 5. Sonar Query Ring Range Lookup via Quadtree
  const sonarHits = qt.query(state.sonar);
  for (let i = 0; i < sonarHits.length; i++) {
    sonarHits[i].highlighted = true;
  }

  // 6. Update Shockwaves
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.r += (sw.maxR - sw.r) * 0.14 + 2.5;
    sw.alpha -= 0.032;
    if (sw.alpha <= 0 || sw.r >= sw.maxR) {
      state.shockwaves.splice(i, 1);
    }
  }

  // 7. Update Telemetry
  const stats = qt.getStats();
  state.telemetry.checks = checks;
  state.telemetry.bruteChecks = (n * (n - 1)) / 2;
  state.telemetry.sonarHits = sonarHits.length;
  state.telemetry.nodes = stats.nodes;
  state.telemetry.maxDepth = stats.maxDepth;
}

function renderScene() {
  const { width, height, entities, quadtree, sonar, showGrid, shockwaves } = state;

  // Deep Abyss Clear
  ctx.fillStyle = '#02050d';
  ctx.fillRect(0, 0, width, height);

  // Subtle background sonar glow
  const bgGlow = ctx.createRadialGradient(sonar.x, sonar.y, 4, sonar.x, sonar.y, sonar.r * 1.45);
  bgGlow.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  bgGlow.addColorStop(0.6, 'rgba(45, 212, 191, 0.04)');
  bgGlow.addColorStop(1, 'rgba(2, 5, 13, 0)');
  ctx.fillStyle = bgGlow;
  ctx.beginPath();
  ctx.arc(sonar.x, sonar.y, sonar.r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Quadtree Subdivision Grid
  if (showGrid && quadtree) {
    quadtree.draw(ctx);
  }

  // Sonar Shockwaves
  for (let i = 0; i < shockwaves.length; i++) {
    const sw = shockwaves[i];
    ctx.strokeStyle = `rgba(56, 189, 248, ${sw.alpha.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw Swarm Entities
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];

    // Tether line to Sonar center for highlighted entities
    if (e.highlighted) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sonar.x, sonar.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
    }

    // Velocity tail
    ctx.strokeStyle = e.highlighted
      ? 'rgba(56, 189, 248, 0.55)'
      : 'rgba(45, 212, 191, 0.3)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x - e.vx * 3.4, e.y - e.vy * 3.4);
    ctx.stroke();

    // Organism core
    let fill = '#2dd4bf';
    if (e.colliding) {
      fill = '#fcd34d';
    } else if (e.highlighted) {
      fill = '#38bdf8';
    }

    if (e.highlighted || e.colliding || e.pulseGlow > 0.05) {
      ctx.fillStyle = e.colliding
        ? 'rgba(252, 211, 77, 0.25)'
        : 'rgba(56, 189, 248, 0.26)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * (2.1 + e.pulseGlow), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sonar Query Ring
  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(sonar.x, sonar.y, sonar.r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sonar.x, sonar.y, sonar.r + 5, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair reticle
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
  ctx.beginPath();
  ctx.moveTo(sonar.x - 8, sonar.y);
  ctx.lineTo(sonar.x + 8, sonar.y);
  ctx.moveTo(sonar.x, sonar.y - 8);
  ctx.lineTo(sonar.x, sonar.y + 8);
  ctx.stroke();
  ctx.restore();
}

function updateHud() {
  const { checks, bruteChecks, sonarHits, nodes, maxDepth } = state.telemetry;
  hudMode.textContent = state.mode === 'quadtree' ? 'QUADTREE' : 'BRUTE-FORCE';
  hudMode.className = state.mode === 'quadtree'
    ? 'text-teal-300 font-semibold'
    : 'text-amber-300 font-semibold';

  hudChecks.textContent = checks.toLocaleString();
  hudBrute.textContent = bruteChecks.toLocaleString();

  const savingsPct = bruteChecks > 0
    ? Math.max(0, ((bruteChecks - checks) / bruteChecks) * 100)
    : 0;
  hudSavings.textContent = state.mode === 'quadtree' ? `${savingsPct.toFixed(1)}%` : '0.0%';

  hudHits.textContent = String(sonarHits);
  hudFps.textContent = String(Math.round(state.fpsSmoothed));
  treeStatsPill.textContent = `Nodes: ${nodes} · Depth: ${maxDepth}`;

  if (state.paused) {
    simStatusPill.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> PAUSED (STEP)';
  } else if (state.autoSolve) {
    simStatusPill.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse"></span> AUTO-SWEEP';
  } else {
    simStatusPill.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse"></span> LIVE SWARM';
  }
}

function loop(now) {
  const dt = Math.max(1, now - state.lastFrameTime);
  state.lastFrameTime = now;
  const instantFps = 1000 / dt;
  state.fpsSmoothed = state.fpsSmoothed * 0.9 + instantFps * 0.1;

  if (!state.paused) {
    stepSimulation();
  }
  renderScene();
  updateHud();

  requestAnimationFrame(loop);
}

// ============================================================================
// 5. Event Listeners (Mouse, Touch, Keyboard, UI Controls)
// ============================================================================

function getCanvasCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.focus();
  const pos = getCanvasCoords(e.clientX, e.clientY);
  state.sonar.x = pos.x;
  state.sonar.y = pos.y;
  state.draggingSonar = true;
  canvas.setPointerCapture(e.pointerId);
  triggerSonarPulse(pos.x, pos.y);
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.draggingSonar) return;
  const pos = getCanvasCoords(e.clientX, e.clientY);
  state.sonar.x = pos.x;
  state.sonar.y = pos.y;
});

canvas.addEventListener('pointerup', (e) => {
  state.draggingSonar = false;
  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 10 : -10;
  const nextR = Math.min(220, Math.max(40, state.sonar.r + delta));
  state.sonar.setRadius(nextR);
  sliderRadius.value = String(nextR);
  labelRadius.textContent = `${nextR}px`;
}, { passive: false });

function setMode(mode) {
  state.mode = mode;
  btnModeQuadtree.classList.toggle('active', mode === 'quadtree');
  btnModeBruteforce.classList.toggle('active', mode === 'bruteforce');
  audio.playUiTick(mode === 'quadtree' ? 680 : 420);
}

btnModeQuadtree.addEventListener('click', () => setMode('quadtree'));
btnModeBruteforce.addEventListener('click', () => setMode('bruteforce'));

sliderCount.addEventListener('input', (e) => {
  adjustEntityCount(Number(e.target.value));
});

presetButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const count = Number(btn.dataset.count);
    adjustEntityCount(count);
    audio.playUiTick(560);
  });
});

selectCapacity.addEventListener('change', (e) => {
  state.capacity = Number(e.target.value);
  audio.playUiTick(600);
});

sliderRadius.addEventListener('input', (e) => {
  const r = Number(e.target.value);
  state.sonar.setRadius(r);
  labelRadius.textContent = `${r}px`;
});

function toggleGrid() {
  state.showGrid = !state.showGrid;
  btnGrid.setAttribute('aria-pressed', String(state.showGrid));
  btnGrid.classList.toggle('active-toggle', state.showGrid);
  gridBadge.textContent = state.showGrid ? 'ON (G)' : 'OFF (G)';
  audio.playUiTick(state.showGrid ? 660 : 440);
}

btnGrid.addEventListener('click', toggleGrid);

function resetSwarm() {
  state.paused = false;
  state.sonar.x = state.width * 0.5;
  state.sonar.y = state.height * 0.5;
  state.shockwaves = [];
  spawnSwarm(state.entityCount);
  stepSimulation();
  audio.playSonarPing(12);
}

btnReset.addEventListener('click', resetSwarm);

function toggleAutoSolve() {
  state.autoSolve = !state.autoSolve;
  if (state.autoSolve) state.paused = false;
  btnAutoSolve.setAttribute('aria-pressed', String(state.autoSolve));
  btnAutoSolve.classList.toggle('active-toggle', state.autoSolve);
  audio.playUiTick(state.autoSolve ? 740 : 500);
}

btnAutoSolve.addEventListener('click', toggleAutoSolve);

function stepOnce() {
  state.paused = true;
  state.autoSolve = false;
  btnAutoSolve.setAttribute('aria-pressed', 'false');
  btnAutoSolve.classList.remove('active-toggle');
  stepSimulation();
  renderScene();
  updateHud();
  audio.playUiTick(540);
}

btnStep.addEventListener('click', stepOnce);

function toggleMute() {
  audio.muted = !audio.muted;
  btnMute.setAttribute('aria-pressed', String(audio.muted));
  btnMute.textContent = audio.muted ? '🔇 Muted' : '🔊 Sound On';
  if (!audio.muted) audio.playUiTick(640);
}

btnMute.addEventListener('click', toggleMute);

window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;

  state.keysHeld.add(e.code);

  switch (e.code) {
    case 'Space':
      e.preventDefault();
      triggerSonarPulse(state.sonar.x, state.sonar.y);
      break;
    case 'KeyG':
      toggleGrid();
      break;
    case 'KeyR':
      resetSwarm();
      break;
    case 'KeyA':
      if (!e.ctrlKey && !e.metaKey) toggleAutoSolve();
      break;
    case 'KeyS':
      if (!e.ctrlKey && !e.metaKey) stepOnce();
      break;
    case 'KeyP':
      state.paused = !state.paused;
      audio.playUiTick(state.paused ? 400 : 660);
      break;
    case 'KeyM':
      toggleMute();
      break;
    case 'KeyC':
      setMode(state.mode === 'quadtree' ? 'bruteforce' : 'quadtree');
      break;
    case 'BracketLeft': {
      const r = Math.max(40, state.sonar.r - 10);
      state.sonar.setRadius(r);
      sliderRadius.value = String(r);
      labelRadius.textContent = `${r}px`;
      break;
    }
    case 'BracketRight': {
      const r = Math.min(220, state.sonar.r + 10);
      state.sonar.setRadius(r);
      sliderRadius.value = String(r);
      labelRadius.textContent = `${r}px`;
      break;
    }
    default:
      break;
  }
});

window.addEventListener('keyup', (e) => {
  state.keysHeld.delete(e.code);
});

window.addEventListener('resize', resizeCanvas);

// Initialize
resizeCanvas();
spawnSwarm(state.entityCount);
stepSimulation();
requestAnimationFrame(loop);
