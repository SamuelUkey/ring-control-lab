# Devlog

## Day 3 - interaction polish and sensitivity tuning

- Rebuilt the interaction page layout: hero summary, framed virtual screen, clearer ring panel, gesture lab and device switcher.
- Split page-specific layout into `lab.css` so shared chrome stays in `style.css`.
- Replaced velocity-only cursor movement with a target + exponential smoothing model: motion stops when the input stops, sub-pixel jitter is ignored, and `Shift` gives fine aiming.
- Added sensitivity presets and a live gain readout, plus a smoother speed decay.
- Made the topbar responsive: compact at tablet widths and two rows on phones.
- Fixed page scrolling being blocked by the scroll simulation outside air-mouse mode.

## Day 2 - 3D hardware explorer

- Added `hardware.html`, `hardware.css`, `hardware.js`: a Three.js exploded model of the V1 ring concept.
- Modelled 11 components procedurally (no external assets): shell, flex PCB, nRF52840, BMI270, LRA haptic, LED, 3 touch pads, 40 mAh battery, Qi coil, antenna, arm button.
- Added orbit/zoom, exploded view, auto-rotate, label toggle, hover highlighting and click-to-inspect with specs, prototype shortcuts and BOM costs.
- Model is a design render, not CAD; dimensions are targets from the engineering notes.
- Shared navigation added between the interaction page and the hardware page.

## Day 1 - scaffold

- Created static site: `index.html`, `style.css`, `app.js`.
- Built virtual air-mouse cursor: mouse delta -> dead zone -> low-pass smoothing -> cursor position.
- Added three touch zones: left click, right click, drag/lock.
- Added mode switch (Air Mouse / Gesture) and device switcher with a mock BLE bonding log.
- Added Gesture Lab: draw, record template, classify with DTW.
- Added `README.md` with engineering notes so the repo is not just a UI demo.
- Next: test in browser, then deploy to GitHub Pages.

## Ideas for next sessions

- Add MediaPipe webcam mode so a real hand can drive the cursor.
- Replace the rotating 2D ring with a Three.js model.
- Track false positives and classification confidence over a session.
- Add a "what this isn't" note to the live page itself, not just the README.
