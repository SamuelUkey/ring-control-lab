// Ring Control Lab — hardware explorer
// Procedural 3D model of the proposed V1 ring. This is a design render,
// not CAD: every part is simplified so all components stay readable.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const D2R = Math.PI / 180;

/* All dimensions in scene units: 1 unit = 10 mm. */
const R_IN = 1.0;   // 10 mm inner radius  -> 20 mm inner diameter
const R_OUT = 1.3;  // 13 mm outer radius  -> 26 mm outer diameter
const BAND = 0.8;   // 8 mm band width
const R_MID = (R_IN + R_OUT) / 2;

/* ------------------------------------------------------------------ */
/* Component data — single source of truth for list, info and 3D model */
/* ------------------------------------------------------------------ */
const PARTS = [
  {
    id: "shell", no: "01", short: "Shell",
    name: "Outer shell", chip: "PA12 nylon · titanium option",
    kind: "shell", color: 0x9fb6d9, cost: 4.0,
    role: "Protects the electronics, sets finger fit, and gives the thumb a tactile landmark.",
    specs: ["≈26 mm outer diameter", "≈20 mm inner diameter", "8 mm band width", "IPX4 splash target"],
    proto: "SLS-printed PA12 for the prototype; titanium or ceramic for a finished unit.",
  },
  {
    id: "pcb", no: "02", short: "PCB",
    name: "Flex-rigid PCB", chip: "4-layer polyimide",
    kind: "pcb", color: 0x2f8f5b, cost: 3.5,
    role: "Flexible circuit that wraps inside the band and carries every other component.",
    specs: ["4-layer rigid-flex", "0.25 mm thick, ~270° wrap", "Gold-plated pads", "Antenna keep-out zone"],
    proto: "Two rigid strips joined with a short flex cable for the first hand-built prototype.",
  },
  {
    id: "mcu", no: "03", short: "MCU",
    name: "Microcontroller", chip: "Nordic nRF52840",
    kind: "mcu", color: 0x5aa9ff, angle: 0, y: 0.04, size: [0.5, 0.36, 0.12], cost: 6.5,
    role: "Runs sensor fusion, BLE HID reports at 100 Hz, and the gesture model.",
    specs: ["Cortex-M4F @ 64 MHz", "1 MB flash / 256 KB RAM", "BLE 5.0, 2.4 GHz radio", "~4.8 mA radio TX"],
    proto: "ESP32-C3 or nRF52832 dev board for bench testing the firmware.",
  },
  {
    id: "imu", no: "04", short: "IMU",
    name: "IMU · motion", chip: "Bosch BMI270",
    kind: "imu", color: 0x8f7bff, angle: 28, y: 0.04, size: [0.26, 0.26, 0.1], cost: 3.2,
    role: "Measures angular velocity for the air mouse and detects taps and flicks.",
    specs: ["6-axis accelerometer + gyroscope", "16-bit, up to 1.6 kHz ODR", "< 1 mA active", "Hardware tap detection"],
    proto: "MPU-6050 (GY-521) module — cheap, well documented, noisier.",
  },
  {
    id: "haptic", no: "05", short: "Haptic",
    name: "Haptic actuator", chip: "LRA + DRV2605L",
    kind: "haptic", color: 0xb8bec9, angle: 54, y: 0.02, size: [0.32, 0.32, 0.2], cost: 3.6,
    role: "Confirms clicks and mode changes without the user looking at a screen.",
    specs: ["Linear resonant actuator, 8–10 mm", "DRV2605L driver over I²C", "~2 ms response", "Built-in effect library"],
    proto: "Coin ERM motor switched by a small MOSFET.",
  },
  {
    id: "led", no: "06", short: "LED",
    name: "Status LED", chip: "SK6812 mini",
    kind: "led", color: 0x00e5ff, angle: 78, y: 0.24, size: [0.12, 0.1, 0.08], cost: 0.4,
    role: "Shows pairing, charging and the current mode at a glance.",
    specs: ["Addressable RGB", "Single-wire control", "Dimmed to < 1 mA"],
    proto: "Single WS2812B on a breakout board.",
  },
  {
    id: "touch", no: "07", short: "Touch",
    name: "Touch zones ×3", chip: "Capacitive pads",
    kind: "touch", color: 0xe0a94f, cost: 0.6,
    role: "Left click, right click and drag/lock on the palm side of the band.",
    specs: ["3 large capacitive zones", "Copper pads on the flex PCB", "Read by nRF SAADC or CAP1203", "Adaptive baseline for sweat"],
    proto: "TTP223 modules taped to a mock band.",
  },
  {
    id: "battery", no: "08", short: "Battery",
    name: "Battery", chip: "Curved LiPo · 40 mAh",
    kind: "battery", color: 0xd88c2a, angle: 95, arc: 120, cost: 5.5,
    role: "Powers the ring, sized for a full day of mixed use rather than days of pointing.",
    specs: ["40 mAh curved LiPo", "3.7 V nominal", "~6 h active pointing", "2–3 days standby"],
    proto: "Small 3.7 V LiPo pouch cell wired outside the shell.",
  },
  {
    id: "charge", no: "09", short: "Qi coil",
    name: "Qi charging", chip: "Coil + BQ51013B",
    kind: "coil", color: 0xd98a3a, cost: 4.5,
    role: "Recharges with no connector, because there is no room for USB-C in a ring.",
    specs: ["Qi receiver coil, ~9 mm", "BQ51013B receiver IC", "0–100% in ~45 min", "No exposed contacts"],
    proto: "Two pogo pins and an external charger board.",
  },
  {
    id: "antenna", no: "10", short: "Antenna",
    name: "BLE antenna", chip: "2.4 GHz chip antenna",
    kind: "antenna", color: 0xf0c75e, angle: 262, y: 0.3, radius: 1.17, size: [0.38, 0.16, 0.02], cost: 1.2,
    role: "Radiates the BLE link; the band stays metal-free around it.",
    specs: ["2.4 GHz chip antenna", "Johanson 2450AT18 class", "Matching network + keep-out", "≈ -2 dBi peak gain"],
    proto: "PCB inverted-F trace antenna.",
  },
  {
    id: "button", no: "11", short: "Arm btn",
    name: "Arm button", chip: "Tactile switch",
    kind: "button", color: 0x6b7280, angle: 305, y: 0.3, size: [0.2, 0.14, 0.1], cost: 0.2,
    role: "Arms and disarms gesture control so normal hand movement never moves the cursor.",
    specs: ["Side-mounted tactile switch", "Mechanical, not capacitive", "Debounced in firmware"],
    proto: "Any 6 mm tact switch.",
  },
];

/* ------------------------------------------------------------------ */
/* Renderer, scene, camera                                             */
/* ------------------------------------------------------------------ */
const viewport = document.getElementById("viewport");
const infoEl = document.getElementById("info");
const hoverEl = document.getElementById("hover-label");
const listEl = document.getElementById("part-list");

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch (err) {
  viewport.innerHTML = '<p class="gl-error">WebGL is not available in this browser, so the 3D view cannot start. The component list on the left still describes every part.</p>';
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.domElement.style.display = "block";
viewport.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.className = "label-layer";
viewport.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(3.6, 2.5, 3.9);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2.1;
controls.maxDistance = 9;
controls.autoRotateSpeed = 1.1;
controls.target.set(0, -0.1, 0);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

/* Lights */
scene.add(new THREE.HemisphereLight(0xbfe9ff, 0x1b2233, 0.5));

const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
keyLight.position.set(4, 6.5, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -4;
keyLight.shadow.camera.right = 4;
keyLight.shadow.camera.top = 4;
keyLight.shadow.camera.bottom = -4;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 20;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x7c8cff, 0.9);
fillLight.position.set(-5, 2.5, -4);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0x00e5ff, 18, 14, 2);
rimLight.position.set(0, 2.4, -2.2);
scene.add(rimLight);

/* Floor grid + soft shadow catcher */
const grid = new THREE.PolarGridHelper(3.4, 12, 5, 64, 0x1e3355, 0x142440);
grid.position.y = -1.19;
grid.material.transparent = true;
grid.material.opacity = 0.55;
scene.add(grid);

const shadowCatcher = new THREE.Mesh(
  new THREE.CircleGeometry(3.3, 64),
  new THREE.ShadowMaterial({ opacity: 0.32 })
);
shadowCatcher.rotation.x = -Math.PI / 2;
shadowCatcher.position.y = -1.18;
shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);

const state = {
  exploded: false,
  selected: null,
  focus: new THREE.Vector3(0, -0.1, 0),
};

/* ------------------------------------------------------------------ */
/* Model builders                                                      */
/* ------------------------------------------------------------------ */
const ring = new THREE.Group();
scene.add(ring);

const built = [];
const partById = new Map();

function hexColor(c) {
  return `#${c.toString(16).padStart(6, "0")}`;
}

function buildPart(spec) {
  const group = new THREE.Group();
  group.userData.partId = spec.id;

  const mats = [];
  const m = (color, opts = {}) => {
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.45,
      metalness: opts.metalness ?? 0.3,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      side: opts.side ?? THREE.FrontSide,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
    });
    material.userData.baseEmissive = material.emissive.getHex();
    material.userData.baseIntensity = material.emissiveIntensity;
    mats.push(material);
    return material;
  };

  const theta = (spec.angle ?? 0) * D2R;
  const labelPos = new THREE.Vector3(0, 0.5, 0);
  const explodeOffset = new THREE.Vector3();
  let explodeScale = 1;
  let glassMat = null;

  const radialKinds = ["mcu", "imu", "haptic", "led", "antenna", "button"];
  if (radialKinds.includes(spec.kind)) {
    const radius = spec.radius ?? R_MID;
    group.position.set(Math.cos(theta) * radius, spec.y ?? 0, Math.sin(theta) * radius);
    group.rotation.y = Math.PI / 2 - theta;
    labelPos.set(0, (spec.size?.[1] ?? 0.3) / 2 + 0.16, 0);
    explodeOffset.set(Math.cos(theta) * 0.62, 0.28, Math.sin(theta) * 0.62);
  }

  switch (spec.kind) {
    case "shell": {
      glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xb7d4ff,
        metalness: 0,
        roughness: 0.16,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
      });
      glassMat.userData.baseEmissive = 0x000000;
      glassMat.userData.baseIntensity = 0;
      mats.push(glassMat);

      const edgeMat = new THREE.MeshBasicMaterial({
        color: 0x7fd8ff,
        transparent: true,
        opacity: 0.4,
      });

      const wallGeo = new THREE.CylinderGeometry(R_OUT, R_OUT, BAND, 120, 1, true);
      const innerGeo = new THREE.CylinderGeometry(R_IN, R_IN, BAND, 120, 1, true);
      const capGeo = new THREE.RingGeometry(R_IN, R_OUT, 120);

      const outer = new THREE.Mesh(wallGeo, glassMat);
      const inner = new THREE.Mesh(innerGeo, glassMat);
      const top = new THREE.Mesh(capGeo, glassMat);
      const bottom = new THREE.Mesh(capGeo, glassMat);
      top.rotation.x = -Math.PI / 2;
      top.position.y = BAND / 2;
      bottom.rotation.x = -Math.PI / 2;
      bottom.position.y = -BAND / 2;
      outer.renderOrder = 3;
      inner.renderOrder = 3;
      top.renderOrder = 3;
      bottom.renderOrder = 3;
      group.add(outer, inner, top, bottom);

      for (const r of [R_IN, R_OUT]) {
        for (const y of [-BAND / 2, BAND / 2]) {
          const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 120), edgeMat);
          rim.rotation.x = Math.PI / 2;
          rim.position.y = y;
          group.add(rim);
        }
      }

      labelPos.set(0, 0.78, 0);
      explodeOffset.set(0, 1.25, 0);
      break;
    }

    case "pcb": {
      const boardMat = m(0x14532d, { roughness: 0.72, metalness: 0.18, side: THREE.DoubleSide });
      const board = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.62, 120, 1, true), boardMat);
      group.add(board);

      const traceMat = m(0xe8c15a, { roughness: 0.35, metalness: 0.85 });
      for (const y of [-0.28, 0.28]) {
        const trace = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.006, 6, 120), traceMat);
        trace.rotation.x = Math.PI / 2;
        trace.position.y = y;
        group.add(trace);
      }

      labelPos.set(-1.05, 0.35, -0.85);
      explodeOffset.set(0, -1.0, 0);
      break;
    }

    case "battery": {
      const arc = (spec.arc ?? 120) * D2R;
      const orient = new THREE.Group();
      orient.rotation.y = arc / 2 - theta;

      const cellMat = m(0xd88c2a, { roughness: 0.5, metalness: 0.35 });
      const cell = new THREE.Mesh(new THREE.TorusGeometry(R_MID, 0.1, 14, 80, arc), cellMat);
      cell.rotation.x = Math.PI / 2;
      orient.add(cell);

      const wrapMat = m(0x2a2f3a, { roughness: 0.6, metalness: 0.2 });
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(R_MID, 0.105, 14, 80, arc * 0.55), wrapMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.rotation.z = 0;
      orient.add(wrap);

      group.add(orient);
      labelPos.set(Math.cos(theta) * R_MID, 0.32, Math.sin(theta) * R_MID);
      explodeOffset.set(0, -0.55, 0);
      break;
    }

    case "touch": {
      const padMat = m(0xe0a94f, {
        roughness: 0.3,
        metalness: 0.7,
        emissive: 0xe0a94f,
        emissiveIntensity: 0.12,
      });
      for (const deg of [136, 150, 164]) {
        const a = deg * D2R;
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.035), padMat);
        pad.position.set(Math.cos(a) * (R_OUT + 0.02), 0.05, Math.sin(a) * (R_OUT + 0.02));
        pad.rotation.y = Math.PI / 2 - a;
        group.add(pad);
      }
      labelPos.set(Math.cos(150 * D2R) * 1.5, 0.5, Math.sin(150 * D2R) * 1.5);
      explodeScale = 1.35;
      break;
    }

    case "coil": {
      const wireMat = m(0xd98a3a, { roughness: 0.32, metalness: 0.85 });
      for (const r of [1.02, 1.09, 1.16]) {
        const wire = new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, 8, 120), wireMat);
        wire.rotation.x = Math.PI / 2;
        wire.position.y = -0.36;
        group.add(wire);
      }
      const icMat = m(0x1b2436, { roughness: 0.4, metalness: 0.6 });
      const icAngle = 210 * D2R;
      const ic = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.1), icMat);
      ic.position.set(Math.cos(icAngle) * 1.12, -0.3, Math.sin(icAngle) * 1.12);
      ic.rotation.y = Math.PI / 2 - icAngle;
      group.add(ic);

      labelPos.set(0.95, -0.55, -0.72);
      explodeOffset.set(0, -1.35, 0);
      break;
    }

    case "mcu": {
      const [l, h, t] = spec.size;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(l, h, t),
        m(0x1b2436, { roughness: 0.42, metalness: 0.6 })
      );
      group.add(body);
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(l * 0.7, h * 0.66, 0.05),
        m(0x8fa3c8, { roughness: 0.22, metalness: 0.95 })
      );
      shield.position.z = t / 2 + 0.025;
      group.add(shield);
      break;
    }

    case "imu": {
      const [l, h, t] = spec.size;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(l, h, t),
        m(0x111827, { roughness: 0.45, metalness: 0.55 })
      );
      group.add(body);
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(l * 0.55, h * 0.55, 0.03),
        m(0x6b7280, { roughness: 0.3, metalness: 0.7 })
      );
      cap.position.z = t / 2 + 0.015;
      group.add(cap);
      break;
    }

    case "haptic": {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.26, 24),
        m(0x9aa3b2, { roughness: 0.28, metalness: 0.85 })
      );
      can.rotation.x = Math.PI / 2;
      group.add(can);
      break;
    }

    case "led": {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.08, 0.06),
        m(0x1b2436, { roughness: 0.4, metalness: 0.4 })
      );
      group.add(body);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 16, 12),
        m(0x00e5ff, { roughness: 0.15, metalness: 0.1, emissive: 0x00e5ff, emissiveIntensity: 2.2 })
      );
      bulb.position.z = 0.06;
      group.add(bulb);
      break;
    }

    case "antenna": {
      const [l, h, t] = spec.size;
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(l, h, t),
        m(0xf0c75e, { roughness: 0.3, metalness: 0.9 })
      );
      group.add(plate);
      const feed = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.05, 0.05),
        m(0x8fa3c8, { roughness: 0.3, metalness: 0.9 })
      );
      feed.position.set(-l / 2 + 0.05, 0, t / 2 + 0.03);
      group.add(feed);
      break;
    }

    case "button": {
      const [l, h, t] = spec.size;
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(l, h, t),
        m(0x2a2f3a, { roughness: 0.55, metalness: 0.35 })
      );
      group.add(base);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16),
        m(0x8f98a8, { roughness: 0.3, metalness: 0.8 })
      );
      cap.rotation.x = Math.PI / 2;
      cap.position.z = t / 2 + 0.025;
      group.add(cap);
      break;
    }
  }

  const labelDiv = document.createElement("div");
  labelDiv.className = "part-label";
  labelDiv.dataset.id = spec.id;
  labelDiv.textContent = `${spec.no} · ${spec.short}`;
  const label = new CSS2DObject(labelDiv);
  label.position.copy(labelPos);
  group.add(label);

  if (spec.kind === "shell") {
    group.traverse((o) => {
      if (o.isMesh) o.raycast = () => {};
    });
  }

  ring.add(group);

  const item = {
    spec,
    group,
    mats,
    glassMat,
    labelEl: labelDiv,
    home: group.position.clone(),
    explode: group.position.clone().add(explodeOffset),
    explodeScale,
  };
  built.push(item);
  partById.set(spec.id, item);
  return item;
}

PARTS.forEach(buildPart);

ring.traverse((o) => {
  if (o.isMesh) {
    o.castShadow = !o.material.transparent;
    o.receiveShadow = true;
  }
});

/* ------------------------------------------------------------------ */
/* Sidebar list                                                        */
/* ------------------------------------------------------------------ */
const totalCost = PARTS.reduce((sum, p) => sum + p.cost, 0);
document.getElementById("bom-total").textContent = `$${totalCost.toFixed(2)}`;

for (const spec of PARTS) {
  const li = document.createElement("li");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "part-item";
  btn.dataset.id = spec.id;
  btn.innerHTML = `
    <span class="part-no">${spec.no}</span>
    <span class="part-dot" style="color:${hexColor(spec.color)};background:${hexColor(spec.color)}"></span>
    <span class="part-name">${spec.name}<small>${spec.chip}</small></span>
    <span class="part-cost">$${spec.cost.toFixed(2)}</span>`;
  btn.addEventListener("click", () => {
    select(state.selected === spec.id ? null : spec.id);
  });
  li.appendChild(btn);
  listEl.appendChild(li);
}

/* ------------------------------------------------------------------ */
/* Info panel                                                          */
/* ------------------------------------------------------------------ */
function renderOverview() {
  infoEl.innerHTML = `
    <div class="info-hero">
      <span class="tag">V1 CONCEPT</span>
      <h2>Ring hardware, exploded</h2>
      <p>Every component in the proposed ring, modelled in the browser. Drag to orbit, scroll to zoom, and click any part (or list item) to see what it does and why it is there.</p>
    </div>
    <div class="kv-grid">
      <div><span>Enclosure</span><strong>26 × 20 × 8 mm</strong></div>
      <div><span>Radio</span><strong>BLE 5.0 HID</strong></div>
      <div><span>Battery</span><strong>40 mAh</strong></div>
      <div><span>Active life</span><strong>~6 h</strong></div>
      <div><span>Standby</span><strong>2–3 days</strong></div>
      <div><span>Prototype BOM</span><strong>$${totalCost.toFixed(2)}</strong></div>
    </div>
    <div class="note"><strong>Design render, not a built device.</strong> Dimensions are targets from the engineering notes and parts are simplified for legibility. The interaction prototype is on the <a href="./index.html">main page</a>.</div>
  `;
}

function renderPart(spec) {
  infoEl.innerHTML = `
    <div class="info-head">
      <span class="part-no">${spec.no}</span>
      <div>
        <h2>${spec.name}</h2>
        <p>${spec.chip}</p>
      </div>
      <span class="cost">$${spec.cost.toFixed(2)}</span>
    </div>
    <h3>Role</h3>
    <p>${spec.role}</p>
    <h3>Target spec</h3>
    <ul class="specs">${spec.specs.map((s) => `<li>${s}</li>`).join("")}</ul>
    <h3>Prototype shortcut</h3>
    <p>${spec.proto}</p>
    <button class="link-btn" type="button" data-action="overview">← Back to overview</button>
  `;
}

infoEl.addEventListener("click", (event) => {
  if (event.target.closest('[data-action="overview"]')) select(null);
});

/* ------------------------------------------------------------------ */
/* Selection + highlight                                               */
/* ------------------------------------------------------------------ */
function applySelection(id) {
  for (const item of built) {
    const on = item.spec.id === id;
    for (const material of item.mats) {
      material.emissive.setHex(on ? item.spec.color : material.userData.baseEmissive);
      material.emissiveIntensity = on
        ? Math.max(0.35, material.userData.baseIntensity)
        : material.userData.baseIntensity;
    }
    item.labelEl.classList.toggle("sel", on);
  }
  listEl.querySelectorAll(".part-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.id === id);
  });
}

function select(id) {
  state.selected = id && partById.has(id) ? id : null;
  applySelection(state.selected);

  if (!state.selected) {
    renderOverview();
    state.focus.set(0, -0.1, 0);
    return;
  }

  const item = partById.get(state.selected);
  renderPart(item.spec);

  const world = new THREE.Vector3();
  item.group.getWorldPosition(world);
  if (world.length() < 0.2) world.set(0, -0.05, 0);
  state.focus.copy(world);
}

renderOverview();

/* ------------------------------------------------------------------ */
/* Picking                                                             */
/* ------------------------------------------------------------------ */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function partFromEvent(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(ring, true);
  for (const hit of hits) {
    let node = hit.object;
    while (node && node !== ring) {
      if (node.userData.partId) return partById.get(node.userData.partId);
      node = node.parent;
    }
  }
  return null;
}

let downAt = { x: 0, y: 0 };

renderer.domElement.addEventListener("pointerdown", (event) => {
  downAt = { x: event.clientX, y: event.clientY };
});

renderer.domElement.addEventListener("pointerup", (event) => {
  if (Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 6) return;
  const item = partFromEvent(event);
  select(item ? (state.selected === item.spec.id ? null : item.spec.id) : null);
});

renderer.domElement.addEventListener("pointermove", (event) => {
  const item = partFromEvent(event);
  renderer.domElement.style.cursor = item ? "pointer" : "grab";
  hoverEl.textContent = item ? `${item.spec.no} · ${item.spec.name}` : "Hover a component";
});

renderer.domElement.addEventListener("pointerleave", () => {
  hoverEl.textContent = "Hover a component";
});

/* ------------------------------------------------------------------ */
/* Toolbar                                                             */
/* ------------------------------------------------------------------ */
const btnExplode = document.getElementById("btn-explode");
const btnLabels = document.getElementById("btn-labels");
const btnRotate = document.getElementById("btn-rotate");
const btnReset = document.getElementById("btn-reset");

function setExploded(value) {
  state.exploded = value;
  btnExplode.classList.toggle("active", value);
  btnExplode.setAttribute("aria-pressed", String(value));
  btnExplode.textContent = value ? "Assembled view" : "Exploded view";
}

btnExplode.addEventListener("click", () => setExploded(!state.exploded));

btnLabels.addEventListener("click", () => {
  const on = btnLabels.classList.toggle("active");
  btnLabels.setAttribute("aria-pressed", String(on));
  labelRenderer.domElement.style.display = on ? "" : "none";
});

btnRotate.addEventListener("click", () => {
  controls.autoRotate = !controls.autoRotate;
  btnRotate.classList.toggle("active", controls.autoRotate);
  btnRotate.setAttribute("aria-pressed", String(controls.autoRotate));
});

function resetView() {
  setExploded(false);
  controls.autoRotate = false;
  btnRotate.classList.remove("active");
  btnRotate.setAttribute("aria-pressed", "false");
  camera.position.set(3.6, 2.5, 3.9);
  controls.target.set(0, -0.1, 0);
  state.focus.set(0, -0.1, 0);
  select(null);
}

btnReset.addEventListener("click", resetView);

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement) return;
  if (event.key === "e" || event.key === "E") setExploded(!state.exploded);
  if (event.key === "r" || event.key === "R") resetView();
  if (event.key === "Escape") select(null);
});

/* ------------------------------------------------------------------ */
/* Resize + render loop                                                */
/* ------------------------------------------------------------------ */
function resize() {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  labelRenderer.setSize(w, h);
}

new ResizeObserver(resize).observe(viewport);
resize();

function animate() {
  requestAnimationFrame(animate);

  for (const item of built) {
    item.group.position.lerp(state.exploded ? item.explode : item.home, 0.11);

    const selected = state.selected === item.spec.id && item.spec.kind !== "shell";
    const baseScale = (state.exploded ? item.explodeScale : 1) * (selected ? 1.14 : 1);
    const s = THREE.MathUtils.lerp(item.group.scale.x, baseScale, 0.13);
    if (item.spec.kind === "touch") {
      item.group.scale.set(s, 1, s);
    } else {
      item.group.scale.setScalar(s);
    }

    if (item.glassMat) {
      const targetOpacity = state.exploded ? 0.05 : 0.14;
      item.glassMat.opacity = THREE.MathUtils.lerp(item.glassMat.opacity, targetOpacity, 0.1);
    }
  }

  controls.target.lerp(state.focus, 0.06);
  controls.update();

  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

animate();
