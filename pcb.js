/* Ring Control Lab — PCB design page
   Renders an unfolded rigid-flex board layout, schematic blocks, BOM and
   component inspector. All geometry is in millimetres mapped to SVG units. */

(() => {
  const MM = 18; // SVG units per mm
  const BOARD = { x: 0, y: 0, w: 48, h: 6.2, r: 0.8 }; // mm
  const ORIGIN = { x: 30, y: 55 }; // svg offset inside board-root group

  const $ = (id) => document.getElementById(id);

  const PARTS = [
    {
      ref: "U1", name: "nRF52840", value: "WLCSP 3.54×3.61", pkg: "WLCSP-94",
      role: "Main MCU + BLE 5.0 radio. Runs sensor fusion, HID reports, gesture inference and touch scan.",
      x: 10.2, y: 1.25, w: 3.6, h: 3.6, rot: 0, color: "#5aa9ff", group: "mcu",
      nets: ["VDD_1V8", "VBUS/VSYS", "SWDIO", "SWCLK", "P0.02/SPI_SCK", "P0.03/SPI_MOSI", "P0.28/SPI_MISO", "P0.11/IMU_CS", "P0.13/IMU_INT", "P0.26/I2C_SDA", "P0.27/I2C_SCL", "P1.00/LED_DIN", "P0.06/HAPTIC_EN", "P0.08/BTN", "TOUCH0-2", "ANT", "GND"],
      specs: ["Cortex-M4F 64 MHz", "1 MB flash / 256 KB RAM", "BLE 5.0 2 Mbps", "12-bit ADC (touch)"],
      notes: "Place at board center-left for short antenna feed and short IMU traces. Keep DC-DC components per Nordic reference layout."
    },
    {
      ref: "U2", name: "BMI270", value: "LGA 2.5×3.0", pkg: "LGA-14",
      role: "6-axis IMU for air-mouse angular velocity, tap detection and wake-on-motion.",
      x: 17.8, y: 1.7, w: 3.0, h: 2.5, rot: 0, color: "#8f7bff", group: "sensor",
      nets: ["VDD", "VDDIO", "SPI_SCK", "SPI_MOSI", "SPI_MISO", "IMU_CS", "IMU_INT1", "GND"],
      specs: ["±2000 dps / ±16 g", "16-bit", "Low-noise mode", "Smart features (tap/flick)"],
      notes: "Orient axes to match ring frame; document axis mapping in firmware. Keep away from LRA magnetic field."
    },
    {
      ref: "U3", name: "nPM1100", value: "WLCSP 2.08×2.08", pkg: "WLCSP-25",
      role: "PMIC: battery charger, system power, 400 mA buck output. Handles pogo charge input.",
      x: 25.8, y: 2.0, w: 2.1, h: 2.1, rot: 0, color: "#63d39a", group: "power",
      nets: ["VBUS", "VBAT", "VSYS", "VOUTB(1.8V)", "SCL", "SDA", "NTC", "GND"],
      specs: ["400 mA JEITA charger", "USB/pogo input", "I2C control", "Ship mode"],
      notes: "Thermal pad to ground copper. Keep switching inductor loop tight (< 5 mm). NTC trace routed to battery."
    },
    {
      ref: "U4", name: "MAX17048", value: "WLP 0.9×1.7", pkg: "TDFN/WLP-8",
      role: "Fuel gauge over I2C. Reports battery state-of-charge for low-battery warning.",
      x: 29.6, y: 2.1, w: 1.8, h: 1.1, rot: 0, color: "#7fe0a0", group: "power",
      nets: ["VBAT", "CTG", "SCL", "SDA", "QSTRT", "GND"],
      specs: ["ModelGauge algorithm", "No current sense resistor", "I2C 0x36", "Low quiescent"],
      notes: "Place close to battery positive pad. Keep sense trace away from switching noise."
    },
    {
      ref: "U5", name: "DRV2605L", value: "DSBGA 1.5×1.5", pkg: "DSBGA-9",
      role: "Haptic driver for LRA. Plays click/mode feedback effects over I2C.",
      x: 35.0, y: 2.2, w: 1.6, h: 1.6, rot: 0, color: "#f0b56a", group: "io",
      nets: ["VDD", "VBAT", "SCL", "SDA", "EN", "OUT+", "OUT-", "GND"],
      specs: ["LRA auto-resonance", "Built-in effect library", "2 ms startup", "I2C 0x5A"],
      notes: "OUT+/- routed as a short differential pair to LRA pads. Keep away from IMU."
    },
    {
      ref: "A1", name: "Chip antenna", value: "2450AT18B100", pkg: "3.2×1.6 mm",
      role: "2.4 GHz BLE antenna. Radiates toward the plastic RF window at the board end.",
      x: 1.2, y: 2.1, w: 3.2, h: 1.6, rot: 0, color: "#f0c75e", group: "rf",
      nets: ["ANT_FEED", "GND"],
      specs: ["2.4–2.5 GHz", "Peak gain ~0 dBi (on ground)", "Chip antenna", "Needs pi-match"],
      notes: "Mount at board end. Mandatory keep-out: no copper/battery/metal within 3 mm around and below."
    },
    {
      ref: "X1", name: "32 MHz crystal", value: "2016 10 ppm", pkg: "2.0×1.6 mm",
      role: "Main HF clock for nRF52840 radio timing.",
      x: 7.0, y: 4.1, w: 2.0, h: 1.4, rot: 0, color: "#a9c7ff", group: "mcu",
      nets: ["XC1", "XC2", "GND"],
      specs: ["32 MHz", "10 ppm", "8 pF load", "2016 package"],
      notes: "Place within 2 mm of XC1/XC2. Guard with ground ring and ground vias."
    },
    {
      ref: "X2", name: "32.768 kHz crystal", value: "3215", pkg: "3.2×1.5 mm",
      role: "Low-frequency clock for sleep/connection timing.",
      x: 7.0, y: 0.6, w: 3.2, h: 1.2, rot: 0, color: "#a9c7ff", group: "mcu",
      nets: ["XL1", "XL2", "GND"],
      specs: ["32.768 kHz", "9 pF", "3215 package"],
      notes: "Place near XL1/XL2. Keep away from fast switching signals."
    },
    {
      ref: "D1", name: "SK6812MINI-E", value: "RGB LED", pkg: "3.2×2.8 mm",
      role: "Status LED for pairing, charging and mode indication.",
      x: 32.2, y: 3.8, w: 2.8, h: 1.8, rot: 0, color: "#00e5ff", group: "io",
      nets: ["VDD", "DIN", "GND"],
      specs: ["Addressable RGB", "5V-tolerant DIN (use 3.3V)", "Reverse-mount option"],
      notes: "Place near shell light pipe. 100 nF decoupling cap adjacent."
    },
    {
      ref: "SW1", name: "Arm button", value: "Tactile switch", pkg: "3.0×2.0 mm",
      role: "Mechanical arm/disarm button to prevent accidental cursor movement.",
      x: 39.0, y: 2.0, w: 2.8, h: 2.0, rot: 0, color: "#c8d0dc", group: "io",
      nets: ["BTN_GPIO", "GND"],
      specs: ["SPST-NO", "Side-actuated", "160 gf", "IP67 optional"],
      notes: "Place at board edge aligned to shell notch. Debounce in firmware (10 ms)."
    },
    {
      ref: "M1", name: "LRA motor", value: "Ø4×1.5 mm coin", pkg: "solder pads",
      role: "Haptic actuator. Driven by DRV2605L.",
      x: 42.4, y: 1.7, w: 4.2, h: 2.8, rot: 0, color: "#b8bec9", group: "io",
      nets: ["LRA+", "LRA-"],
      specs: ["Coin LRA", "Ø4 × 1.5 mm", "~65 mA peak", "Resonant ~240 Hz"],
      notes: "Mounted to shell with adhesive; connected by two spring contacts or pads. Not placed in dynamic bend zone."
    },
    {
      ref: "J1", name: "Pogo charge pads", value: "2 pads", pkg: "1.6 mm pads",
      role: "External charge input from cradle (VBUS + GND).",
      x: 45.2, y: 4.2, w: 2.2, h: 1.4, rot: 0, color: "#d7dde7", group: "power",
      nets: ["VBUS", "GND"],
      specs: ["2 × Ø1.6 mm ENIG pads", "1.5 mm pitch min", "Gold plated"],
      notes: "Expose through shell holes. Add TVS/ESD protection on VBUS."
    },
    {
      ref: "J2", name: "Battery pads", value: "2 pads", pkg: "2.0×1.2 mm",
      role: "Battery connection (VBAT + GND).",
      x: 45.2, y: 0.7, w: 2.2, h: 1.4, rot: 0, color: "#d7dde7", group: "power",
      nets: ["VBAT", "GND"],
      specs: ["2 pads, ENIG", "Strain relief", "Battery NTC to U3"],
      notes: "Place on rigid island/stiffener. Keep away from antenna end."
    },
    {
      ref: "J3", name: "SWD test pads", value: "5 pads", pkg: "1.0 mm pitch",
      role: "Debug/programming pads: VDD, SWDIO, SWCLK, RESET, GND.",
      x: 14.8, y: 4.3, w: 2.8, h: 1.2, rot: 0, color: "#c8d0dc", group: "mcu",
      nets: ["VDD", "SWDIO", "SWCLK", "RESET", "GND"],
      specs: ["Pogo-pin test points", "1.0 mm pitch", "Inner side of ring"],
      notes: "Required for bring-up and firmware flashing. Do not omit."
    },
    {
      ref: "TP1", name: "Touch pad L", value: "Copper pad", pkg: "6.0×3.0 mm",
      role: "Left-click capacitive touch zone.",
      x: 15.2, y: 1.3, w: 5.0, h: 2.8, rot: 0, color: "#e0a94f", group: "touch",
      nets: ["TOUCH0"],
      specs: ["Self-cap pad", "Flex L4 copper", "Hatched ground shield"],
      notes: "Palm-side. 1.5 mm gap to adjacent pad. Route with guarded trace."
    },
    {
      ref: "TP2", name: "Touch pad C", value: "Copper pad", pkg: "6.0×3.0 mm",
      role: "Right-click capacitive touch zone.",
      x: 22.0, y: 1.3, w: 5.0, h: 2.8, rot: 0, color: "#e0a94f", group: "touch",
      nets: ["TOUCH1"],
      specs: ["Self-cap pad", "Flex L4 copper", "Hatched ground shield"],
      notes: "Center zone. Keep trace length matched where practical."
    },
    {
      ref: "TP3", name: "Touch pad R", value: "Copper pad", pkg: "6.0×3.0 mm",
      role: "Drag/lock capacitive touch zone.",
      x: 39.8, y: 4.8, w: 5.0, h: 0.1, rot: 0, color: "#e0a94f", group: "touch", hidden: true,
      nets: ["TOUCH2"],
      specs: ["Self-cap pad", "Flex L4 copper"],
      notes: "Represented as a logical zone; physical placement can move to fit final shell."
    }
  ];

  // A more realistic visible touch pad 3 placed on board
  PARTS.find(p => p.ref === "TP3").hidden = false;
  PARTS.find(p => p.ref === "TP3").x = 30.6;
  PARTS.find(p => p.ref === "TP3").y = 0.7;
  PARTS.find(p => p.ref === "TP3").w = 4.6;
  PARTS.find(p => p.ref === "TP3").h = 2.0;

  const BOM = [
    ["U1", "Nordic nRF52840", "WLCSP-94 / QFN48 alt.", "MCU + BLE 5.0 radio", 6.50],
    ["U2", "Bosch BMI270", "LGA-14 2.5×3.0", "6-axis IMU", 3.20],
    ["U3", "Nordic nPM1100", "WLCSP-25 2.08×2.08", "PMIC / charger", 2.40],
    ["U4", "Maxim MAX17048", "TDFN/WLP 0.9×1.7", "Fuel gauge", 1.80],
    ["U5", "TI DRV2605L", "DSBGA-9 1.5×1.5", "Haptic driver", 1.90],
    ["A1", "Johanson 2450AT18B100", "3.2×1.6 chip antenna", "2.4 GHz antenna", 0.60],
    ["X1", "32 MHz crystal", "2016, 10 ppm, 8 pF", "HF clock", 0.35],
    ["X2", "32.768 kHz crystal", "3215, 9 pF", "LF clock", 0.30],
    ["D1", "SK6812MINI-E", "3.2×2.8 reverse mount", "RGB status LED", 0.40],
    ["SW1", "Tactile switch", "3.0×2.0 side-actuated", "Arm button", 0.20],
    ["M1", "Coin LRA", "Ø4 × 1.5 mm", "Haptic actuator", 2.20],
    ["J1-J3", "Pogo/test/battery pads", "ENIG pads", "Charge, debug, battery", 0.30],
    ["L1", "Buck inductor", "0402 2.2 µH", "nPM1100 switching", 0.15],
    ["C1-C10", "Decoupling capacitors", "0201/0402 100nF–10µF", "Power filtering", 0.60],
    ["R1-R6", "Resistors", "0201 10k/100k/330R", "Pull-ups, LED, NTC", 0.20],
    ["MATCH", "Pi-match (L/C/C)", "0201 RF parts", "Antenna tuning", 0.25],
    ["ESD1", "TVS diode", "0201", "VBUS ESD protection", 0.10],
    ["PCB", "4-layer rigid-flex PCB", "48×6.2 mm, ENIG", "Board fabrication", 8.00],
  ];

  function sx(mm) { return ORIGIN.x + mm * MM; }
  function sy(mm) { return ORIGIN.y + (BOARD.h - mm) * MM; } // flip Y (mm from bottom)
  function sw(mm) { return mm * MM; }
  function sh(mm) { return mm * MM; }

  const boardRoot = $("board-root");
  const inspectRef = $("inspect-ref");
  const inspectSub = $("inspect-sub");
  const inspectBody = $("inspect-body");
  const layerTag = $("layer-tag");

  let selectedRef = "U1";
  let currentLayer = "placement";

  function el(name, attrs = {}, children = []) {
    const n = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    for (const c of children) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    return n;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function drawBoard() {
    clear(boardRoot);

    // Defs-like markers local to group not needed; markers are in svg defs.

    // Board outline (rigid-flex strip)
    const outline = el("path", {
      d: roundedRectPath(sx(0), sy(BOARD.h), sw(BOARD.w), sh(BOARD.h), 8),
      fill: "#153a2a",
      stroke: "#7fd9a8",
      "stroke-width": "1.5"
    });
    boardRoot.appendChild(outline);

    // Flex regions (darker green, no stiffener)
    const flexZones = [
      { x: 0, w: 4.5, label: "RF END" },
      { x: 14.2, w: 3.2, label: "FLEX" },
      { x: 21.2, w: 3.8, label: "FLEX" },
      { x: 31.5, w: 3.0, label: "FLEX" },
      { x: 37.8, w: 1.6, label: "FLEX" },
    ];
    flexZones.forEach(z => {
      boardRoot.appendChild(el("rect", {
        x: sx(z.x), y: sy(BOARD.h), width: sw(z.w), height: sh(BOARD.h),
        fill: "#1f6b45", opacity: "0.55", rx: "0"
      }));
      boardRoot.appendChild(el("text", {
        x: sx(z.x + z.w / 2), y: sy(BOARD.h / 2) - 2, "text-anchor": "middle",
        fill: "#8bc7a3", "font-size": "7", "font-family": "ui-monospace, Consolas, monospace", opacity: "0.7"
      }, [z.label]));
    });

    // Rigid islands labels
    const rigids = [
      { x: 4.5, w: 9.7, label: "RIGID ISLAND A (MCU + RF)" },
      { x: 17.4, w: 3.8, label: "RIGID B" },
      { x: 25.0, w: 6.5, label: "RIGID ISLAND C (POWER)" },
      { x: 34.5, w: 3.3, label: "RIGID D" },
      { x: 39.4, w: 8.6, label: "RIGID ISLAND E (IO / CHARGE)" },
    ];
    rigids.forEach(z => {
      boardRoot.appendChild(el("rect", {
        x: sx(z.x) + 1, y: sy(BOARD.h) + 1, width: sw(z.w) - 2, height: sh(BOARD.h) - 2,
        fill: "none", stroke: "#4da06f", "stroke-width": "0.8", "stroke-dasharray": "3 2", rx: "2", opacity: "0.45"
      }));
      boardRoot.appendChild(el("text", {
        x: sx(z.x + z.w / 2), y: sy(BOARD.h) + 14, "text-anchor": "middle",
        fill: "#7fbf95", "font-size": "6.5", "font-family": "ui-monospace, Consolas, monospace", opacity: "0.85"
      }, [z.label]));
    });

    // Antenna keep-out
    boardRoot.appendChild(el("rect", {
      x: sx(0.3), y: sy(BOARD.h - 0.3), width: sw(4.0), height: sh(BOARD.h - 0.6),
      fill: "rgba(196,122,44,0.10)", stroke: "#d98a3a", "stroke-width": "1", "stroke-dasharray": "4 3", rx: "4"
    }));
    boardRoot.appendChild(el("text", {
      x: sx(2.3), y: sy(0.35), "text-anchor": "middle",
      fill: "#f0c080", "font-size": "7", "font-family": "ui-monospace, Consolas, monospace"
    }, ["KEEP-OUT"]));

    // Bend arrows
    boardRoot.appendChild(el("line", {
      x1: sx(0), y1: sy(BOARD.h) - 28, x2: sx(BOARD.w), y2: sy(BOARD.h) - 28,
      stroke: "#3a5a86", "stroke-width": "1", "stroke-dasharray": "5 4"
    }));
    boardRoot.appendChild(el("text", {
      x: sx(BOARD.w / 2), y: sy(BOARD.h) - 34, "text-anchor": "middle",
      fill: "#7f9dc4", "font-size": "8", "font-family": "system-ui, sans-serif"
    }, ["← wraps around finger (inner circumference ~62.8 mm) →"]));

    // Dimension: total length
    drawDimension(0, -10, BOARD.w, -10, `${BOARD.w} mm total length`, true);
    // Dimension: width
    drawDimVertical(BOARD.w + 4, 0, BOARD.h, `${BOARD.h} mm`);

    // Layer-specific overlays
    if (currentLayer === "power") drawPowerOverlay();
    if (currentLayer === "rf") drawRfOverlay();
    if (currentLayer === "stackup") drawStackupOverlay();

    // Components
    PARTS.filter(p => !p.hidden).forEach(p => drawPart(p));

    // Board edge labels
    boardRoot.appendChild(el("text", { x: sx(-1.5), y: sy(BOARD.h/2) + 3, "text-anchor": "end", fill: "#6f86ab", "font-size": "8", "font-family":"ui-monospace, Consolas, monospace" }, ["ANT END"]));
    boardRoot.appendChild(el("text", { x: sx(BOARD.w + 1.5), y: sy(BOARD.h/2) + 3, "text-anchor": "start", fill: "#6f86ab", "font-size": "8", "font-family":"ui-monospace, Consolas, monospace" }, ["CHARGE/IO END"]));
  }

  function roundedRectPath(x, y, w, h, r) {
    return `M ${x+r} ${y} H ${x+w-r} Q ${x+w} ${y} ${x+w} ${y+r} V ${y+h-r} Q ${x+w} ${y+h} ${x+w-r} ${y+h} H ${x+r} Q ${x} ${y+h} ${x} ${y+h-r} V ${y+r} Q ${x} ${y} ${x+r} ${y} Z`;
  }

  function drawDimension(x1mm, y1mm, x2mm, y2mm, label, above) {
    const x1 = sx(x1mm), x2 = sx(x2mm);
    const y = sy(0) + (above ? -48 : 30) + (y1mm * -1);
    const yy = sy(BOARD.h) - 52;
    boardRoot.appendChild(el("line", { x1, y1: yy, x2, y2: yy, stroke: "#6ea8ff", "stroke-width": "0.8" }));
    boardRoot.appendChild(el("line", { x1, y1: yy-5, x2: x1, y2: yy+5, stroke: "#6ea8ff", "stroke-width": "0.8" }));
    boardRoot.appendChild(el("line", { x1: x2, y1: yy-5, x2: x2, y2: yy+5, stroke: "#6ea8ff", "stroke-width": "0.8" }));
    boardRoot.appendChild(el("text", { x: (x1+x2)/2, y: yy-6, "text-anchor":"middle", fill:"#9cc2ff", "font-size":"9", "font-family":"ui-monospace, Consolas, monospace" }, [label]));
  }
  function drawDimVertical(xmm, y1mm, y2mm, label) {
    const x = sx(xmm) + 18;
    const y1 = sy(y2mm), y2 = sy(y1mm);
    boardRoot.appendChild(el("line", { x1: x, y1, x2: x, y2, stroke: "#6ea8ff", "stroke-width": "0.8" }));
    boardRoot.appendChild(el("line", { x1: x-4, y1, x2: x+4, y2: y1, stroke: "#6ea8ff", "stroke-width": "0.8" }));
    boardRoot.appendChild(el("line", { x1: x-4, y1: y2, x2: x+4, y2: y2, stroke: "#6ea8ff", "stroke-width": "0.8" }));
    boardRoot.appendChild(el("text", { x: x+6, y: (y1+y2)/2 + 3, fill:"#9cc2ff", "font-size":"9", "font-family":"ui-monospace, Consolas, monospace" }, [label]));
  }

  function drawPart(p) {
    const g = el("g", { "data-ref": p.ref, style: "cursor:pointer" });
    const isSel = p.ref === selectedRef;
    const x = sx(p.x), y = sy(p.y + p.h), w = sw(p.w), h = sh(p.h);
    const isTouch = p.group === "touch";
    const fill = isTouch ? "rgba(224,169,79,0.18)" : (p.color + "22");
    const stroke = isSel ? "#ffffff" : p.color;
    const sw2 = isSel ? 2 : 1.2;

    g.appendChild(el("rect", {
      x, y, width: w, height: h, rx: isTouch ? 4 : 2,
      fill, stroke, "stroke-width": sw2,
      filter: isSel ? "url(#glow)" : "none"
    }));

    // pin-1 marker for ICs
    if (["mcu","sensor","power","io","rf"].includes(p.group) && p.w < 5) {
      g.appendChild(el("circle", { cx: x + 3, cy: y + 3, r: 1.8, fill: p.color, opacity: "0.9" }));
    }

    // Label
    const fs = Math.max(5.5, Math.min(8.5, p.w * 1.6));
    const labelY = y + h/2 + 3;
    g.appendChild(el("text", {
      x: x + w/2, y: labelY, "text-anchor": "middle",
      fill: isSel ? "#ffffff" : "#e7f0ff",
      "font-size": String(fs), "font-weight": isSel ? "700" : "500",
      "font-family": "ui-monospace, Consolas, monospace"
    }, [p.ref]));

    // Sub-label below for larger parts
    if (p.w >= 3.5 && p.h >= 2.0) {
      g.appendChild(el("text", {
        x: x + w/2, y: y + h + 10, "text-anchor": "middle",
        fill: "#8ea4c8", "font-size": "5.8", "font-family": "system-ui, sans-serif"
      }, [p.name.length > 14 ? p.name.slice(0, 13) + "…" : p.name]));
    }

    g.addEventListener("click", () => selectPart(p.ref));
    boardRoot.appendChild(g);
  }

  function drawPowerOverlay() {
    const routes = [
      { x1: 46.3, y1: 4.9, x2: 28.0, y2: 4.9, color: "#ffcc66", label: "VBUS" },
      { x1: 28.0, y1: 4.9, x2: 26.8, y2: 3.2, color: "#ffcc66", label: "" },
      { x1: 46.3, y1: 1.4, x2: 29.0, y2: 1.4, color: "#ff8f6b", label: "VBAT" },
      { x1: 29.0, y1: 1.4, x2: 26.8, y2: 2.5, color: "#ff8f6b", label: "" },
      { x1: 26.8, y1: 3.0, x2: 13.0, y2: 3.0, color: "#63d39a", label: "VSYS / 1.8V" },
      { x1: 13.0, y1: 3.0, x2: 12.0, y2: 3.0, color: "#63d39a", label: "" },
      { x1: 26.0, y1: 2.8, x2: 19.3, y2: 2.8, color: "#7fe0a0", label: "" },
      { x1: 26.0, y1: 3.2, x2: 35.8, y2: 3.2, color: "#63d39a", label: "" },
      { x1: 35.8, y1: 3.2, x2: 35.8, y2: 3.0, color: "#63d39a", label: "" },
    ];
    routes.forEach(r => {
      boardRoot.appendChild(el("line", {
        x1: sx(r.x1), y1: sy(r.y1), x2: sx(r.x2), y2: sy(r.y2),
        stroke: r.color, "stroke-width": "2.2", "stroke-linecap": "round", opacity: "0.85"
      }));
      if (r.label) {
        boardRoot.appendChild(el("text", {
          x: sx((r.x1+r.x2)/2), y: sy(r.y1) - 5, "text-anchor":"middle",
          fill: r.color, "font-size":"7", "font-family":"ui-monospace, Consolas, monospace"
        }, [r.label]));
      }
    });
    // Legend note
    boardRoot.appendChild(el("text", { x: sx(24), y: sy(-1.2), "text-anchor":"middle", fill:"#9fb3d4", "font-size":"7.5", "font-family":"system-ui,sans-serif" },
      ["Power flow: Pogo VBUS → nPM1100 → VSYS/1.8V rail → MCU / IMU / haptic / LED. VBAT feeds PMIC and fuel gauge."]));
  }

  function drawRfOverlay() {
    // Keep-out hatch
    for (let i = 0; i < 18; i++) {
      const x0 = 0.3 + i * 0.28;
      boardRoot.appendChild(el("line", {
        x1: sx(x0), y1: sy(5.9), x2: sx(x0 + 2.2), y2: sy(0.3),
        stroke: "#d98a3a", "stroke-width": "0.6", opacity: "0.25"
      }));
    }
    // Feed line
    boardRoot.appendChild(el("line", {
      x1: sx(4.4), y1: sy(3.0), x2: sx(7.2), y2: sy(3.0),
      stroke: "#f0c75e", "stroke-width": "2.5", "stroke-linecap":"round"
    }));
    boardRoot.appendChild(el("line", {
      x1: sx(7.2), y1: sy(3.0), x2: sx(10.2), y2: sy(3.0),
      stroke: "#f0c75e", "stroke-width": "2.5", "stroke-linecap":"round"
    }));
    boardRoot.appendChild(el("text", { x: sx(7.2), y: sy(3.6), "text-anchor":"middle", fill:"#f0c75e", "font-size":"6.5", "font-family":"ui-monospace,Consolas,monospace" }, ["50Ω FEED"]));
    // Pi match box
    boardRoot.appendChild(el("rect", { x: sx(5.0), y: sy(3.9), width: sw(1.8), height: sh(1.8), fill:"none", stroke:"#f0c75e", "stroke-width":"1", rx:"2" }));
    boardRoot.appendChild(el("text", { x: sx(5.9), y: sy(2.75), "text-anchor":"middle", fill:"#ffe3a0", "font-size":"5.5", "font-family":"ui-monospace,Consolas,monospace" }, ["PI MATCH"]));
    // Ground vias fence
    for (let i = 0; i < 6; i++) {
      const gx = 5.0 + i * 1.0;
      boardRoot.appendChild(el("circle", { cx: sx(gx), cy: sy(4.8), r: 2, fill:"none", stroke:"#7fd9a8", "stroke-width":"0.8" }));
      boardRoot.appendChild(el("circle", { cx: sx(gx), cy: sy(1.2), r: 2, fill:"none", stroke:"#7fd9a8", "stroke-width":"0.8" }));
    }
    boardRoot.appendChild(el("text", { x: sx(7.5), y: sy(5.6), "text-anchor":"middle", fill:"#7fd9a8", "font-size":"5.5", "font-family":"ui-monospace,Consolas,monospace" }, ["GND VIA FENCE"]));
    // Radiation indicator
    boardRoot.appendChild(el("path", { d: `M ${sx(1.0)} ${sy(3.0)} Q ${sx(-1.5)} ${sy(4.5)} ${sx(1.0)} ${sy(6.0)}`, fill:"none", stroke:"#f0c75e", "stroke-width":"1", opacity:"0.6" }));
    boardRoot.appendChild(el("path", { d: `M ${sx(0.5)} ${sy(3.2)} Q ${sx(-0.8)} ${sy(4.2)} ${sx(0.5)} ${sy(5.2)}`, fill:"none", stroke:"#f0c75e", "stroke-width":"1", opacity:"0.8" }));
    boardRoot.appendChild(el("text", { x: sx(24), y: sy(-1.2), "text-anchor":"middle", fill:"#9fb3d4", "font-size":"7.5", "font-family":"system-ui,sans-serif" },
      ["RF window: keep copper/battery/metal out of the hatched zone. 50 Ω feed with pi-match and ground via fence."]));
  }

  function drawStackupOverlay() {
    // Replace board view with a stackup diagram
    // dim the board
    boardRoot.appendChild(el("rect", { x: sx(-2), y: sy(BOARD.h+2), width: sw(BOARD.w+4), height: sh(BOARD.h+8), fill: "rgba(8,16,31,0.88)" }));
    const lx = sx(4), ly = sy(BOARD.h) - 10;
    const lw = sw(30), lh = 18;
    const layers = [
      { name: "L1  Signal / components (Cu 18 µm)", color: "#5aa9ff", h: 18 },
      { name: "    Core / prepreg (FR4/PI)", color: "#2a3a4f", h: 10 },
      { name: "L2  Solid GND plane (Cu 18 µm)", color: "#63d39a", h: 18 },
      { name: "    Core (FR4 rigid / PI flex)", color: "#2a3a4f", h: 22 },
      { name: "L3  Power / signal (Cu 18 µm)", color: "#f0b56a", h: 18 },
      { name: "    Prepreg", color: "#2a3a4f", h: 10 },
      { name: "L4  Signal / touch pads (Cu 18 µm)", color: "#e0a94f", h: 18 },
    ];
    let y = ly;
    boardRoot.appendChild(el("text", { x: lx, y: y - 10, fill: "#e8f0ff", "font-size": "11", "font-weight": "700", "font-family":"system-ui,sans-serif" }, ["4-layer rigid-flex stackup (reference)"]));
    layers.forEach(layer => {
      boardRoot.appendChild(el("rect", { x: lx, y, width: lw, height: layer.h, fill: layer.color, opacity: layer.name.includes("Cu") ? "0.35" : "0.18", stroke: layer.color, "stroke-width":"0.8", rx:"2" }));
      boardRoot.appendChild(el("text", { x: lx + 10, y: y + layer.h/2 + 4, fill: "#e7f0ff", "font-size": "8.5", "font-family":"ui-monospace,Consolas,monospace" }, [layer.name]));
      y += layer.h + 2;
    });
    // notes right side
    const notes = [
      "Total rigid thickness: ~0.8 mm",
      "Flex thickness (bend zone): ~0.2 mm",
      "Min trace/space: 0.1 / 0.1 mm (flex)",
      "Min via: 0.2 mm drill (rigid only)",
      "Surface finish: ENIG",
      "Soldermask: black matte, dam between fine pitch",
      "Impedance: 50 Ω SE on L1 over L2 (RF feed)"
    ];
    boardRoot.appendChild(el("text", { x: lx + lw + 40, y: ly + 6, fill: "#9fc5ff", "font-size": "9", "font-weight": "700", "font-family":"system-ui,sans-serif" }, ["Manufacturing notes"]));
    notes.forEach((n, i) => {
      boardRoot.appendChild(el("text", { x: lx + lw + 40, y: ly + 26 + i * 18, fill: "#b9cae6", "font-size": "8.5", "font-family":"system-ui,sans-serif" }, ["• " + n]));
    });
  }

  function selectPart(ref) {
    selectedRef = ref;
    drawBoard();
    renderInspect();
  }

  function renderInspect() {
    const p = PARTS.find(x => x.ref === selectedRef) || PARTS[0];
    inspectRef.textContent = p.ref;
    inspectSub.textContent = p.value;
    inspectBody.innerHTML = `
      <h3 class="inspect-name">${p.name}</h3>
      <p class="inspect-role">${p.role}</p>
      <dl class="kv">
        <dt>Reference</dt><dd>${p.ref}</dd>
        <dt>Package</dt><dd>${p.pkg}</dd>
        <dt>Value</dt><dd>${p.value}</dd>
        <dt>Placement</dt><dd>x=${p.x} mm, y=${p.y} mm (from board origin)</dd>
      </dl>
      <div class="inspect-block">
        <h3>Key specs</h3>
        <ul>${p.specs.map(s => `<li>${s}</li>`).join("")}</ul>
      </div>
      <div class="inspect-block">
        <h3>Design notes</h3>
        <ul><li>${p.notes}</li></ul>
      </div>
      <div class="inspect-block">
        <h3>Nets / pins</h3>
        <div class="pill-row">${p.nets.map(n => `<span class="mini-pill">${n}</span>`).join("")}</div>
      </div>
    `;
  }

  function renderBom() {
    const body = $("bom-body");
    body.innerHTML = BOM.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>$${r[4].toFixed(2)}</td></tr>`).join("");
    const total = BOM.reduce((s, r) => s + r[4], 0);
    $("bom-total").textContent = "$" + total.toFixed(2);
    $("bom-count").textContent = BOM.length + " line items";
  }

  // Schematic
  function drawSchematic() {
    const root = $("sch-root");
    clear(root);
    const W = 1120, H = 520;

    // background grid
    for (let x = 0; x < W; x += 40) root.appendChild(el("line", { x1:x, y1:0, x2:x, y2:H, stroke:"#101a2d", "stroke-width":"1" }));
    for (let y = 0; y < H; y += 40) root.appendChild(el("line", { x1:0, y1:y, x2:W, y2:y, stroke:"#101a2d", "stroke-width":"1" }));

    const blocks = [
      { id:"power", x:60, y:60, w:220, h:150, title:"Power / Charging", ref:"U3 nPM1100 + MAX17048", color:"#63d39a",
        lines:["Pogo VBUS input", "LiPo 40 mAh (VBAT)", "Buck -> 1.8V VDD", "Fuel gauge (I2C)", "NTC / ship mode"] },
      { id:"mcu", x:430, y:50, w:260, h:190, title:"MCU + Radio", ref:"U1 nRF52840 WLCSP", color:"#5aa9ff",
        lines:["Cortex-M4F @ 64 MHz", "BLE 5.0 HID", "SPI / I2C / ADC / GPIO", "32 MHz + 32.768 kHz crystals", "SWD debug pads"] },
      { id:"rf", x:800, y:70, w:230, h:110, title:"RF Front End", ref:"A1 + pi-match", color:"#f0c75e",
        lines:["2.4 GHz chip antenna", "Pi matching network", "50 Ω feed + keep-out"] },
      { id:"imu", x:430, y:310, w:200, h:120, title:"Motion Sensor", ref:"U2 BMI270", color:"#8f7bff",
        lines:["6-axis IMU (SPI)", "Gyro for air mouse", "Tap / wake interrupt"] },
      { id:"haptic", x:700, y:310, w:190, h:120, title:"Haptic", ref:"U5 DRV2605L + LRA", color:"#f0b56a",
        lines:["I2C haptic driver", "Coin LRA Ø4×1.5", "Click/mode feedback"] },
      { id:"io", x:100, y:300, w:240, h:150, title:"User I/O", ref:"TP1-3 + SW1 + D1", color:"#e0a94f",
        lines:["3x capacitive touch pads", "Arm tactile button", "SK6812 status LED", "Pogo charge pads"] },
    ];

    function block(b) {
      root.appendChild(el("rect", { x:b.x, y:b.y, width:b.w, height:b.h, rx:10, fill:"#0f1830", stroke:b.color, "stroke-width":"1.5" }));
      root.appendChild(el("rect", { x:b.x, y:b.y, width:b.w, height:30, rx:10, fill:b.color, opacity:"0.18" }));
      root.appendChild(el("rect", { x:b.x, y:b.y+20, width:b.w, height:10, fill:b.color, opacity:"0.18" })); // square off bottom of header
      root.appendChild(el("text", { x:b.x+12, y:b.y+20, fill:"#eef5ff", "font-size":"13", "font-weight":"700", "font-family":"system-ui,sans-serif" }, [b.title]));
      root.appendChild(el("text", { x:b.x+12, y:b.y+48, fill:b.color, "font-size":"9", "font-family":"ui-monospace,Consolas,monospace" }, [b.ref]));
      b.lines.forEach((l, i) => {
        root.appendChild(el("text", { x:b.x+12, y:b.y+68 + i*16, fill:"#aebdd8", "font-size":"10", "font-family":"system-ui,sans-serif" }, ["• " + l]));
      });
    }
    blocks.forEach(block);

    function wire(x1,y1,x2,y2,color,label,opts={}) {
      const dash = opts.dash || "";
      const marker = opts.marker || "url(#arr2)";
      const midx = (x1+x2)/2, midy = (y1+y2)/2;
      // orthogonal-ish: horizontal then vertical
      const path = opts.path || `M ${x1} ${y1} L ${midx} ${y1} L ${midx} ${y2} L ${x2} ${y2}`;
      root.appendChild(el("path", { d:path, fill:"none", stroke:color, "stroke-width":"1.6", "stroke-dasharray":dash, "marker-end": marker, opacity:"0.9" }));
      if (label) {
        const tx = opts.tx ?? midx + 6;
        const ty = opts.ty ?? midy - 6;
        root.appendChild(el("text", { x:tx, y:ty, fill:color, "font-size":"9", "font-family":"ui-monospace,Consolas,monospace" }, [label]));
      }
    }

    // Power -> MCU
    wire(280, 120, 430, 120, "#63d39a", "1.8V VDD", { marker:"url(#arrG)", path:"M 280 120 L 430 120", tx:330, ty:112 });
    wire(280, 145, 430, 145, "#ffcc66", "VBAT sense", { marker:"url(#arrO)", path:"M 280 145 L 430 145", tx:326, ty:160, dash:"4 3" });

    // MCU -> RF
    wire(690, 105, 800, 105, "#f0c75e", "RF (ANT pin)", { marker:"url(#arrO)", path:"M 690 105 L 800 105", tx:710, ty:97 });

    // MCU <-> IMU
    wire(530, 240, 530, 310, "#8f7bff", "SPI + INT", { path:"M 530 240 L 530 310", tx:536, ty:278 });

    // MCU <-> Haptic
    wire(660, 240, 760, 310, "#f0b56a", "I2C + EN", { path:"M 660 240 L 660 275 L 760 275 L 760 310", tx:668, ty:268 });

    // IO -> MCU
    wire(340, 340, 430, 200, "#e0a94f", "Touch ADC / GPIO / LED", { path:"M 340 340 L 390 340 L 390 200 L 430 200", tx:252, ty:258 });

    // Power -> IO (VBUS/charge)
    wire(170, 210, 170, 300, "#ffcc66", "VBUS", { marker:"url(#arrO)", path:"M 170 210 L 170 300", tx:176, ty:258 });

    // Power -> Haptic (VBAT)
    wire(280, 170, 700, 350, "#ff8f6b", "VBAT", { marker:"url(#arrO)", dash:"4 3", path:"M 280 170 L 360 170 L 360 470 L 730 470 L 730 430", tx:500, ty:462 });

    // I2C bus note
    root.appendChild(el("text", { x: 560, y: 498, "text-anchor":"middle", fill:"#7f93b5", "font-size":"10", "font-family":"system-ui,sans-serif" },
      ["Shared I2C bus: nPM1100 (0x6B) · MAX17048 (0x36) · DRV2605L (0x5A). SPI bus: BMI270. Touch: nRF52840 ADC/COMP."]));
  }

  // Layer buttons
  function setupLayers() {
    const buttons = Array.from(document.querySelectorAll("[data-layer]"));
    buttons.forEach(btn => {
      btn.addEventListener("click", () => {
        buttons.forEach(b => { b.classList.toggle("active", b === btn); b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
        currentLayer = btn.getAttribute("data-layer");
        layerTag.textContent = currentLayer === "stackup" ? "STACKUP" : (currentLayer === "rf" ? "RF VIEW" : (currentLayer === "power" ? "POWER VIEW" : "TOP VIEW"));
        drawBoard();
      });
    });
  }

  // Zoom / pan for board SVG
  function setupZoom() {
    const svg = $("board-svg");
    const viewport = $("board-viewport");
    const label = $("zoom-label");
    const base = { x: 0, y: 0, w: 1100, h: 420 };
    const vb = { ...base };
    let dragging = false;
    let last = null;

    function apply() {
      svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
      const pct = Math.round((base.w / vb.w) * 100);
      if (label) label.textContent = pct + "%";
    }

    function zoomAt(clientX, clientY, factor) {
      const rect = svg.getBoundingClientRect();
      const px = (clientX - rect.left) / rect.width;
      const py = (clientY - rect.top) / rect.height;
      const newW = Math.min(base.w * 2, Math.max(base.w * 0.15, vb.w * factor));
      const newH = Math.min(base.h * 2, Math.max(base.h * 0.15, vb.h * factor));
      const dx = (vb.w - newW) * px;
      const dy = (vb.h - newH) * py;
      vb.w = newW; vb.h = newH;
      vb.x += dx; vb.y += dy;
      clamp();
      apply();
    }

    function clamp() {
      // allow some overscroll but keep board somewhat in view
      const maxX = base.x + base.w - vb.w * 0.2;
      const minX = base.x - vb.w * 0.8;
      const maxY = base.y + base.h - vb.h * 0.2;
      const minY = base.y - vb.h * 0.8;
      vb.x = Math.max(minX, Math.min(maxX, vb.x));
      vb.y = Math.max(minY, Math.min(maxY, vb.y));
    }

    function reset() { Object.assign(vb, base); apply(); }

    $("zoom-in").addEventListener("click", () => {
      const r = svg.getBoundingClientRect();
      zoomAt(r.left + r.width/2, r.top + r.height/2, 0.8);
    });
    $("zoom-out").addEventListener("click", () => {
      const r = svg.getBoundingClientRect();
      zoomAt(r.left + r.width/2, r.top + r.height/2, 1.25);
    });
    $("zoom-reset").addEventListener("click", reset);

    viewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 0.85 : 1.18;
      zoomAt(e.clientX, e.clientY, factor);
    }, { passive: false });

    svg.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      last = { x: e.clientX, y: e.clientY };
      svg.setPointerCapture(e.pointerId);
      svg.style.cursor = "grabbing";
    });
    svg.addEventListener("pointermove", (e) => {
      if (!dragging || !last) return;
      const rect = svg.getBoundingClientRect();
      const dx = (e.clientX - last.x) * (vb.w / rect.width);
      const dy = (e.clientY - last.y) * (vb.h / rect.height);
      vb.x -= dx; vb.y -= dy;
      last = { x: e.clientX, y: e.clientY };
      clamp();
      apply();
    });
    function endDrag(e) {
      dragging = false; last = null; svg.style.cursor = "grab";
      if (e && e.pointerId !== undefined) { try { svg.releasePointerCapture(e.pointerId); } catch(_) {} }
    }
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointerleave", endDrag);
    svg.addEventListener("pointercancel", endDrag);

    svg.style.cursor = "grab";
    svg.style.touchAction = "none";
    apply();
  }

  // init
  renderBom();
  setupLayers();
  setupZoom();
  drawBoard();
  renderInspect();
  drawSchematic();
})();
