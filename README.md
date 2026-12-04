# Ring Control Lab

> A browser-based interaction prototype for a universal smart-ring controller.

**Live demo:** https://samuelukey.github.io/ring-control-lab/

> **What this is:** an interaction prototype. It simulates the control model of a wearable ring in the browser so the gestures, touch layout, and device switching can be tested without hardware.
>
> **What this is not:** a hardware simulation, an emulator, or a claim that a real ring has been built. The firmware, RF design, battery, and mechanical work are documented as engineering notes below.

## Demo

_Add a 20-30 second GIF here: cursor moving, clicking a target, switching mode, switching device, drawing a gesture._

## Features

- **Virtual air mouse** — mouse movement becomes cursor velocity, with dead zone, smoothing, and still detection.
- **Three touch zones** — left click, right click, drag/lock, with haptic pulses on supported devices.
- **Mode switching** — Air Mouse and Gesture modes with a visible state machine.
- **Device switching** — simulated BLE bonding flow across Windows, Android, and Android TV.
- **Gesture Lab** — draw a gesture, save it as a template, and classify new gestures with DTW.
- **Target practice** — four on-screen targets that light up when clicked, with hit counting.
- **No dependencies** — plain HTML, CSS, and JavaScript. No build step.

## Run locally

Just open `index.html` in a browser.

Or serve it:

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

A real ring uses gyro angular velocity, not absolute orientation (magnetometers are unreliable indoors). This prototype maps mouse delta to cursor velocity:

```
mouse delta -> dead zone -> low-pass smoothing -> cursor position -> HID-style relative movement
```

The ring's 3D rotation is derived from the same delta. Still detection zeroes velocity after 260 ms, matching the real firmware's need to reject gyro bias and hand tremor.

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
- [ ] Webcam hand tracking (MediaPipe) as an optional "camera mode"
- [ ] 3D ring model with raycast touch zones
- [ ] Per-app profiles
- [ ] Latency and false-positive dashboard
- [ ] Haptic detent editor

## Tech stack

HTML · CSS · JavaScript Canvas · DTW classifier · GitHub Pages

## License

MIT
