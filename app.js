/*
  Ring Control Lab - first working version
  ----------------------------------------
  No libraries. Open index.html in a browser, or deploy to GitHub Pages.

  What this simulates:
    - gyro-rate style virtual cursor (mouse delta -> target position -> smoothing)
    - dead zone, smoothing, still detection
    - three ring touch zones (click / right click / drag)
    - mode switching and device switching
    - simple gesture templates classified with DTW
*/

// ---------- elements ----------
const screenCanvas = document.getElementById("screen");
const sctx = screenCanvas.getContext("2d");
const ringCanvas = document.getElementById("ring");
const rctx = ringCanvas.getContext("2d");
const gestureCanvas = document.getElementById("gesture");
const gctx = gestureCanvas.getContext("2d");

const modePill = document.getElementById("mode-pill");
const devicePill = document.getElementById("device-pill");
const posLabel = document.getElementById("pos-label");
const stateLabel = document.getElementById("state-label");
const clicksLabel = document.getElementById("clicks-label");
const scoreLabel = document.getElementById("score-label");
const speedLabel = document.getElementById("speed-label");
const gainInput = document.getElementById("gain");
const gainLabel = document.getElementById("gain-label");
const modeBtn = document.getElementById("mode-btn");
const logBox = document.getElementById("log");
const recordBtn = document.getElementById("record-btn");
const classifyBtn = document.getElementById("classify-btn");
const clearBtn = document.getElementById("clear-btn");
const resultBox = document.getElementById("result");
const templateCount = document.getElementById("template-count");

// ---------- state ----------
const state = {
  mode: "air",
  device: "Windows",
  gain: parseFloat(gainInput.value),

  cursor: { x: screenCanvas.width / 2, y: screenCanvas.height / 2 },
  target: { x: screenCanvas.width / 2, y: screenCanvas.height / 2 },
  speed: 0,
  precision: false,
  trail: [],
  ripples: [],
  lastMove: 0,
  lastEvent: performance.now(),

  clicks: 0,
  score: 0,
  dragging: false,
  dragStart: null,
  scroll: 0,
  contextMenuUntil: 0,

  ringRotation: 0,
  activeZone: null,

  targets: [
    { x: 170, y: 140, r: 26, label: "A", flashUntil: 0 },
    { x: 450, y: 260, r: 26, label: "B", flashUntil: 0 },
    { x: 720, y: 140, r: 26, label: "C", flashUntil: 0 },
    { x: 720, y: 385, r: 26, label: "D", flashUntil: 0 },
  ],

  templates: [],
  templateIndex: 0,
  recording: false,
  drawing: false,
  currentPath: [],
  lastPath: [],
};

// ---------- helpers ----------
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function log(text) {
  const line = document.createElement("div");
  const t = new Date().toLocaleTimeString([], { hour12: false });
  line.textContent = `[${t}] ${text}`;
  logBox.prepend(line);
}

function vibrate(pattern) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

function updateStats() {
  posLabel.textContent = `x: ${Math.round(state.cursor.x)} · y: ${Math.round(state.cursor.y)}`;
  speedLabel.textContent = `${Math.round(state.speed)} px/s`;
  clicksLabel.textContent = `Clicks: ${state.clicks}`;
  scoreLabel.textContent = `Hits: ${state.score}`;
}

function addRipple(x, y, color, kind) {
  state.ripples.push({ x, y, color, kind, born: performance.now() });
}

// ---------- air mouse input ----------
const captureBtn = document.getElementById("capture-btn");
const captureHint = document.getElementById("capture-hint");

let lastClient = null;

function updateGain(value) {
  state.gain = clamp(parseFloat(value), 0.4, 2.4);
  gainInput.value = state.gain;
  gainLabel.textContent = `${state.gain.toFixed(1)}×`;
  document.querySelectorAll(".preset").forEach((btn) => {
    btn.classList.toggle("active", Math.abs(parseFloat(btn.dataset.gain) - state.gain) < 0.01);
  });
}

function applyMotion(dx, dy) {
  const g = state.gain * (state.precision ? 0.45 : 1);
  state.target.x = clamp(state.target.x + dx * g, 0, screenCanvas.width);
  state.target.y = clamp(state.target.y + dy * g, 0, screenCanvas.height);

  const now = performance.now();
  const dt = Math.max(8, now - state.lastEvent);
  const speed = (Math.hypot(dx, dy) / dt) * 1000 * g;
  state.speed = state.speed * 0.75 + clamp(speed, 0, 4000) * 0.25;
  state.lastEvent = now;
  state.lastMove = now;
  state.ringRotation += dx * 0.0022 * g;
}

screenCanvas.addEventListener("mousemove", (e) => {
  if (state.mode !== "air") return;

  const rect = screenCanvas.getBoundingClientRect();
  const scaleX = screenCanvas.width / rect.width;
  const scaleY = screenCanvas.height / rect.height;

  let dx = e.movementX;
  let dy = e.movementY;

  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    if (!lastClient) lastClient = { x: e.clientX, y: e.clientY };
    dx = e.clientX - lastClient.x;
    dy = e.clientY - lastClient.y;
  }
  lastClient = { x: e.clientX, y: e.clientY };

  dx *= scaleX;
  dy *= scaleY;

  // dead zone: ignore sub-pixel jitter so a resting hand cannot drift
  if (Math.abs(dx) + Math.abs(dy) < 0.35) return;

  applyMotion(dx, dy);
});

screenCanvas.addEventListener("pointerenter", () => {
  if (state.mode === "air" && !document.pointerLockElement) screenCanvas.style.cursor = "none";
});

screenCanvas.addEventListener("pointerleave", () => {
  if (!document.pointerLockElement) screenCanvas.style.cursor = "";
});

captureBtn.addEventListener("click", () => {
  if (document.pointerLockElement === screenCanvas) {
    document.exitPointerLock();
    return;
  }
  const lock = screenCanvas.requestPointerLock();
  if (lock && lock.catch) {
    lock.catch(() => {
      captureHint.textContent = "Pointer capture was blocked by the browser";
    });
  }
});

document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === screenCanvas;
  captureBtn.classList.toggle("active", locked);
  captureBtn.textContent = locked ? "Release mouse" : "Capture mouse";
  captureHint.textContent = locked
    ? "Pointer captured — move freely, press Esc to release"
    : "Move the mouse over the screen · hold Shift for precision";
});

document.querySelectorAll(".preset").forEach((btn) => {
  btn.addEventListener("click", () => updateGain(btn.dataset.gain));
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Shift") state.precision = true;
});

window.addEventListener("keyup", (e) => {
  if (e.key === "Shift") state.precision = false;
});

screenCanvas.addEventListener("wheel", (e) => {
  if (state.mode !== "air") return;
  e.preventDefault();
  state.scroll = clamp(state.scroll + e.deltaY * 0.45, -220, 220);
  addRipple(state.cursor.x, state.cursor.y, "#ffd166", "scroll");
}, { passive: false });

// clicking the screen is a shortcut for the left touch zone
screenCanvas.addEventListener("pointerdown", () => {
  if (state.mode === "air") triggerClick("left");
});

// ---------- touch zones ----------
function triggerClick(kind) {
  state.clicks++;

  let hit = null;
  for (const t of state.targets) {
    if (dist(state.cursor, t) < t.r + 14) { hit = t; break; }
  }

  if (hit) {
    hit.flashUntil = performance.now() + 450;
    state.score++;
  }

  const color = kind === "left" ? "#00e5ff" : kind === "right" ? "#ff6b6b" : "#ffd166";
  addRipple(state.cursor.x, state.cursor.y, color, kind);

  if (kind === "right") state.contextMenuUntil = performance.now() + 900;

  vibrate(kind === "left" ? 18 : kind === "right" ? [12, 25, 12] : [25, 30, 25]);
  updateStats();
}

document.querySelectorAll(".zone").forEach((btn) => {
  const zone = btn.dataset.zone;

  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    state.activeZone = zone;
    btn.classList.add("active");

    if (zone === "drag") {
      state.dragging = true;
      state.dragStart = { x: state.cursor.x, y: state.cursor.y };
      state.contextMenuUntil = 0;
    } else {
      triggerClick(zone);
    }
  });

  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => {
    btn.addEventListener(ev, () => {
      if (state.activeZone === zone) state.activeZone = null;
      btn.classList.remove("active");

      if (zone === "drag" && state.dragging) {
        state.dragging = false;
        addRipple(state.cursor.x, state.cursor.y, "#ffd166", "drag-end");
      }
    });
  });
});

// ---------- mode / gain ----------
modeBtn.addEventListener("click", () => {
  state.mode = state.mode === "air" ? "gesture" : "air";
  state.target.x = state.cursor.x;
  state.target.y = state.cursor.y;
  if (state.mode === "gesture" && document.pointerLockElement === screenCanvas) {
    document.exitPointerLock();
  }
  const label = state.mode === "air" ? "Air Mouse" : "Gesture";
  modePill.textContent = `Mode: ${label}`;
  modeBtn.textContent = state.mode === "air" ? "Switch to Gesture" : "Switch to Air Mouse";
  screenCanvas.style.opacity = state.mode === "air" ? "1" : ".35";
  stateLabel.textContent = state.mode === "air" ? "STILL" : "GESTURE";
  log(`Mode changed to ${label}`);
  vibrate([25, 45, 25]);
});

gainInput.addEventListener("input", () => updateGain(gainInput.value));

// ---------- device switching ----------
document.querySelectorAll(".device").forEach((card) => {
  card.addEventListener("click", () => {
    const name = card.dataset.device;
    state.device = name;
    devicePill.textContent = `Device: ${name}`;
    document.querySelectorAll(".device").forEach((c) => c.classList.toggle("active", c === card));

    log(`Switching to ${name}`);
    setTimeout(() => log("  advertising..."), 180);
    setTimeout(() => log("  connecting..."), 620);
    setTimeout(() => {
      log("  connected ✓");
      vibrate([20, 40, 20, 40, 20]);
    }, 1150);
  });
});

// ---------- gesture lab ----------
function pointFromEvent(e) {
  const rect = gestureCanvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (gestureCanvas.width / rect.width),
    y: (e.clientY - rect.top) * (gestureCanvas.height / rect.height),
  };
}

gestureCanvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  state.drawing = true;
  state.currentPath = [pointFromEvent(e)];
  try {
    gestureCanvas.setPointerCapture(e.pointerId);
  } catch {
    // synthetic pointers (tests, automation) have no active pointer to capture
  }
});

gestureCanvas.addEventListener("pointermove", (e) => {
  if (!state.drawing) return;
  const p = pointFromEvent(e);
  const last = state.currentPath[state.currentPath.length - 1];
  if (!last || dist(p, last) > 3) state.currentPath.push(p);
});

gestureCanvas.addEventListener("pointerup", () => {
  if (!state.drawing) return;
  state.drawing = false;
  state.lastPath = state.currentPath.slice();

  if (state.recording && state.lastPath.length > 4) {
    const name = `G${++state.templateIndex}`;
    state.templates.push({ name, points: normalizeGesture(state.lastPath) });
    state.recording = false;
    recordBtn.textContent = "Record template";
    templateCount.textContent = `${state.templates.length} templates`;
    resultBox.textContent = `Saved ${name}`;
    log(`Template ${name} saved`);
  }
});

recordBtn.addEventListener("click", () => {
  state.recording = true;
  recordBtn.textContent = "Draw now...";
  resultBox.textContent = "Draw a gesture on the pad";
});

classifyBtn.addEventListener("click", () => {
  if (state.templates.length === 0) {
    resultBox.textContent = "Record a template first";
    return;
  }
  if (state.lastPath.length < 4) {
    resultBox.textContent = "Draw a gesture first";
    return;
  }

  const sample = normalizeGesture(state.lastPath);
  let best = null;
  let bestDistance = Infinity;

  for (const t of state.templates) {
    const d = dtw(sample, t.points);
    if (d < bestDistance) { bestDistance = d; best = t; }
  }

  const confidence = clamp(100 - bestDistance * 85, 0, 100);
  resultBox.textContent = `${best.name} · ${confidence.toFixed(0)}% confidence`;
  log(`Classified as ${best.name} (${confidence.toFixed(0)}%)`);
  vibrate(20);
});

clearBtn.addEventListener("click", () => {
  state.templates = [];
  state.templateIndex = 0;
  state.currentPath = [];
  state.lastPath = [];
  templateCount.textContent = "0 templates";
  resultBox.textContent = "No result yet";
  log("Templates cleared");
});

function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
  return total;
}

function resample(points, n = 32) {
  if (points.length < 2) return points.map((p) => ({ x: p.x, y: p.y }));
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + dist(points[i - 1], points[i]));
  }
  const total = lengths[lengths.length - 1];
  if (total === 0) return [{ x: points[0].x, y: points[0].y }];

  const out = [];
  for (let k = 0; k < n; k++) {
    const target = (total * k) / (n - 1);
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < target) i++;
    const t = (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    out.push({
      x: points[i - 1].x + t * (points[i].x - points[i - 1].x),
      y: points[i - 1].y + t * (points[i].y - points[i - 1].y),
    });
  }
  return out;
}

function normalizeGesture(points) {
  const sampled = resample(points);
  const cx = sampled.reduce((s, p) => s + p.x, 0) / sampled.length;
  const cy = sampled.reduce((s, p) => s + p.y, 0) / sampled.length;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

  for (const p of sampled) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }

  const size = Math.max(maxX - minX, maxY - minY) || 1;
  return sampled.map((p) => ({ x: (p.x - cx) / size, y: (p.y - cy) / size }));
}

function dtw(a, b) {
  const n = a.length, m = b.length;
  const d = Array.from({ length: n + 1 }, () => Array(m + 1).fill(Infinity));
  d[0][0] = 0;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = dist(a[i - 1], b[j - 1]);
      d[i][j] = cost + Math.min(d[i - 1][j], d[i][j - 1], d[i - 1][j - 1]);
    }
  }
  return d[n][m];
}

// ---------- drawing ----------
function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawScreen() {
  const w = screenCanvas.width, h = screenCanvas.height;
  const now = performance.now();

  // background
  const bg = sctx.createRadialGradient(w / 2, -h * 0.2, 60, w / 2, h * 0.75, h * 1.25);
  bg.addColorStop(0, "#0c1729");
  bg.addColorStop(1, "#05080f");
  sctx.fillStyle = bg;
  sctx.fillRect(0, 0, w, h);

  // dot grid
  sctx.fillStyle = "rgba(120, 160, 220, .10)";
  for (let x = 26; x < w; x += 30) {
    for (let y = 26; y < h; y += 30) {
      sctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // window frame + title bar (reads like a small desktop)
  const pad = 16;
  const barH = 32;
  roundRect(sctx, pad, pad, w - pad * 2, h - pad * 2, 16);
  sctx.fillStyle = "rgba(9, 15, 28, .55)";
  sctx.fill();
  sctx.strokeStyle = "rgba(120, 160, 220, .16)";
  sctx.lineWidth = 1;
  sctx.stroke();

  roundRect(sctx, pad, pad, w - pad * 2, barH, 16);
  sctx.fillStyle = "rgba(255, 255, 255, .035)";
  sctx.fill();

  ["#ff6b6b", "#ffd166", "#37d67a"].forEach((color, i) => {
    sctx.beginPath();
    sctx.arc(pad + 18 + i * 16, pad + barH / 2, 4, 0, Math.PI * 2);
    sctx.fillStyle = color;
    sctx.globalAlpha = 0.65;
    sctx.fill();
  });
  sctx.globalAlpha = 1;

  sctx.fillStyle = "rgba(200, 215, 240, .5)";
  sctx.font = "11px ui-monospace, Consolas, monospace";
  sctx.textAlign = "center";
  sctx.textBaseline = "middle";
  sctx.fillText("ring-control · target practice", w / 2, pad + barH / 2);

  sctx.fillStyle = "rgba(0, 229, 255, .55)";
  sctx.textAlign = "left";
  sctx.fillText("AIR MOUSE", pad + 14, h - pad - 14);

  sctx.textAlign = "right";
  sctx.fillStyle = "rgba(143, 163, 200, .55)";
  sctx.fillText(`HITS ${state.score}`, w - pad - 14, h - pad - 14);

  // targets
  for (const t of state.targets) {
    const hot = now < t.flashUntil;

    if (hot) {
      sctx.beginPath();
      sctx.arc(t.x, t.y, t.r + 12, 0, Math.PI * 2);
      sctx.fillStyle = "rgba(0, 229, 255, .07)";
      sctx.fill();
    }

    sctx.beginPath();
    sctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    sctx.fillStyle = hot ? "rgba(0, 229, 255, .28)" : "rgba(255, 255, 255, .03)";
    sctx.fill();
    sctx.strokeStyle = hot ? "#00e5ff" : "rgba(140, 170, 220, .28)";
    sctx.lineWidth = hot ? 3 : 1.5;
    sctx.stroke();

    sctx.beginPath();
    sctx.arc(t.x, t.y, t.r - 7, 0, Math.PI * 2);
    sctx.setLineDash([2, 4]);
    sctx.strokeStyle = hot ? "rgba(0, 229, 255, .6)" : "rgba(140, 170, 220, .16)";
    sctx.lineWidth = 1;
    sctx.stroke();
    sctx.setLineDash([]);

    sctx.fillStyle = hot ? "#00e5ff" : "#8fa3c8";
    sctx.font = "600 13px system-ui";
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.fillText(t.label, t.x, t.y + 1);
  }

  // drag line
  if (state.dragging && state.dragStart) {
    sctx.beginPath();
    sctx.moveTo(state.dragStart.x, state.dragStart.y);
    sctx.lineTo(state.cursor.x, state.cursor.y);
    sctx.setLineDash([6, 6]);
    sctx.strokeStyle = "#ffd166";
    sctx.lineWidth = 2;
    sctx.stroke();
    sctx.setLineDash([]);
  }

  // trail
  if (state.trail.length > 1) {
    for (let i = 1; i < state.trail.length; i++) {
      sctx.beginPath();
      sctx.moveTo(state.trail[i - 1].x, state.trail[i - 1].y);
      sctx.lineTo(state.trail[i].x, state.trail[i].y);
      sctx.strokeStyle = `rgba(0,229,255,${(i / state.trail.length) * 0.45})`;
      sctx.lineWidth = 2;
      sctx.stroke();
    }
  }

  // ripples
  state.ripples = state.ripples.filter((r) => now - r.born < 650);
  for (const r of state.ripples) {
    const age = (now - r.born) / 650;
    sctx.beginPath();
    sctx.arc(r.x, r.y, 12 + age * 48, 0, Math.PI * 2);
    sctx.strokeStyle = r.color;
    sctx.globalAlpha = 1 - age;
    sctx.lineWidth = 2;
    sctx.stroke();
    sctx.globalAlpha = 1;
  }

  // cursor
  const c = state.cursor;

  sctx.beginPath();
  sctx.arc(c.x, c.y, 14, 0, Math.PI * 2);
  sctx.strokeStyle = state.precision ? "rgba(255, 209, 102, .75)" : "rgba(0, 229, 255, .45)";
  sctx.lineWidth = 1.5;
  sctx.stroke();

  sctx.save();
  sctx.shadowColor = "#00e5ff";
  sctx.shadowBlur = 18;
  sctx.beginPath();
  sctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
  sctx.fillStyle = state.precision ? "#ffd166" : "#00e5ff";
  sctx.fill();
  sctx.restore();

  sctx.strokeStyle = "rgba(0, 229, 255, .4)";
  sctx.lineWidth = 1;
  sctx.beginPath();
  sctx.moveTo(c.x - 21, c.y); sctx.lineTo(c.x - 16, c.y);
  sctx.moveTo(c.x + 16, c.y); sctx.lineTo(c.x + 21, c.y);
  sctx.moveTo(c.x, c.y - 21); sctx.lineTo(c.x, c.y - 16);
  sctx.moveTo(c.x, c.y + 16); sctx.lineTo(c.x, c.y + 21);
  sctx.stroke();

  // scroll indicator
  const barX = w - 14;
  const scrollH = 140;
  const barY = (h - scrollH) / 2;
  sctx.fillStyle = "rgba(255,255,255,.08)";
  sctx.fillRect(barX, barY, 6, scrollH);
  sctx.fillStyle = "#ffd166";
  sctx.fillRect(barX, barY + scrollH / 2 + state.scroll / 2 - 10, 6, 20);

  // right-click mock menu
  if (now < state.contextMenuUntil) {
    const mx = Math.min(c.x + 14, w - 132);
    const my = Math.min(c.y, h - 78);
    roundRect(sctx, mx, my, 118, 74, 10);
    sctx.fillStyle = "rgba(14, 21, 38, .97)";
    sctx.fill();
    sctx.strokeStyle = "rgba(255, 107, 107, .55)";
    sctx.lineWidth = 1;
    sctx.stroke();
    sctx.fillStyle = "#e8f0ff";
    sctx.font = "12px system-ui";
    sctx.textAlign = "left";
    sctx.textBaseline = "middle";
    sctx.fillText("Open", mx + 14, my + 20);
    sctx.fillText("Copy link", mx + 14, my + 40);
    sctx.fillText("Inspect", mx + 14, my + 60);
  }

  if (state.mode === "gesture") {
    sctx.fillStyle = "rgba(5, 8, 15, .72)";
    sctx.fillRect(0, 0, w, h);

    roundRect(sctx, w / 2 - 220, h / 2 - 58, 440, 116, 16);
    sctx.fillStyle = "rgba(14, 21, 38, .94)";
    sctx.fill();
    sctx.strokeStyle = "rgba(255, 209, 102, .35)";
    sctx.lineWidth = 1;
    sctx.stroke();

    sctx.fillStyle = "#ffd166";
    sctx.font = "600 17px system-ui";
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.fillText("GESTURE MODE", w / 2, h / 2 - 16);

    sctx.fillStyle = "#8fa3c8";
    sctx.font = "12px system-ui";
    sctx.fillText("Draw on the pad below, then record and classify", w / 2, h / 2 + 12);

    sctx.fillStyle = "#5d7096";
    sctx.font = "10px ui-monospace, Consolas, monospace";
    sctx.fillText("MODE BUTTON TO RETURN", w / 2, h / 2 + 36);
  }
}

function drawRing() {
  const w = ringCanvas.width, h = ringCanvas.height;
  const cx = w / 2, cy = h / 2;
  const r = Math.min(w, h) / 2 - 38;

  rctx.clearRect(0, 0, w, h);

  const glow = rctx.createRadialGradient(cx, cy, 12, cx, cy, r + 46);
  glow.addColorStop(0, "rgba(0, 229, 255, .10)");
  glow.addColorStop(1, "rgba(0, 229, 255, 0)");
  rctx.fillStyle = glow;
  rctx.fillRect(0, 0, w, h);

  rctx.save();
  rctx.translate(cx, cy);
  rctx.rotate(state.ringRotation);

  // band
  rctx.beginPath();
  rctx.arc(0, 0, r, 0, Math.PI * 2);
  rctx.strokeStyle = "rgba(255, 255, 255, .06)";
  rctx.lineWidth = 34;
  rctx.stroke();

  // three zones
  const zones = [
    { start: -Math.PI / 2, end: Math.PI / 6, color: "#00e5ff", id: "left", label: "L" },
    { start: Math.PI / 6, end: (5 * Math.PI) / 6, color: "#ff6b6b", id: "right", label: "R" },
    { start: (5 * Math.PI) / 6, end: (3 * Math.PI) / 2, color: "#ffd166", id: "drag", label: "⇕" },
  ];

  for (const z of zones) {
    const active = state.activeZone === z.id;
    rctx.beginPath();
    rctx.arc(0, 0, r, z.start + 0.07, z.end - 0.07);
    rctx.strokeStyle = z.color;
    rctx.lineWidth = active ? 42 : 30;
    rctx.lineCap = "round";
    rctx.globalAlpha = active ? 1 : 0.72;
    rctx.shadowColor = z.color;
    rctx.shadowBlur = active ? 26 : 0;
    rctx.stroke();
  }
  rctx.shadowBlur = 0;
  rctx.globalAlpha = 1;

  // zone labels
  rctx.font = "700 12px system-ui";
  rctx.textAlign = "center";
  rctx.textBaseline = "middle";
  for (const z of zones) {
    const mid = (z.start + z.end) / 2;
    rctx.fillStyle = "#05080f";
    rctx.fillText(z.label, Math.cos(mid) * r, Math.sin(mid) * r + 1);
  }

  // orientation marker
  rctx.beginPath();
  rctx.arc(0, -r, 5, 0, Math.PI * 2);
  rctx.fillStyle = "#ffffff";
  rctx.fill();

  rctx.restore();

  // center labels (do not rotate)
  rctx.textAlign = "center";
  rctx.textBaseline = "middle";
  rctx.fillStyle = "#e8f0ff";
  rctx.font = "600 12px system-ui";
  rctx.fillText("TOUCH BAND", cx, cy - 7);
  rctx.fillStyle = "#8fa3c8";
  rctx.font = "11px system-ui";
  rctx.fillText("palm side", cx, cy + 12);

  rctx.fillStyle = "#5d7096";
  rctx.font = "10px ui-monospace, Consolas, monospace";
  rctx.fillText("rotates as you move", cx, h - 8);
}

function drawGesture() {
  const w = gestureCanvas.width, h = gestureCanvas.height;
  gctx.clearRect(0, 0, w, h);
  gctx.fillStyle = "#080d1a";
  gctx.fillRect(0, 0, w, h);

  gctx.strokeStyle = "rgba(255,255,255,.05)";
  gctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 40) {
    gctx.beginPath(); gctx.moveTo(x, 0); gctx.lineTo(x, h); gctx.stroke();
  }
  for (let y = 0; y <= h; y += 40) {
    gctx.beginPath(); gctx.moveTo(0, y); gctx.lineTo(w, y); gctx.stroke();
  }

  const drawPath = (points, color, width) => {
    if (points.length < 2) return;
    gctx.beginPath();
    gctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) gctx.lineTo(points[i].x, points[i].y);
    gctx.strokeStyle = color;
    gctx.lineWidth = width;
    gctx.lineJoin = "round";
    gctx.lineCap = "round";
    gctx.stroke();
  };

  drawPath(state.lastPath, "rgba(124,140,255,.35)", 4);
  drawPath(state.currentPath, "#00e5ff", 4);

  gctx.fillStyle = "#5d7096";
  gctx.font = "11px system-ui";
  gctx.textAlign = "left";
  gctx.fillText("Draw here", 12, 20);
}

// ---------- main loop ----------
let lastFrame = performance.now();
let lastStats = 0;

function frame() {
  const now = performance.now();
  const dt = Math.min(48, Math.max(8, now - lastFrame));
  lastFrame = now;

  // Exponential approach to the target: ~40 ms time constant.
  // The target stops instantly, so the cursor never coasts after the mouse stops.
  const alpha = 1 - Math.exp(-dt / 40);
  const dx = state.target.x - state.cursor.x;
  const dy = state.target.y - state.cursor.y;
  state.cursor.x += dx * alpha;
  state.cursor.y += dy * alpha;
  if (Math.abs(dx) + Math.abs(dy) < 0.05) {
    state.cursor.x = state.target.x;
    state.cursor.y = state.target.y;
  }

  if (now - state.lastMove > 120) state.speed *= Math.exp(-dt / 160);
  if (state.speed < 1) state.speed = 0;

  if (state.mode === "air" && Math.hypot(dx, dy) > 0.3) {
    state.trail.push({ x: state.cursor.x, y: state.cursor.y });
    if (state.trail.length > 26) state.trail.shift();
  } else if (state.trail.length) {
    state.trail.shift();
  }

  if (now - lastStats > 100) {
    lastStats = now;
    updateStats();
    stateLabel.textContent =
      state.mode === "gesture" ? "GESTURE" : now - state.lastMove < 180 ? "MOVING" : "STILL";
  }

  drawScreen();
  drawRing();
  drawGesture();
  requestAnimationFrame(frame);
}

updateGain(gainInput.value);
updateStats();
log("Ring Control Lab ready");
frame();
