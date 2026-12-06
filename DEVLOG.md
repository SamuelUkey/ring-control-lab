# Devlog

## Day 6 - two build lists

- Reworked `build.html` to keep exactly two parts lists: the 12-part bench prototype and the 18-part final ring, both matching the 3D explorer with per-part costs.
- Stage 2 stays a step without its own list; it reuses the final circuit in larger, hand-solderable packages.
- Expanded the size ladder to cover the full design (status LED, touch + arm, antenna, timing, enclosure) and removed the leftover Qi option.
- Removed the duplicate ring BOM table; the two lists now carry the costs, and the first-article budget note moved under the stage cards.

## Day 5 - two hardware models

- Rebuilt the hardware explorer around exactly two lists: the final ring (18 parts) and the Stage 1 bench prototype (12 parts).
- Split the 3D view into two independent models, each with its own camera, exploded view, lights, grid and BOM total.
- Completed the final BOM: added the RF window, nPM1100, MAX17048 fuel gauge, antenna matching, 32 MHz crystal, passives and pogo pads; removed the Qi coil and BQ51013B.
- Built the bench scene from the parts actually ordered for Stage 1: nRF52840 DK, BMI270 and DRV2605L breakouts, breadboard, three TTP223 modules, 500 mAh pouch cell, charger, coin motor, LED stick and wiring.
- Split the info panel wording so prototype parts show "Bench spec" and "Alternative" instead of ring targets and shortcuts.

## Day 4 - build path and real component sizes

- Added `build.html` and `build.css`: a three-stage path from bench dev boards to a ring-sized PCB.
- Documented real package sizes from manufacturer data (nRF52840 WLCSP 3.54 × 3.61 mm, nPM1100 WLCSP 2.08 × 2.08 mm, BMI270 LGA 2.5 × 3.0 mm, MAX17048 WLP 0.9 × 1.7 mm, DRV2605L DSBGA 1.5 × 1.5 mm).
- Replaced the oversized LRA with the Vybronics VG0415001W-240H Ø4 × 1.5 mm coin LRA, the realistic choice for a 26 mm ring.
- Explained what actually consumes the internal space: the battery and shell dominate; the PCB and ICs are small.
- Added eight rules for managing large parts: keep modules off the ring, use a certified module first, hand-solder only what is visible, drop Qi in V1, use the smallest LRA, do touch in the MCU, design the radial stack, and budget 2-3 PCB revisions.
- Estimated a realistic first-article budget of $60-100 once assembly and a printed shell are included.
- Added the page to the shared navigation on the interaction and hardware pages.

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
