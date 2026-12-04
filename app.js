/*
  Ring Control Lab - first working version
  ----------------------------------------
  No libraries. Open index.html in a browser, or deploy to GitHub Pages.

  What this simulates:
    - gyro-rate style virtual cursor (mouse delta -> cursor velocity)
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
  velocity: { x: 0, y: 0 },
  trail: [],
  ripples: [],
  lastMove: performance.now(),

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
  clicksLabel.textContent = `Clicks: ${state.clicks}`;
  scoreLabel.textContent = `Hits: ${state.score}`;
}

function addRipple(x, y, color, kind) {
  state.ripples.push({ x, y, color, kind, born: performance.now() });
}

// ---------- air mouse input ----------
let lastClient = null;

screenCanvas.addEventListener("mousemove", (e) => {
  if (state.mode !== "air") return;

  const rect = screenCanvas.getBoundingClientRect();
  const scaleX = screenCanvas.width / rect.width;
  const scaleY = screenCanvas.height / rect.height;

  let dx = e.movementX;
  let dy = e.movementY;

  if (dx === undefined || dy === undefined) {
    if (!lastClient) lastClient = { x: e.clientX, y: e.clientY };
    dx = e.clientX - lastClient.x;
    dy = e.clientY - lastClient.y;
  }
  lastClient = { x: e.clientX, y: e.clientY };

  dx *= scaleX * state.gain;
  dy *= scaleY * state.gain;

  // dead zone: ignore tiny jitter
  if (Math.abs(dx) < 0.4 && Math.abs(dy) < 0.4) return;

  // simple low-pass smoothing (stands in for a 1€ filter)
  state.velocity.x = state.velocity.x * 0.65 + dx * 0.35;
  state.velocity.y = state.velocity.y * 0.65 + dy * 0.35;

  state.cursor.x = clamp(state.cursor.x + state.velocity.x, 0, screenCanvas.width);
  state.cursor.y = clamp(state.cursor.y + state.velocity.y, 0, screenCanvas.height);

  state.trail.push({ x: state.cursor.x, y: state.cursor.y });
  if (state.trail.length > 26) state.trail.shift();

  state.ringRotation += dx * 0.004;
  state.lastMove = performance.now();
  stateLabel.textContent = "MOVING";
  updateStats();
});

screenCanvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (state.mode !== "air") return;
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
  const label = state.mode === "air" ? "Air Mouse" : "Gesture";
  modePill.textContent = `Mode: ${label}`;
  modeBtn.textContent = state.mode === "air" ? "Switch to Gesture" : "Switch to Air Mouse";
  screenCanvas.style.opacity = state.mode === "air" ? "1" : ".35";
  stateLabel.textContent = state.mode === "air" ? "STILL" : "GESTURE";
  log(`Mode changed to ${label}`);
  vibrate([25, 45, 25]);
});

gainInput.addEventListener("input", () => {
  state.gain = parseFloat(gainInput.value);
  gainLabel.textContent = `${state.gain.toFixed(1)}×`;
});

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
  gestureCanvas.setPointerCapture(e.pointerId);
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
function drawScreen() {
  const w = screenCanvas.width, h = screenCanvas.height;
  const now = performance.now();

  sctx.clearRect(0, 0, w, h);
  sctx.fillStyle = "#080d1a";
  sctx.fillRect(0, 0, w, h);

  // grid
  sctx.strokeStyle = "rgba(255,255,255,0.045)";
  sctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 50) {
    sctx.beginPath(); sctx.moveTo(x, 0); sctx.lineTo(x, h); sctx.stroke();
  }
  for (let y = 0; y <= h; y += 50) {
    sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo(w, y); sctx.stroke();
  }

  // targets
  for (const t of state.targets) {
    const hot = now < t.flashUntil;
    sctx.beginPath();
    sctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    sctx.fillStyle = hot ? "rgba(0,229,255,.35)" : "rgba(255,255,255,.04)";
    sctx.fill();
    sctx.strokeStyle = hot ? "#00e5ff" : "rgba(255,255,255,.22)";
    sctx.lineWidth = hot ? 3 : 2;
    sctx.stroke();

    sctx.fillStyle = hot ? "#00e5ff" : "#7c8cff";
    sctx.font = "bold 14px system-ui";
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.fillText(t.label, t.x, t.y);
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
  sctx.save();
  sctx.shadowColor = "#00e5ff";
  sctx.shadowBlur = 16;
  sctx.beginPath();
  sctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
  sctx.fillStyle = "#00e5ff";
  sctx.fill();
  sctx.restore();

  sctx.strokeStyle = "rgba(0,229,255,.55)";
  sctx.lineWidth = 1;
  sctx.beginPath();
  sctx.moveTo(c.x - 16, c.y); sctx.lineTo(c.x + 16, c.y);
  sctx.moveTo(c.x, c.y - 16); sctx.lineTo(c.x, c.y + 16);
  sctx.stroke();

  // scroll indicator
  const barX = w - 14;
  const barH = 140;
  const barY = (h - barH) / 2;
  sctx.fillStyle = "rgba(255,255,255,.08)";
  sctx.fillRect(barX, barY, 6, barH);
  sctx.fillStyle = "#ffd166";
  sctx.fillRect(barX, barY + barH / 2 + state.scroll / 2 - 10, 6, 20);

  // right-click mock menu
  if (now < state.contextMenuUntil) {
    sctx.fillStyle = "rgba(14,21,38,.96)";
    sctx.strokeStyle = "#ff6b6b";
    sctx.lineWidth = 1;
    sctx.fillRect(c.x + 14, c.y, 118, 74);
    sctx.strokeRect(c.x + 14, c.y, 118, 74);
    sctx.fillStyle = "#e8f0ff";
    sctx.font = "12px system-ui";
    sctx.textAlign = "left";
    sctx.fillText("Open", c.x + 26, c.y + 22);
    sctx.fillText("Copy link", c.x + 26, c.y + 44);
    sctx.fillText("Inspect", c.x + 26, c.y + 66);
  }

  if (state.mode === "gesture") {
    sctx.fillStyle = "rgba(8,13,26,.72)";
    sctx.fillRect(0, 0, w, h);
    sctx.fillStyle = "#ffd166";
    sctx.font = "bold 20px system-ui";
    sctx.textAlign = "center";
    sctx.fillText("GESTURE MODE - draw on the pad below", w / 2, h / 2);
  }
}

function drawRing() {
  const w = ringCanvas.width, h = ringCanvas.height;
  const cx = w / 2, cy = h / 2;

  rctx.clearRect(0, 0, w, h);

  rctx.save();
  rctx.translate(cx, cy);
  rctx.rotate(state.ringRotation);

  // band
  rctx.beginPath();
  rctx.arc(0, 0, 92, 0, Math.PI * 2);
  rctx.strokeStyle = "#1d2942";
  rctx.lineWidth = 42;
  rctx.stroke();

  // three zones
  const zones = [
    { start: -Math.PI / 2, end: Math.PI / 6, color: "#00e5ff", id: "left" },
    { start: Math.PI / 6, end: (5 * Math.PI) / 6, color: "#ff6b6b", id: "right" },
    { start: (5 * Math.PI) / 6, end: (3 * Math.PI) / 2, color: "#ffd166", id: "drag" },
  ];

  for (const z of zones) {
    const active = state.activeZone === z.id;
    rctx.beginPath();
    rctx.arc(0, 0, 92, z.start + 0.06, z.end - 0.06);
    rctx.strokeStyle = z.color;
    rctx.lineWidth = active ? 46 : 34;
    rctx.globalAlpha = active ? 1 : 0.65;
    rctx.shadowColor = z.color;
    rctx.shadowBlur = active ? 22 : 0;
    rctx.stroke();
    rctx.globalAlpha = 1;
    rctx.shadowBlur = 0;
  }

  // orientation marker
  rctx.beginPath();
  rctx.arc(0, -92, 6, 0, Math.PI * 2);
  rctx.fillStyle = "#ffffff";
  rctx.fill();

  rctx.restore();

  // static labels
  rctx.fillStyle = "#8fa3c8";
  rctx.font = "11px system-ui";
  rctx.textAlign = "center";
  rctx.fillText("palm side", cx, h - 8);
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
function frame() {
  if (state.mode === "air" && performance.now() - state.lastMove > 260) {
    state.velocity.x = 0;
    state.velocity.y = 0;
    stateLabel.textContent = "STILL";
  }

  drawScreen();
  drawRing();
  drawGesture();
  requestAnimationFrame(frame);
}

updateStats();
log("Ring Control Lab ready");
frame();
