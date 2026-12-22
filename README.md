# Ring Control Lab

> A browser-based interaction prototype for a universal smart-ring controller.

**Live demo:** https://samuelukey.github.io/ring-control-lab/

**3D hardware explorer:** https://samuelukey.github.io/ring-control-lab/hardware.html

**Build path (real-size parts):** https://samuelukey.github.io/ring-control-lab/build.html

**PCB design (V1 reference layout):** https://samuelukey.github.io/ring-control-lab/pcb.html

> **What this is:** an interaction prototype plus an interactive 3D breakdown of the hardware concept. It shows how the ring would be controlled and what the V1 electronics would contain, so the design can be reviewed without building it yet.
>
> **What this is not:** a hardware simulation, an emulator, or a claim that a real ring has been built. The 3D model is a design render with simplified parts, not CAD. The firmware, RF design, battery, and mechanical work are documented as engineering notes below.


## Features

- **Two 3D hardware models** — the final ring (18 parts) and the Stage 1 bench prototype (12 parts), each with orbit, zoom, exploded view and clickable parts with specs.
- **Build path page** — the three stages from bench dev boards to a ring-sized PCB, with real package sizes, the smallest practical parts and rules for managing components that are larger than the model.
- **Virtual air mouse** — mouse movement drives a target position with a dead zone, exponential smoothing, and still detection.
- **Three touch zones** — left click, right click, drag/lock, with haptic pulses on supported devices.
- **Mode switching** — Air Mouse and Gesture modes with a visible state machine.
- **Device switching** — simulated BLE bonding flow across Windows, Android, and Android TV.
- **Gesture Lab** — draw a gesture, save it as a template, and classify new gestures with DTW.
- **Target practice** — four on-screen targets that light up when clicked, with hit counting.
- **No dependencies** — plain HTML, CSS, and JavaScript for the interaction page. The 3D page loads Three.js from a CDN. No build step.

## Hardware explorer (two 3D models)

`hardware.html` holds two separate models, switched from the left panel. Each is an independent scene with its own camera, exploded view and BOM, so the same electronics can be reviewed at ring scale and at bench scale. Drag to orbit, scroll to zoom, click any part or list entry to inspect it, and use **Exploded view** to separate the layers.

**Final ring — 18 parts, $57.60**

Shell, RF window, flex-rigid PCB, nRF52840 WLCSP, nPM1100, MAX17048 fuel gauge, BMI270, DRV2605L, Ø4 × 1.5 mm LRA, SK6812 LED, three capacitive touch pads, curved 40 mAh cell, 2.4 GHz chip antenna, matching network, 32 MHz crystal, passives, pogo pads and the arm button.

**Prototype — 12 parts, $104.20**

Breadboard, nRF52840 DK, BMI270 breakout, DRV2605L breakout, coin ERM motor, WS2812B stick, three TTP223 modules, 500 mAh LiPo pouch, charger board, tact switch, jumper/Qwiic cables and a USB cable.

BOMs are single quantities, excluding assembly, shipping and tools. A realistic first-article budget for the ring is **$60–100** once PCB assembly and a printed shell are included.

**Honesty note:** these are design renders, not CAD and not a built device. Dimensions are targets, the smallest parts are drawn enlarged so they stay visible, and the real prototype will differ.

## Build path (real sizes)

`build.html` answers the question the 3D model raises: *how do parts this large ever fit in a ring?* It splits the project into three stages — bench proof with dev boards, a first rigid PCB with solderable packages, and the final WLCSP/rigid-flex ring — and gives the real package size at each stage. It keeps two part lists, the 12-part bench prototype and the 18-part final ring, with the first PCB explained as the step between them.

It also covers the parts that are easy to underestimate: the battery and shell dominate the internal volume, a Ø8 mm LRA does not fit comfortably in a 26 mm ring, and a metal shell blocks the 2.4 GHz antenna. The V1 recommendation is a Ø4 × 1.5 mm coin LRA, pogo-pin charging instead of Qi, and letting the nRF52 do capacitive touch.

## PCB design (V1 reference)

`pcb.html` is a reference PCB design for the ring: a 4-layer rigid-flex board shown as an **unfolded 48 × 6.2 mm strip** (the way it is fabricated before bending into the band).

It includes:
- **Interactive board layout** — component placement on rigid islands / flex bridges, with placement, power-net, RF/antenna and stackup views.
- **Schematic blocks** — power/charging (nPM1100 + MAX17048), nRF52840 MCU/radio, BMI270 IMU, DRV2605L haptic, touch pads, LED and arm button.
- **PCB BOM** — core parts, packages and rough single-qty estimates.
- **Design rules** — stackup, antenna keep-out, power integrity, SWD test pads, touch-pad layout and DFM notes.

> This is a reference design for review/planning, not a fab-ready release. Before fabrication: run ERC/DRC in KiCad/Altium, verify against the nRF52840 reference layout, simulate the antenna match, and confirm mechanical fit in CAD.


## Run locally

Just open `index.html` in a browser.

The 3D page (`hardware.html`) loads Three.js from a CDN, so it needs an internet connection. If your browser blocks ES modules from `file://`, serve the folder instead:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploy to GitHub Pages

1. Push this folder to a repo named `ring-control-lab`.
2. Go to **Settings → Pages**.
3. Source: **Deploy from a branch** → `main` → `/ (root)`.
4. Save. Your demo goes live at `https://samuelukey.github.io/ring-control-lab/`.

## How it works

### Air mouse

A real ring uses gyro angular velocity, not absolute orientation (magnetometers are unreliable indoors). This prototype maps mouse delta to a target position, then approaches that target with exponential smoothing:

```
mouse delta -> dead zone -> sensitivity gain -> target position
            -> exponential smoothing (~40 ms) -> cursor position -> HID-style relative movement
```

Because the cursor chases a target rather than integrating velocity, it stops when the input stops instead of coasting. Deltas under 0.35 px are ignored so a resting hand cannot drift, and holding `Shift` scales movement down for fine aiming. Sensitivity presets (0.7×, 1×, 1.6×) and a 0.4–2.4× slider map to the gain a real firmware profile would expose. The ring's 3D rotation is derived from the same delta. Still detection switches the label after 180 ms without input, matching the real firmware's need to reject gyro bias and hand tremor.

### Touch model

Three large zones are more reliable than many small ones. The mechanical mode button in the hardware plan is deliberately separate from capacitive touch so accidental touches cannot change modes. The virtual ring shows the three zones rotating as the hand moves.

### Gesture recognition

The Gesture Lab uses a simplified $1-recognizer-style pipeline: resample to 32 points, normalize scale and translation, then classify with Dynamic Time Warping. A production version would replace this with an 8-bit quantized 1D-CNN running on the MCU, trained on data from many users.

## Engineering notes

These are the real constraints behind the concept, included so this repo shows engineering judgement rather than only UI.

| Topic | Reality |
|---|---|
| Finger articulation | A 6-axis IMU on a ring cannot see individual fingers. Capacitive touch and micro-vibration detect taps; magnetic or EMG sensing is needed for true finger pose. |
| "Universal" control | Standard BLE HID works on Windows/macOS/Linux and many Android devices. iOS is limited; TVs often need IR/CEC. A USB dongle is the most universal path. |
| Battery | Real ring cells are 10-25 mAh. Continuous 100 Hz air-mouse streaming gives roughly 5-12 hours. Days of standby is achievable; days of active pointing is not. |
| Latency | BLE reports at 7.5-30 ms intervals give roughly 25-55 ms end-to-end. Android OEM behaviour varies. |
| False positives | An arming gesture (hold to enable) plus a trained "null" class is essential. |
| Touch reliability | Sweat, ring rotation, and fit changes are the main failure modes. Large zones, a tactile landmark, and adaptive baselines matter more than extra sensors. |

## Roadmap

- [x] Virtual cursor with smoothing and still detection
- [x] Three touch zones and drag
- [x] Mode and device switching
- [x] Gesture templates with DTW
- [x] 3D hardware explorer with clickable components (Three.js)
- [ ] Webcam hand tracking (MediaPipe) as an optional "camera mode"
- [ ] Per-app profiles
- [ ] Latency and false-positive dashboard
- [ ] Haptic detent editor
- [ ] Export the ring model as GLB for CAD review

## Tech stack

HTML · CSS · JavaScript Canvas · DTW classifier · Three.js · GitHub Pages

## License

MIT
