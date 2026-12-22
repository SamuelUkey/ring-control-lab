// Ring Control Lab — hardware explorer
// Two procedural 3D models of the same product at two stages:
//   1. final  — the V1 ring concept, every part of the final BOM
//   2. proto  — the Stage 1 bench prototype, every part you actually buy
// Both are design renders, not CAD: parts are simplified (and the smallest
// ones enlarged) so the whole circuit stays readable in the browser.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const D2R = Math.PI / 180;

/* Ring dimensions in scene units: 1 unit = 10 mm. */
const R_IN = 1.0;   // 10 mm inner radius  -> 20 mm inner diameter
const R_OUT = 1.3;  // 13 mm outer radius  -> 26 mm outer diameter
const BAND = 0.8;   // 8 mm band width
const R_MID = (R_IN + R_OUT) / 2;

/* ------------------------------------------------------------------ */
/* Final ring BOM — every component, in assembly order                 */
/* ------------------------------------------------------------------ */
const FINAL_PARTS = [
  {
    id: "shell", no: "01", short: "Shell",
    name: "Outer shell", chip: "PA12 nylon · titanium option",
    kind: "shell", color: 0x9fb6d9, cost: 10,
    role: "Protects the electronics, sets finger fit, and gives the thumb a tactile landmark.",
    specs: ["≈26 mm outer diameter", "≈20 mm inner diameter", "8 mm band width", "IPX4 splash target"],
    proto: "SLS-printed PA12 for the prototype; titanium or ceramic for a finished unit.",
  },
  {
    id: "window", no: "02", short: "RF window",
    name: "RF window", chip: "Plastic / ceramic insert",
    kind: "window", color: 0x7fe3ff, cost: 1.5, angle: 236, y: 0.02, radius: R_OUT + 0.015,
    role: "A non-metallic insert in the shell above the antenna, so a metal band does not block the 2.4 GHz link.",
    specs: ["Plastic or ceramic insert", "Sits over the antenna keep-out", "Same wall thickness as the shell"],
    proto: "Mask the antenna area and leave it plastic when printing the shell.",
  },
  {
    id: "pcb", no: "03", short: "PCB",
    name: "Flex-rigid PCB", chip: "4-layer polyimide",
    kind: "pcb", color: 0x2f8f5b, cost: 10,
    role: "Flexible circuit that wraps inside the band and carries every other component.",
    specs: ["4-layer rigid-flex", "0.25 mm thick, ~270° wrap", "Gold-plated pads", "Antenna keep-out zone"],
    proto: "Two rigid strips joined with a short flex cable for the first hand-built prototype.",
  },
  {
    id: "mcu", no: "04", short: "MCU",
    name: "Microcontroller", chip: "Nordic nRF52840 WLCSP",
    kind: "chip", color: 0x5aa9ff, cost: 7, angle: 0, y: 0.16, size: [0.5, 0.36, 0.12],
    shield: true,
    role: "Runs sensor fusion, BLE HID reports at 100 Hz, and the gesture model.",
    specs: ["Cortex-M4F @ 64 MHz", "1 MB flash / 256 KB RAM", "WLCSP 3.54 × 3.61 mm", "BLE 5.0, 2.4 GHz radio"],
    proto: "nRF52840 DK or Adafruit Feather nRF52840 for bench testing the firmware.",
  },
  {
    id: "pmic", no: "05", short: "PMIC",
    name: "Power management", chip: "Nordic nPM1100 WLCSP",
    kind: "chip", color: 0x9b7cff, cost: 3, angle: 18, y: -0.02, size: [0.3, 0.16, 0.14],
    role: "Charges the cell from the pogo pads and bucks the battery down to a stable rail for the MCU.",
    specs: ["WLCSP 2.08 × 2.08 mm", "Linear Li-ion charger", "Buck regulator, up to 150 mA", "Input 4.1–6.7 V"],
    proto: "Pogo pads plus a small external LiPo charger board.",
  },
  {
    id: "fuel", no: "06", short: "Fuel gauge",
    name: "Fuel gauge", chip: "Analog Devices MAX17048 WLP",
    kind: "chip", color: 0xffb454, cost: 2, angle: 34, y: -0.02, size: [0.2, 0.1, 0.12],
    role: "Tracks state of charge so the ring can report battery level instead of guessing from voltage.",
    specs: ["WLP 0.9 × 1.7 mm", "ModelGauge, no sense resistor", "I²C, 3 µA hibernate", "±7.5 mV accuracy"],
    proto: "Skip it; the dev board's ADC and a resistor divider are enough on the bench.",
  },
  {
    id: "imu", no: "07", short: "IMU",
    name: "IMU · motion", chip: "Bosch BMI270 LGA",
    kind: "chip", color: 0x8f7bff, cost: 3, angle: 46, y: 0.16, size: [0.26, 0.26, 0.1],
    role: "Measures angular velocity for the air mouse and detects taps and flicks.",
    specs: ["6-axis accelerometer + gyroscope", "16-bit, up to 1.6 kHz ODR", "< 1 mA active", "Hardware tap detection"],
    proto: "MPU-6050 (GY-521) or a SparkFun BMI270 breakout.",
  },
  {
    id: "driver", no: "08", short: "Haptic IC",
    name: "Haptic driver", chip: "TI DRV2605L DSBGA",
    kind: "chip", color: 0x63d2a4, cost: 3, angle: 78, y: 0.16, size: [0.3, 0.14, 0.12],
    role: "Drives the LRA from its built-in effect library, so clicks feel crisp without hand-written waveforms.",
    specs: ["DSBGA 1.5 × 1.5 mm", "I²C control, 123 effects", "Auto-resonance tracking", "2–5.2 V supply"],
    proto: "Adafruit DRV2605L breakout and any vibration motor.",
  },
  {
    id: "lra", no: "09", short: "LRA",
    name: "Haptic actuator", chip: "Vybronics VG0415001W-240H",
    kind: "lra", color: 0xb8bec9, cost: 5, angle: 106, y: 0.16, size: [0.4, 0.4, 0.3],
    role: "Confirms clicks and mode changes without the user looking at a screen.",
    specs: ["Ø4 × 1.5 mm coin LRA", "240 Hz resonance", "0.4 Vrms rated", "0.1 g, FPC or wire leads"],
    proto: "Ø8–10 mm coin ERM motor switched by a small MOSFET.",
  },
  {
    id: "led", no: "10", short: "LED",
    name: "Status LED", chip: "SK6812 mini",
    kind: "led", color: 0x00e5ff, cost: 0.4, angle: 128, y: 0.16, size: [0.12, 0.1, 0.08],
    role: "Shows pairing, charging and the current mode at a glance.",
    specs: ["Addressable RGB", "Single-wire control", "Dimmed to < 1 mA"],
    proto: "Single WS2812B on a breakout board or stick.",
  },
  {
    id: "touch", no: "11", short: "Touch",
    name: "Touch zones ×3", chip: "Capacitive pads on the flex",
    kind: "touch", color: 0xe0a94f, cost: 0.6,
    role: "Left click, right click and drag/lock on the palm side of the band.",
    specs: ["3 large capacitive zones", "Copper pads on the flex PCB", "Read by nRF SAADC", "Adaptive baseline for sweat"],
    proto: "TTP223 modules taped to a mock band.",
  },
  {
    id: "battery", no: "12", short: "Battery",
    name: "Battery", chip: "Curved LiPo · 40 mAh",
    kind: "battery", color: 0xd88c2a, cost: 4, angle: 0, y: -0.26, arc: 120,
    role: "Powers the ring, sized for a full day of mixed use rather than days of pointing.",
    specs: ["40 mAh curved LiPo", "3.7 V nominal", "~6 h active pointing", "2–3 days standby"],
    proto: "500 mAh 3.7 V pouch cell wired outside the shell.",
  },
  {
    id: "antenna", no: "13", short: "Antenna",
    name: "BLE antenna", chip: "2.4 GHz chip antenna",
    kind: "antenna", color: 0xf0c75e, cost: 1.2, angle: 236, y: 0.16, radius: 1.17,
    size: [0.38, 0.16, 0.02],
    role: "Radiates the BLE link; the band stays metal-free around it.",
    specs: ["2.4 GHz chip antenna", "Johanson 2450AT18 class", "Matching network + keep-out", "≈ -2 dBi peak gain"],
    proto: "PCB inverted-F trace antenna on the dev board.",
  },
  {
    id: "matching", no: "14", short: "Matching",
    name: "Antenna matching", chip: "π network · 2–4 passives",
    kind: "chip", color: 0x66e0c2, cost: 0.3, angle: 256, y: 0.16, size: [0.22, 0.08, 0.12],
    role: "Matches the chip antenna to the radio and tunes it with the shell fitted.",
    specs: ["π matching network", "Tuned in the final shell", "Keeps VSWR low at 2.4 GHz", "Part of the antenna keep-out"],
    proto: "Copy the dev board's antenna layout and matching values.",
  },
  {
    id: "crystal", no: "15", short: "Crystal",
    name: "32 MHz crystal", chip: "±10 ppm HF crystal",
    kind: "chip", color: 0x8fd0ff, cost: 0.6, angle: 60, y: -0.02, size: [0.24, 0.1, 0.14],
    role: "The radio's reference clock; the WLCSP nRF52840 has no internal high-frequency crystal.",
    specs: ["32 MHz, ±10 ppm", "2.0 × 1.6 mm", "Internal load capacitors", "Optional 32.768 kHz for RTC"],
    proto: "Already fitted on the nRF52840 dev board.",
  },
  {
    id: "passives", no: "16", short: "Passives",
    name: "Passives", chip: "0201 / 0402 R, C, L",
    kind: "passives", color: 0xa0a8b8, cost: 5, angle: 140, y: -0.02, size: [0.34, 0.1, 0.2],
    role: "Decoupling, pull-ups, charge-pump and matching parts — roughly 120–200 of them.",
    specs: ["0201 / 0402", "Decoupling on every rail", "ESD + charge protection", "Counted as one BOM line"],
    proto: "0603 / 0805 on the breakout boards.",
  },
  {
    id: "pogo", no: "17", short: "Pogo pads",
    name: "Pogo pads", chip: "2 gold pads + dock pins",
    kind: "pogo", color: 0xffd166, cost: 0.8, angle: 306, y: -0.12, radius: R_OUT + 0.01,
    role: "Charging contacts on the outside of the band; nothing to seal and nothing to wear out.",
    specs: ["2 gold-plated pads", "Magnetic dock alignment", "Reverse-polarity protection", "Replaces the Qi coil"],
    proto: "Two pogo pins and an external charger board.",
  },
  {
    id: "button", no: "18", short: "Arm btn",
    name: "Arm button", chip: "Tactile switch",
    kind: "button", color: 0x6b7280, cost: 0.2, angle: 330, y: 0.16, size: [0.2, 0.14, 0.1],
    role: "Arms and disarms gesture control so normal hand movement never moves the cursor.",
    specs: ["Side-mounted tactile switch", "Mechanical, not capacitive", "Debounced in firmware"],
    proto: "Any 6 mm tact switch.",
  },
];

/* ------------------------------------------------------------------ */
/* Stage 1 prototype BOM — everything on the bench                     */
/* ------------------------------------------------------------------ */
const PROTO_PARTS = [
  {
    id: "breadboard", no: "01", short: "Breadboard",
    name: "Solderless breadboard", chip: "830-point · 84 × 55 mm",
    kind: "breadboard", color: 0xe9ecef, cost: 6,
    pos: [3.9, 0.45, -1.6], size: [8.4, 0.9, 5.4], labelY: 0.95,
    role: "Holds every breakout without solder so the circuit can change daily.",
    specs: ["830 tie points", "Two power rails", "84 × 55 mm", "No soldering"],
    proto: "Any half or full-size breadboard works.",
  },
  {
    id: "devboard", no: "02", short: "Dev board",
    name: "nRF52840 dev board", chip: "nRF52840 DK · 100 × 65 mm",
    kind: "devboard", color: 0x14532d, cost: 45,
    pos: [-4.2, 0.4, -2.0], size: [7.0, 0.8, 4.2], rotY: 0.05, labelY: 1.0,
    role: "Runs the real firmware: BLE HID, sensor fusion and the gesture model.",
    specs: ["nRF52840 @ 64 MHz", "On-board J-Link debugger", "BLE 5.0 + USB", "All GPIO on headers"],
    proto: "Adafruit Feather nRF52840 Express is a smaller alternative.",
  },
  {
    id: "imu", no: "03", short: "IMU",
    name: "IMU breakout", chip: "SparkFun BMI270 Qwiic",
    kind: "breakout", color: 0x8f7bff, boardColor: 0x2f8f5b, cost: 15,
    pos: [1.8, 1.0, -2.75], size: [2.5, 0.18, 1.8], rotY: -0.04, labelY: 0.55,
    role: "Gives the air mouse real angular velocity instead of mouse deltas.",
    specs: ["BMI270 6-axis", "I²C / Qwiic", "1.8–3.3 V", "Tap + wrist gesture hardware"],
    proto: "A GY-521 MPU-6050 is the cheap substitute.",
  },
  {
    id: "driver", no: "04", short: "Haptic IC",
    name: "Haptic driver breakout", chip: "Adafruit DRV2605L",
    kind: "breakout", color: 0x63d2a4, boardColor: 0x1e3a8a, cost: 8,
    pos: [5.3, 1.0, -2.55], size: [2.4, 0.18, 1.7], rotY: 0.06, labelY: 0.55,
    role: "Plays the click effects so the haptics can be tuned before the ring exists.",
    specs: ["DRV2605L + effect library", "I²C / STEMMA QT", "Drives ERM or LRA", "3–5 V input"],
    proto: "Any DRV2605L breakout works.",
  },
  {
    id: "motor", no: "05", short: "Motor",
    name: "Vibration motor", chip: "Coin ERM · Ø10 mm",
    kind: "motor", color: 0xb8bec9, cost: 2,
    pos: [6.7, 0.12, 2.4], labelY: 0.55,
    role: "Stands in for the final LRA so click timing and intensity can be felt.",
    specs: ["Coin ERM, Ø10 mm", "3 V nominal", "~70 mA", "Wire leads"],
    proto: "The final ring uses a Ø4 × 1.5 mm LRA instead.",
  },
  {
    id: "led", no: "06", short: "LED stick",
    name: "LED stick", chip: "WS2812B · 3 pixels",
    kind: "ledstrip", color: 0x00e5ff, cost: 4,
    pos: [2.4, 0.07, 2.5], size: [2.8, 0.12, 0.8], labelY: 0.5,
    role: "Bench stand-in for the status LED: pairing, charging and mode colours.",
    specs: ["3 × WS2812B", "Single-wire control", "5 V (level-shift for 3.3 V)", "Adhesive backing"],
    proto: "A single NeoPixel is enough; the stick makes the states obvious.",
  },
  {
    id: "touch", no: "07", short: "Touch",
    name: "Touch modules ×3", chip: "TTP223 capacitive",
    kind: "modules", color: 0xe0a94f, cost: 3,
    pos: [4.1, 0.98, -0.15], labelY: 0.75,
    role: "Three taped-on pads prove the click / right-click / drag-lock model.",
    specs: ["TTP223 self-calibrating", "2–5.5 V", "Digital output", "One per zone"],
    proto: "The final ring reads copper pads directly with the nRF SAADC.",
  },
  {
    id: "battery", no: "08", short: "Battery",
    name: "LiPo cell", chip: "3.7 V · 500 mAh",
    kind: "pouch", color: 0xd88c2a, cost: 7,
    pos: [-4.8, 0.25, 2.4], size: [4.2, 0.5, 2.6], rotY: -0.04, labelY: 0.7,
    role: "Runs the bench for hours while battery behaviour and charging are measured.",
    specs: ["3.7 V nominal", "500 mAh", "JST-PH connector", "~4.2 V full / 3.0 V empty"],
    proto: "The ring needs a custom curved 40 mAh cell instead.",
  },
  {
    id: "charger", no: "09", short: "Charger",
    name: "LiPo charger board", chip: "USB-C · TP4056 class",
    kind: "charger", color: 0x2563eb, cost: 5,
    pos: [-1.2, 0.12, 2.9], size: [2.4, 0.18, 1.6], rotY: 0.08, labelY: 0.55,
    role: "Charges the pouch cell safely; a stand-in for the nPM1100 + pogo dock.",
    specs: ["USB-C input", "1 A CC/CV charging", "Over-discharge protection", "Status LEDs"],
    proto: "The final ring charges through two pogo pads.",
  },
  {
    id: "switch", no: "10", short: "Arm btn",
    name: "Tact switch", chip: "6 mm through-hole",
    kind: "tact", color: 0x6b7280, cost: 0.2,
    pos: [7.4, 1.04, 0.4], labelY: 0.5,
    role: "Proves the arm/disarm gesture before it becomes a side-mounted switch.",
    specs: ["6 × 6 mm", "Through-hole", "~100 mA rating", "Debounced in firmware"],
    proto: "Same part family as the final arm button.",
  },
  {
    id: "cables", no: "11", short: "Wires",
    name: "Jumper + Qwiic cables", chip: "Dupont · STEMMA QT",
    kind: "cables", color: 0xff6b6b, cost: 6,
    pos: [0, 0, 0], labelY: 2.0,
    role: "Connects the dev board to the breakouts and the breakouts to each other.",
    specs: ["Male–female Dupont", "Qwiic / STEMMA QT", "3.3 V logic", "Colour-coded"],
    proto: "The final design has no cables at all — everything is on the flex.",
  },
  {
    id: "usb", no: "12", short: "USB",
    name: "USB power cable", chip: "USB-C · 5 V",
    kind: "usb", color: 0x94a3b8, cost: 3,
    pos: [0, 0, 0], labelY: 1.1,
    role: "Powers the bench and carries the debug/programming link.",
    specs: ["USB-C", "5 V, 1 A", "Data for flashing", "Powers the dev board"],
    proto: "The ring itself has no connector — charging is via pogo pads.",
  },
];

/* ------------------------------------------------------------------ */
/* Renderer, scene, camera                                             */
/* ------------------------------------------------------------------ */
const viewport = document.getElementById("viewport");
const infoEl = document.getElementById("info");
const hoverEl = document.getElementById("hover-label");
const listEl = document.getElementById("part-list");
const listTitle = document.getElementById("list-title");
const listSub = document.getElementById("list-sub");
const bomLabel = document.getElementById("bom-label");
const bomTotalEl = document.getElementById("bom-total");
const stageModelEl = document.getElementById("stage-model");

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  // Three.js may log context errors without throwing; detect that case.
  if (!renderer.getContext()) {
    throw new Error("WebGL context unavailable");
  }
} catch (err) {
  viewport.innerHTML = '<p class="gl-error">WebGL is not available in this browser, so the 3D view cannot start. The component list on the left still describes every part. Try a desktop browser with hardware acceleration enabled.</p>';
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
scene.add(new THREE.HemisphereLight(0xbfe9ff, 0x1b2233, 0.55));

const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
keyLight.position.set(5, 9, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -4;
keyLight.shadow.camera.right = 4;
keyLight.shadow.camera.top = 4;
keyLight.shadow.camera.bottom = -4;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 40;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x7c8cff, 0.9);
fillLight.position.set(-5, 2.5, -4);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0x00e5ff, 18, 20, 2);
rimLight.position.set(0, 2.4, -2.2);
scene.add(rimLight);

/* Floor grid + soft shadow catcher (rescaled per model) */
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

/* ------------------------------------------------------------------ */
/* Model registry                                                      */
/* ------------------------------------------------------------------ */
const MODELS = {
  final: {
    id: "final",
    layout: "ring",
    label: "Final ring",
    listTitle: "Final ring BOM",
    listSub: "V1 concept · click to inspect",
    bomLabel: "Final BOM",
    parts: FINAL_PARTS,
    root: new THREE.Group(),
    built: [],
    byId: new Map(),
    total: 0,
    camera: { pos: [3.6, 2.5, 3.9], target: [0, -0.1, 0], min: 2.1, max: 9 },
    groundY: -1.18,
    gridRadius: 3.4,
    shadowExtent: 4,
    light: { key: [5, 9, 6], rim: [0, 2.4, -2.2], rimIntensity: 18 },
    overview: {
      tag: "V1 FINAL RING",
      title: "The ring, exploded",
      text: "Every part of the final BOM, modelled in the browser. Drag to orbit, scroll to zoom, and click any part (or list item) to see what it does and why it is there.",
      kv: [
        ["Enclosure", "26 × 20 × 8 mm"],
        ["Radio", "BLE 5.0 HID"],
        ["Battery", "40 mAh"],
        ["Active life", "~6 h"],
        ["Standby", "2–3 days"],
        ["Parts", "18"],
      ],
      note: "<strong>Design render, not a built device.</strong> Dimensions are targets and the smallest parts are drawn enlarged so they stay visible. The bench prototype is the other model.",
    },
  },
  proto: {
    id: "proto",
    layout: "desk",
    label: "Prototype",
    listTitle: "Prototype BOM",
    listSub: "Stage 1 bench · click to inspect",
    bomLabel: "Bench BOM",
    parts: PROTO_PARTS,
    root: new THREE.Group(),
    built: [],
    byId: new Map(),
    total: 0,
    camera: { pos: [8.4, 10.8, 12.9], target: [0.2, 0, 0], min: 5, max: 28 },
    groundY: -0.02,
    gridRadius: 9.5,
    shadowExtent: 10,
    light: { key: [6, 12, 8], rim: [0, 4, -2], rimIntensity: 12 },
    overview: {
      tag: "STAGE 1 · BENCH",
      title: "The prototype, laid out",
      text: "Every part you actually buy for the first build: a dev board, breakouts, a breadboard, a pouch cell and a handful of wires. Nothing here fits inside the ring, and that is the point.",
      kv: [
        ["Footprint", "~200 × 150 mm"],
        ["MCU", "nRF52840 DK"],
        ["Battery", "500 mAh"],
        ["Radio", "BLE 5.0"],
        ["Proves", "Firmware + haptics"],
        ["Parts", "12"],
      ],
      note: "<strong>Bench model, not the product.</strong> Sizes are representative and modules are simplified. Switch to the Final ring model to see what they shrink into.",
    },
  },
};

const state = {
  model: "final",
  exploded: false,
  selected: null,
};

const activeModel = () => MODELS[state.model];

/* ------------------------------------------------------------------ */
/* Model builders                                                      */
/* ------------------------------------------------------------------ */
function buildAll(model) {
  scene.add(model.root);
  model.parts.forEach((spec) => buildPart(model, spec));
  model.total = model.parts.reduce((sum, p) => sum + p.cost, 0);
  model.root.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = true;
    if (o.isMesh) o.receiveShadow = true;
  });
}

function buildPart(model, spec) {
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

  const box = (w, h, d, x, y, z, mat, ry = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    group.add(mesh);
    return mesh;
  };

  const cyl = (rt, rb, h, seg, x, y, z, mat, rx = 0) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    group.add(mesh);
    return mesh;
  };

  const tube = (points, radius, mat) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, radius, 6, false), mat);
    group.add(mesh);
    return mesh;
  };

  const theta = (spec.angle ?? 0) * D2R;
  const labelPos = new THREE.Vector3(0, 0.5, 0);
  const explodeOffset = new THREE.Vector3();
  let explodeScale = 1;
  let glassMat = null;

  const radialKinds = ["mcu", "imu", "haptic", "led", "antenna", "button", "window", "pogo", "chip", "lra", "passives"];

  if (model.layout === "ring") {
    if (radialKinds.includes(spec.kind)) {
      const radius = spec.radius ?? R_MID;
      group.position.set(Math.cos(theta) * radius, spec.y ?? 0, Math.sin(theta) * radius);
      group.rotation.y = Math.PI / 2 - theta;
      labelPos.set(0, (spec.size?.[1] ?? 0.3) / 2 + 0.16, 0);
      explodeOffset.set(Math.cos(theta) * 0.62, 0.28, Math.sin(theta) * 0.62);
    }
  } else {
    group.position.set(...spec.pos);
    group.rotation.y = spec.rotY ?? 0;
    labelPos.set(0, spec.labelY ?? 0.6, 0);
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

    case "window": {
      const mat = m(0x8fe6ff, {
        roughness: 0.12,
        metalness: 0.05,
        emissive: 0x1b7f9a,
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.5,
      });
      box(0.64, 0.68, 0.05, 0, 0, 0.01, mat);
      labelPos.set(0, 0.48, 0.12);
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
      orient.position.y = spec.y ?? 0;
      group.add(orient);

      const cellMat = m(0xd88c2a, { roughness: 0.5, metalness: 0.35 });
      const cell = new THREE.Mesh(new THREE.TorusGeometry(R_MID, 0.1, 14, 80, arc), cellMat);
      cell.rotation.x = Math.PI / 2;
      orient.add(cell);

      const wrapMat = m(0x2a2f3a, { roughness: 0.6, metalness: 0.2 });
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(R_MID, 0.105, 14, 80, arc * 0.55), wrapMat);
      wrap.rotation.x = Math.PI / 2;
      orient.add(wrap);

      labelPos.set(Math.cos(42 * D2R) * 1.3, 0.5, Math.sin(42 * D2R) * 1.3);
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
      for (const deg of [168, 182, 196]) {
        const a = deg * D2R;
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.035), padMat);
        pad.position.set(Math.cos(a) * (R_OUT + 0.02), 0.05, Math.sin(a) * (R_OUT + 0.02));
        pad.rotation.y = Math.PI / 2 - a;
        group.add(pad);
      }
      labelPos.set(Math.cos(182 * D2R) * 1.5, 0.5, Math.sin(182 * D2R) * 1.5);
      explodeScale = 1.35;
      break;
    }

    case "chip": {
      const [l, h, t] = spec.size;
      box(l, h, t, 0, 0, 0, m(0x1b2436, { roughness: 0.42, metalness: 0.6 }));

      if (spec.shield) {
        box(l * 0.74, h * 0.7, 0.05, 0, 0, t / 2 + 0.025, m(0x8fa3c8, { roughness: 0.22, metalness: 0.95 }));
      }

      const padMat = m(0xd9b45a, { roughness: 0.35, metalness: 0.9 });
      for (const side of [-1, 1]) {
        for (let i = -2; i <= 2; i++) {
          box(0.028, 0.024, 0.03, side * (l / 2 + 0.012), 0, (i * t) / 6, padMat);
        }
      }
      break;
    }

    case "lra": {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.3, 28),
        m(0x9aa3b2, { roughness: 0.28, metalness: 0.85 })
      );
      can.rotation.x = Math.PI / 2;
      group.add(can);
      cyl(0.08, 0.08, 0.03, 18, 0, 0, 0.17, m(0x2a2f3a, { roughness: 0.5, metalness: 0.4 }), Math.PI / 2);
      break;
    }

    case "passives": {
      const [l, h, t] = spec.size;
      const colors = [0x3a4250, 0x7a5a3a, 0x5b6b8a, 0x2f3a48, 0x8a6a4a, 0x46536a];
      for (let i = 0; i < 6; i++) {
        const sx = (i % 3 - 1) * (l / 2.6);
        const sz = (Math.floor(i / 3) - 0.5) * (t / 1.4);
        box(l / 4.2, h * 0.7, t / 4.5, sx, 0, sz, m(colors[i], { roughness: 0.5, metalness: 0.5 }));
      }
      break;
    }

    case "led": {
      box(0.1, 0.08, 0.06, 0, 0, 0, m(0x1b2436, { roughness: 0.4, metalness: 0.4 }));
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
      box(l, h, t, 0, 0, 0, m(0xf0c75e, { roughness: 0.3, metalness: 0.9 }));
      box(0.05, 0.05, 0.05, -l / 2 + 0.05, 0, t / 2 + 0.03, m(0x8fa3c8, { roughness: 0.3, metalness: 0.9 }));
      break;
    }

    case "pogo": {
      const padMat = m(0xe8c15a, { roughness: 0.25, metalness: 0.95, emissive: 0x6b4d00, emissiveIntensity: 0.25 });
      for (const dx of [-0.09, 0.09]) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 22), padMat);
        pad.rotation.x = Math.PI / 2;
        pad.position.set(dx, 0, 0.02);
        group.add(pad);
      }
      break;
    }

    case "button": {
      const [l, h, t] = spec.size;
      box(l, h, t, 0, 0, 0, m(0x2a2f3a, { roughness: 0.55, metalness: 0.35 }));
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16),
        m(0x8f98a8, { roughness: 0.3, metalness: 0.8 })
      );
      cap.rotation.x = Math.PI / 2;
      cap.position.z = t / 2 + 0.025;
      group.add(cap);
      break;
    }

    /* ---------------- prototype builders ---------------- */

    case "breadboard": {
      const [w, h, d] = spec.size;
      box(w, h, d, 0, 0, 0, m(0xe9ecef, { roughness: 0.85, metalness: 0.05 }));
      box(w * 0.96, 0.03, 0.1, 0, h / 2 + 0.005, 0, m(0xc4c9d1, { roughness: 0.8, metalness: 0.05 }));
      box(w * 0.94, 0.025, 0.06, 0, h / 2 + 0.008, -d * 0.4, m(0xd94b4b, { roughness: 0.6, metalness: 0.1, emissive: 0x5a0f0f, emissiveIntensity: 0.2 }));
      box(w * 0.94, 0.025, 0.06, 0, h / 2 + 0.008, d * 0.4, m(0x3b6bd9, { roughness: 0.6, metalness: 0.1, emissive: 0x0f1f5a, emissiveIntensity: 0.2 }));

      const holeMat = m(0x3a4250, { roughness: 0.7, metalness: 0.2 });
      const cols = 26;
      const rows = 10;
      const holes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8), holeMat, cols * rows);
      const dummy = new THREE.Object3D();
      let i = 0;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const z = -d * 0.33 + (r / (rows - 1)) * d * 0.66;
          if (Math.abs(z) < 0.22) continue;
          dummy.position.set(-w * 0.46 + (c / (cols - 1)) * w * 0.92, h / 2 + 0.011, z);
          dummy.updateMatrix();
          holes.setMatrixAt(i++, dummy.matrix);
        }
      }
      holes.count = i;
      group.add(holes);
      break;
    }

    case "devboard": {
      const [w, h, d] = spec.size;
      box(w, h, d, 0, 0, 0, m(0x0f3d24, { roughness: 0.7, metalness: 0.2 }));
      box(2.3, 0.34, 1.7, 1.0, h / 2 + 0.17, -0.55, m(0x9aa3b2, { roughness: 0.28, metalness: 0.9 }));
      box(0.9, 0.34, 0.7, -w / 2 + 0.3, h / 2 + 0.17, 1.1, m(0xc8ced8, { roughness: 0.3, metalness: 0.85 }));
      box(w * 0.8, 0.24, 0.24, 0, h / 2 + 0.12, -d / 2 + 0.3, m(0x111827, { roughness: 0.5, metalness: 0.3 }));
      box(w * 0.8, 0.24, 0.24, 0, h / 2 + 0.12, d / 2 - 0.3, m(0x111827, { roughness: 0.5, metalness: 0.3 }));
      cyl(0.16, 0.16, 0.14, 18, 0.1, h / 2 + 0.07, -1.35, m(0xdde3ec, { roughness: 0.4, metalness: 0.2 }));
      cyl(0.16, 0.16, 0.14, 18, -0.7, h / 2 + 0.07, -1.35, m(0x1b2436, { roughness: 0.5, metalness: 0.2 }));
      box(0.22, 0.03, 0.12, w / 2 - 0.5, h / 2 + 0.03, 1.4, m(0x4ade80, { roughness: 0.2, metalness: 0.1, emissive: 0x22c55e, emissiveIntensity: 1.6 }));
      box(0.22, 0.03, 0.12, w / 2 - 0.5, h / 2 + 0.03, 1.1, m(0xfacc15, { roughness: 0.2, metalness: 0.1, emissive: 0xeab308, emissiveIntensity: 1.2 }));
      break;
    }

    case "breakout": {
      const [w, h, d] = spec.size;
      box(w, h, d, 0, 0, 0, m(spec.boardColor ?? 0x2f8f5b, { roughness: 0.65, metalness: 0.2 }));
      box(0.62, 0.12, 0.62, -0.2, h / 2 + 0.06, 0, m(0x111827, { roughness: 0.45, metalness: 0.5 }));
      box(0.5, 0.05, 0.3, 0, h / 2 + 0.03, 0.2, m(0xc8ced8, { roughness: 0.3, metalness: 0.85 }));
      const pinMat = m(0xd9b45a, { roughness: 0.3, metalness: 0.9 });
      for (let i = 0; i < 6; i++) {
        box(0.055, 0.24, 0.055, -w / 2 + 0.35 + i * 0.22, h / 2 + 0.1, -d / 2 + 0.16, pinMat);
      }
      box(0.34, 0.14, 0.24, w / 2 - 0.28, h / 2 + 0.05, -d / 2 + 0.16, m(0x1f2937, { roughness: 0.5, metalness: 0.3 }));
      break;
    }

    case "modules": {
      const w = 1.4;
      const h = 0.15;
      const d = 1.0;
      for (const dx of [-1.55, 0, 1.55]) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(0x2563eb, { roughness: 0.6, metalness: 0.2 }));
        board.position.set(dx, 0, dx === 0 ? 0.08 : 0);
        group.add(board);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 24), m(0xd9b45a, { roughness: 0.3, metalness: 0.9 }));
        pad.position.set(dx, h / 2 + 0.02, dx === 0 ? 0.08 : 0);
        group.add(pad);
        box(0.24, 0.1, 0.18, dx + 0.44, h / 2 + 0.05, -0.3, m(0x111827, { roughness: 0.45, metalness: 0.4 }));
      }
      break;
    }

    case "motor": {
      cyl(0.46, 0.46, 0.24, 28, 0, 0, 0, m(0xb8bec9, { roughness: 0.35, metalness: 0.8 }));
      box(0.28, 0.06, 0.2, 0.12, 0.15, 0, m(0x8a93a3, { roughness: 0.4, metalness: 0.7 }));
      tube([[-0.1, 0.02, 0], [-0.7, 0.1, 0.2], [-1.1, 0.05, 0.5]], 0.03, m(0xd94b4b, { roughness: 0.5, metalness: 0.1 }));
      tube([[0.05, -0.02, 0.05], [-0.6, 0.06, 0.4], [-1.05, 0.03, 0.65]], 0.03, m(0x1b2436, { roughness: 0.5, metalness: 0.1 }));
      break;
    }

    case "ledstrip": {
      const [w, h, d] = spec.size;
      box(w, h, d, 0, 0, 0, m(0x111827, { roughness: 0.6, metalness: 0.2 }));
      for (let i = 0; i < 3; i++) {
        box(0.34, 0.06, 0.34, -w / 2 + 0.5 + i * 0.9, h / 2 + 0.03, 0, m(0x00e5ff, { roughness: 0.15, metalness: 0.1, emissive: 0x00e5ff, emissiveIntensity: 1.8 }));
      }
      break;
    }

    case "pouch": {
      const [w, h, d] = spec.size;
      box(w, h, d, 0, 0, 0, m(0xc3c8d1, { roughness: 0.55, metalness: 0.55 }));
      box(w * 0.55, 0.02, d * 0.55, 0.2, h / 2 + 0.01, 0, m(0xd88c2a, { roughness: 0.5, metalness: 0.2 }));
      box(0.5, 0.03, 0.28, -w / 2 + 0.35, h / 2 + 0.02, 0.55, m(0xd9b45a, { roughness: 0.3, metalness: 0.9 }));
      box(0.5, 0.03, 0.28, -w / 2 + 0.35, h / 2 + 0.02, 0.15, m(0x1b2436, { roughness: 0.4, metalness: 0.5 }));
      break;
    }

    case "charger": {
      const [w, h, d] = spec.size;
      box(w, h, d, 0, 0, 0, m(0x1e3a8a, { roughness: 0.6, metalness: 0.2 }));
      box(0.42, 0.16, 0.34, w / 2 - 0.24, h / 2 + 0.05, 0, m(0xc8ced8, { roughness: 0.3, metalness: 0.85 }));
      box(0.5, 0.1, 0.5, -0.4, h / 2 + 0.05, -0.1, m(0x111827, { roughness: 0.45, metalness: 0.5 }));
      box(0.16, 0.03, 0.1, 0.3, h / 2 + 0.03, d / 2 - 0.25, m(0x4ade80, { roughness: 0.2, metalness: 0.1, emissive: 0x22c55e, emissiveIntensity: 1.5 }));
      box(0.16, 0.03, 0.1, 0.55, h / 2 + 0.03, d / 2 - 0.25, m(0xef4444, { roughness: 0.2, metalness: 0.1, emissive: 0xef4444, emissiveIntensity: 1.5 }));
      break;
    }

    case "tact": {
      box(0.62, 0.26, 0.62, 0, 0, 0, m(0x111827, { roughness: 0.55, metalness: 0.3 }));
      cyl(0.2, 0.2, 0.16, 20, 0, 0.2, 0, m(0xc8ced8, { roughness: 0.3, metalness: 0.8 }));
      for (const dx of [-0.22, 0.22]) {
        box(0.08, 0.2, 0.08, dx, 0.02, -0.3, m(0xd9b45a, { roughness: 0.35, metalness: 0.9 }));
      }
      break;
    }

    case "cables": {
      const colors = [0xd94b4b, 0x1b2436, 0x3b82f6, 0xfacc15, 0x22c55e, 0xa855f7];
      for (let i = 0; i < 6; i++) {
        const z = -3.1 + i * 0.32;
        tube(
          [
            [-0.75, 0.62, z],
            [-0.35, 1.15 - i * 0.04, z + 0.05],
            [0.15, 0.9 + i * 0.03, z],
            [0.55, 0.58, z + 0.02],
          ],
          0.028,
          m(colors[i], { roughness: 0.55, metalness: 0.1 })
        );
      }
      tube(
        [[5.6, 0.7, -3.3], [6.6, 0.9, -2.2], [7.0, 0.6, -1.0], [6.7, 0.58, -0.2]],
        0.045,
        m(0x8b5cf6, { roughness: 0.5, metalness: 0.2 })
      );
      break;
    }

    case "usb": {
      tube(
        [[-7.5, 0.55, -1.2], [-8.3, 0.28, -2.0], [-8.9, 0.16, -0.6], [-8.4, 0.12, 1.0]],
        0.05,
        m(0x94a3b8, { roughness: 0.6, metalness: 0.2 })
      );
      box(0.5, 0.24, 0.3, -8.4, 0.12, 1.15, m(0xc8ced8, { roughness: 0.35, metalness: 0.8 }));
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

  model.root.add(group);

  const home = group.position.clone();
  let explode;
  if (model.layout === "ring") {
    explode = home.clone().add(explodeOffset);
  } else {
    const dir = new THREE.Vector3(home.x, 0, home.z);
    if (dir.lengthSq() > 0.01) dir.normalize().multiplyScalar(0.35);
    const lift = spec.id === "cables" || spec.id === "usb" ? 2.6 : 1.2;
    explode = home.clone().add(dir).add(new THREE.Vector3(0, lift, 0));
  }

  const item = {
    spec,
    group,
    mats,
    glassMat,
    labelEl: labelDiv,
    labelObject: label,
    home,
    explode,
    explodeScale,
  };
  model.built.push(item);
  model.byId.set(spec.id, item);
  return item;
}

buildAll(MODELS.final);
buildAll(MODELS.proto);
MODELS.proto.root.visible = false;

/* ------------------------------------------------------------------ */
/* Sidebar list                                                        */
/* ------------------------------------------------------------------ */
function hexColor(c) {
  return `#${c.toString(16).padStart(6, "0")}`;
}

function renderList() {
  const model = activeModel();
  listEl.innerHTML = "";
  listTitle.textContent = model.listTitle;
  listSub.textContent = model.listSub;
  bomLabel.textContent = model.bomLabel;
  bomTotalEl.textContent = `$${model.total.toFixed(2)}`;

  for (const spec of model.parts) {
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
}

/* ------------------------------------------------------------------ */
/* Info panel                                                          */
/* ------------------------------------------------------------------ */
function renderOverview() {
  const model = activeModel();
  const o = model.overview;
  infoEl.innerHTML = `
    <div class="info-hero">
      <span class="tag">${o.tag}</span>
      <h2>${o.title}</h2>
      <p>${o.text}</p>
    </div>
    <div class="kv-grid">
      ${o.kv.map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`).join("")}
      <div><span>${model.bomLabel}</span><strong>$${model.total.toFixed(2)}</strong></div>
    </div>
    <div class="note">${o.note}</div>
  `;
}

function renderPart(spec) {
  const onPrototype = activeModel().id === "proto";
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
    <h3>${onPrototype ? "Bench spec" : "Target spec"}</h3>
    <ul class="specs">${spec.specs.map((s) => `<li>${s}</li>`).join("")}</ul>
    <h3>${onPrototype ? "Alternative" : "Prototype shortcut"}</h3>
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
  for (const model of Object.values(MODELS)) {
    for (const item of model.built) {
      const on = model.id === state.model && item.spec.id === id;
      for (const material of item.mats) {
        material.emissive.setHex(on ? item.spec.color : material.userData.baseEmissive);
        material.emissiveIntensity = on
          ? Math.max(0.35, material.userData.baseIntensity)
          : material.userData.baseIntensity;
      }
      item.labelEl.classList.toggle("sel", on);
    }
  }
  listEl.querySelectorAll(".part-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.id === id);
  });
}

function select(id) {
  const model = activeModel();
  state.selected = id && model.byId.has(id) ? id : null;
  applySelection(state.selected);

  if (!state.selected) {
    renderOverview();
    return;
  }

  renderPart(model.byId.get(state.selected).spec);
}

/* ------------------------------------------------------------------ */
/* Picking                                                             */
/* ------------------------------------------------------------------ */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function partFromEvent(event) {
  const model = activeModel();
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(model.root, true);
  for (const hit of hits) {
    let node = hit.object;
    while (node && node !== model.root) {
      if (node.userData.partId) return model.byId.get(node.userData.partId);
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
/* Toolbar + model switch                                              */
/* ------------------------------------------------------------------ */
const btnExplode = document.getElementById("btn-explode");
const btnLabels = document.getElementById("btn-labels");
const btnRotate = document.getElementById("btn-rotate");
const btnReset = document.getElementById("btn-reset");
const modelTabs = [...document.querySelectorAll(".model-tab")];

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
  const model = activeModel();
  setExploded(false);
  controls.autoRotate = false;
  btnRotate.classList.remove("active");
  btnRotate.setAttribute("aria-pressed", "false");
  camera.position.set(...model.camera.pos);
  controls.target.set(...model.camera.target);
  select(null);
}

btnReset.addEventListener("click", resetView);

function setModel(id) {
  const model = MODELS[id];
  if (!model) return;

  state.model = id;
  state.selected = null;
  state.exploded = false;

  for (const other of Object.values(MODELS)) {
    other.root.visible = other.id === id;
    for (const item of other.built) item.labelObject.visible = other.id === id;
  }

  camera.position.set(...model.camera.pos);
  controls.target.set(...model.camera.target);
  controls.minDistance = model.camera.min;
  controls.maxDistance = model.camera.max;
  controls.autoRotate = false;
  controls.autoRotateSpeed = model.id === "proto" ? 0.65 : 1.1;
  btnRotate.classList.remove("active");
  btnRotate.setAttribute("aria-pressed", "false");

  grid.scale.setScalar(model.gridRadius / 3.4);
  grid.position.y = model.groundY;
  shadowCatcher.scale.setScalar(model.gridRadius / 3.3);
  shadowCatcher.position.y = model.groundY + 0.005;

  keyLight.position.set(...model.light.key);
  rimLight.position.set(...model.light.rim);
  rimLight.intensity = model.light.rimIntensity;

  const e = model.shadowExtent;
  keyLight.shadow.camera.left = -e;
  keyLight.shadow.camera.right = e;
  keyLight.shadow.camera.top = e;
  keyLight.shadow.camera.bottom = -e;
  keyLight.shadow.camera.updateProjectionMatrix();

  for (const tab of modelTabs) {
    const on = tab.dataset.model === id;
    tab.classList.toggle("active", on);
    tab.setAttribute("aria-selected", String(on));
  }

  stageModelEl.textContent = `${model.label} · ${model.parts.length} parts`;
  setExploded(false);
  renderList();
  renderOverview();
  applySelection(null);
}

for (const tab of modelTabs) {
  tab.addEventListener("click", () => setModel(tab.dataset.model));
}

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

  const model = activeModel();
  for (const item of model.built) {
    item.group.position.lerp(state.exploded ? item.explode : item.home, 0.11);

    const selected = state.selected === item.spec.id && item.spec.kind !== "shell";
    const baseScale = (state.exploded ? item.explodeScale : 1) * (selected ? 1.12 : 1);
    const s = THREE.MathUtils.lerp(item.group.scale.x, baseScale, 0.13);
    if (model.layout === "ring" && item.spec.kind === "touch") {
      item.group.scale.set(s, 1, s);
    } else {
      item.group.scale.setScalar(s);
    }
  }

  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

setModel("final");
animate();
