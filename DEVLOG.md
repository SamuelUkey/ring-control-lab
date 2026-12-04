# Devlog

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
