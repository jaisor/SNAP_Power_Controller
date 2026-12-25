// SPDX-License-Identifier: MIT
// Generates the v2.0 schematic (BQ24650 multi-chemistry solar charger) for KiCad 10.
// Usage: node tools/gen-schematic.js [project dir, default: repo root]
// KiCad's symbol folder is found automatically; set KICAD_SYMBOL_DIR to override it.
// Writes SNAP_Power_Controller.kicad_sch and SolarNode.kicad_sym. Close both in KiCad first.
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

const LIBDIR = [
  process.env.KICAD_SYMBOL_DIR,
  "C:/Program Files/KiCad/10.0/share/kicad/symbols",
  "/usr/share/kicad/symbols",
  "/Applications/KiCad/KiCad.app/Contents/SharedSupport/symbols",
].find((d) => d && fs.existsSync(d));
if (!LIBDIR) throw new Error("KiCad symbol folder not found: set KICAD_SYMBOL_DIR");
const PROJ = process.argv[2] || ".";
const NAME = "SNAP_Power_Controller";
const SCH = path.join(PROJ, NAME + ".kicad_sch");
// Deterministic UUIDs keyed by what an item is (symbol ref, wire endpoints, ...), so
// regenerating keeps symbol identities stable for the PCB links and keeps git diffs small.
function uuid(key) {
  const h = crypto.createHash("sha1").update(`${NAME}/${key}`).digest("hex");
  const variant = (8 | (parseInt(h[16], 16) & 3)).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const r = (v) => Math.round(v * 1e4) / 1e4;

// ---------- s-expression helpers ----------
function block(text, i) {
  let d = 0;
  for (let j = i; j < text.length; j++) {
    if (text[j] === "(") d++;
    else if (text[j] === ")" && --d === 0) return text.slice(i, j + 1);
  }
  throw new Error("unbalanced at " + i);
}
function findSym(text, name) {
  const k = text.indexOf(`\n\t(symbol "${name}"\n`);
  if (k < 0) throw new Error("symbol not found: " + name);
  return block(text, k + 2);
}
// Returns a library symbol with derived ("extends") symbols flattened, renamed to lib:name.
function libSymbol(lib, name) {
  const text = fs.readFileSync(`${LIBDIR}/${lib}.kicad_sym`, "utf8").replace(/\r\n/g, "\n");
  let s = findSym(text, name);
  const ext = s.match(/\(extends "([^"]+)"\)/);
  if (ext) {
    let base = findSym(text, ext[1]);
    for (const m of s.matchAll(/\(property "([^"]+)"/g)) {
      const dprop = block(s, m.index);
      const bi = base.indexOf(`(property "${m[1]}"`);
      if (bi >= 0) base = base.replace(block(base, bi), () => dprop);
      else base = base.replace(/\n\t\t\(symbol "/, () => `\n\t\t${dprop}\n\t\t(symbol "`);
    }
    base = base
      .replace(`(symbol "${ext[1]}"`, `(symbol "${name}"`)
      .split(`(symbol "${ext[1]}_`).join(`(symbol "${name}_`);
    s = base;
  }
  return s.replace(`(symbol "${name}"`, `(symbol "${lib}:${name}"`);
}
// Pin positions by number, with the unit each pin belongs to (0 or 1 for single-unit symbols).
function pinsOf(symText) {
  const out = {};
  const units = [...symText.matchAll(/\(symbol "[^"]*_(\d+)_\d+"/g)].map((m) => ({ at: m.index, unit: +m[1] }));
  for (const m of symText.matchAll(/\(pin \w+ \w+\s*\(at ([-\d.]+) ([-\d.]+) (\d+)\)[\s\S]*?\(number "([^"]*)"/g)) {
    const u = units.filter((x) => x.at < m.index).pop();
    out[m[4]] = { x: +m[1], y: +m[2], unit: u ? u.unit : 1 };
  }
  return out;
}

const fx = (s) => `(effects\n\t\t\t\t(font\n\t\t\t\t\t(size 1.27 1.27)\n\t\t\t\t)\n\t\t\t)`;
function libProp(name, value, x, y, hide, justify) {
  return `\t\t(property "${name}" "${value}"
			(at ${x} ${y} 0)
			${hide ? "(hide yes)\n\t\t\t" : ""}(effects
				(font
					(size 1.27 1.27)
				)${justify ? `\n\t\t\t\t(justify ${justify})` : ""}
			)
		)`;
}
function libPin(type, x, y, ang, name, num) {
  return `\t\t\t(pin ${type} line
				(at ${x} ${y} ${ang})
				(length 2.54)
				(name "${name}"
					${fx().replace(/\n\t/g, "\n\t\t\t")}
				)
				(number "${num}"
					${fx().replace(/\n\t/g, "\n\t\t\t")}
				)
			)`;
}

// ---------- project symbols ----------
// A boxed IC: pins = [type, x, y, angle, name, number], box = [x1, y1, x2, y2] (library Y is up).
function boxSymbol({ name, fp, ds, desc, kw, fpFilter, box, pins }) {
  const [x1, y1, x2, y2] = box;
  return `\t(symbol "${name}"
		(pin_names
			(offset 1.016)
		)
		(exclude_from_sim no)
		(in_bom yes)
		(on_board yes)
${libProp("Reference", "U", x1, y1 + 1.27, false, "left")}
${libProp("Value", name, x2, y1 + 1.27, false, "right")}
${libProp("Footprint", fp, 0, y2 - 6.35, true)}
${libProp("Datasheet", ds, 0, y2 - 8.89, true)}
${libProp("Description", desc, 0, 0, true)}
${libProp("ki_keywords", kw, 0, 0, true)}
${libProp("ki_fp_filters", fpFilter, 0, 0, true)}
		(symbol "${name}_0_1"
			(rectangle
				(start ${x1} ${y1})
				(end ${x2} ${y2})
				(stroke
					(width 0.254)
					(type default)
				)
				(fill
					(type background)
				)
			)
		)
		(symbol "${name}_1_1"
${pins.map((p) => libPin(...p)).join("\n")}
		)
		(embedded_fonts no)
	)`;
}
const PROJECT_SYMBOLS = {
  // TI SLVSF14, table 6-1 (DRL package)
  TPS61023: boxSymbol({
    name: "TPS61023",
    fp: "SolarNode:SOT-563_NarrowPads",
    ds: "https://www.ti.com/lit/ds/symlink/tps61023.pdf",
    desc: "3.7A boost converter, 0.5-5.5V input, 2.2-5.5V output, true load disconnect, SOT-563",
    kw: "boost converter step-up",
    fpFilter: "SOT?563*",
    box: [-7.62, 7.62, 7.62, -7.62],
    pins: [
      ["power_in", -10.16, 2.54, 0, "VIN", "3"],
      ["input", -10.16, -2.54, 0, "EN", "2"],
      ["passive", 0, 10.16, 270, "SW", "5"],
      ["power_out", 10.16, 2.54, 180, "VOUT", "6"],
      ["input", 10.16, -2.54, 180, "FB", "1"],
      ["power_in", 0, -10.16, 90, "GND", "4"],
    ],
  }),
  // TI SBVS172, pin configuration (DRY package). "P" = push-pull, active-high output.
  TPS3895P: boxSymbol({
    name: "TPS3895P",
    fp: "Package_SON:Texas_USON-6_1x1.45mm_P0.5mm_SMD",
    ds: "https://www.ti.com/lit/ds/symlink/tps3895.pdf",
    desc: "Adjustable voltage supervisor, 0.5V sense threshold, capacitor-set delay, push-pull active-high output, USON-6",
    kw: "supervisor voltage detector",
    fpFilter: "Texas*USON*1x1.45mm*",
    box: [-10.16, 10.16, 10.16, -10.16],
    pins: [
      ["input", -12.7, 2.54, 0, "SENSE", "3"],
      ["passive", -12.7, -5.08, 0, "CT", "5"],
      ["power_in", -5.08, 12.7, 270, "VCC", "6"],
      ["input", 5.08, 12.7, 270, "ENABLE", "1"],
      ["output", 12.7, -2.54, 180, "SENSE_OUT", "4"],
      ["power_in", 0, -12.7, 90, "GND", "2"],
    ],
  }),
};

// ---------- symbol registry ----------
const SYMS = {};
function useSym(libId) {
  if (SYMS[libId]) return SYMS[libId];
  const [lib, name] = libId.split(":");
  const text = lib === "SolarNode" ? PROJECT_SYMBOLS[name].replace(`(symbol "${name}"`, `(symbol "SolarNode:${name}"`) : libSymbol(lib, name);
  return (SYMS[libId] = { text, pins: pinsOf(text) });
}

// ---------- placement ----------
// Library coords are Y-up; schematic is Y-down. Angle rotates counter-clockwise on screen.
function xf(p, rot, mirror) {
  let x = p.x, y = -p.y;
  for (let i = 0; i < ((rot / 90) % 4); i++) [x, y] = [y, -x];
  if (mirror === "y") x = -x;
  return { x, y };
}
const PARTS = [];
let pwrN = 0, flgN = 0;
function place(ref, libId, x, y, o = {}) {
  const sym = useSym(libId);
  const part = { ref, libId, x: r(x), y: r(y), rot: o.rot || 0, mirror: o.mirror, unit: o.unit || 1, o, sym };
  part.pin = (n) => {
    if (!sym.pins[n]) throw new Error(`${ref} has no pin ${n}`);
    const p = xf(sym.pins[n], part.rot, part.mirror);
    return { x: r(part.x + p.x), y: r(part.y + p.y) };
  };
  PARTS.push(part);
  return part;
}
function placeByPin(ref, libId, pinNum, at, o = {}) {
  const p = xf(useSym(libId).pins[pinNum], o.rot || 0, o.mirror);
  return place(ref, libId, at.x - p.x, at.y - p.y, o);
}

const WIRES = [], LABELS = [], JUNCTIONS = [], TEXTS = [], NOCONNECTS = [];
const P = (x, y) => ({ x: r(x), y: r(y) });
function wire(...pts) {
  for (let i = 0; i < pts.length - 1; i++) WIRES.push([pts[i], pts[i + 1]]);
  return pts[pts.length - 1];
}
const junction = (...ps) => JUNCTIONS.push(...ps);
const noConnect = (p) => NOCONNECTS.push(p);
const label = (name, at, ang = 0) => LABELS.push({ name, at, ang });
const text = (x, y, s, size = 1.27) => TEXTS.push({ at: P(x, y), text: Array.isArray(s) ? s.join("\\n") : s, size });
const DIRS = { right: [1, 0, 0], left: [-1, 0, 180], up: [0, -1, 90], down: [0, 1, 270] };
function stub(from, dir, name, len = 2.54) {
  const [dx, dy, ang] = DIRS[dir];
  const end = P(from.x + dx * len, from.y + dy * len);
  wire(from, end);
  label(name, end, ang);
  return end;
}
function gnd(at, rot = 0) {
  pwrN++;
  return place(`#PWR0${String(pwrN).padStart(2, "0")}`, "power:GND", at.x, at.y, { value: "GND", power: true, rot });
}
function flag(at, rot) {
  flgN++;
  return place(`#FLG0${String(flgN).padStart(2, "0")}`, "power:PWR_FLAG", at.x, at.y, { value: "PWR_FLAG", power: true, rot });
}

const FP = {
  r0402: "Resistor_SMD:R_0402_1005Metric",
  r0603: "Resistor_SMD:R_0603_1608Metric",
  r1206: "Resistor_SMD:R_1206_3216Metric",
  c0402: "Capacitor_SMD:C_0402_1005Metric",
  c0603: "Capacitor_SMD:C_0603_1608Metric",
  c0805: "Capacitor_SMD:C_0805_2012Metric",
  c1206: "Capacitor_SMD:C_1206_3216Metric",
  led: "LED_SMD:LED_0603_1608Metric",
  sot23: "Package_TO_SOT_SMD:SOT-23",
  sot363: "Package_TO_SOT_SMD:SOT-363_SC-70-6",
  // 1N5819W in SOD-123. KiCad has no symbol for it, so these use the 1N5819WS symbol (same pins).
  sod123: "Diode_SMD:D_SOD-123",
  // Micro JST 1.25 (Molex PicoBlade-compatible) headers; mate with 51021 female cable housings.
  pico2: "Connector_Molex:Molex_PicoBlade_53047-0210_1x02_P1.25mm_Vertical",
  pico4: "Connector_Molex:Molex_PicoBlade_53047-0410_1x04_P1.25mm_Vertical",
  // The same header plus back-side wire pads (project library).
  solarBelow: "SolarNode:PicoBlade_1x02_WirePads_Below",
  solarAbove: "SolarNode:PicoBlade_1x02_WirePads_Above",
  hdr2: "Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical",
  hdr3: "Connector_PinHeader_2.54mm:PinHeader_1x03_P2.54mm_Vertical",
  jumper2: "Jumper:SolderJumper-2_P1.3mm_Open_RoundedPad1.0x1.5mm",
  jumper3: "Jumper:SolderJumper-3_P1.3mm_Open_RoundedPad1.0x1.5mm",
  dip4: "Button_Switch_SMD:SW_DIP_SPSTx04_Slide_KingTek_DSHP04TS_W7.62mm_P1.27mm",
};
const R = (ref, pin, at, value, o = {}) => placeByPin(ref, "Device:R", pin, at, { value, fp: FP.r0402, ...o });
const C = (ref, at, value, o = {}) => placeByPin(ref, "Device:C", "1", at, { value, fp: FP.c0402, ...o });
const SCHOTTKY = { value: "1N5819W", fp: FP.sod123 };
const POWER_NFET = { value: "IRLML0030", fp: FP.sot23, mpn: "IRLML0030TRPBF", lcsc: "C67272" };
const DUAL_NFET = { value: "BSS138DW", fp: FP.sot363, mpn: "BSS138DW-7-F", lcsc: "C154900" };

// ============================================================ solar inputs and buck stage
const RAIL = 50.8;
text(17.78, 24.13, "Solar inputs and buck power stage", 2);

// Up to four solar inputs, each OR-ed onto PV through its own Schottky.
const BUS_X = 50.8;
const taps = [];
for (let i = 0; i < 4; i++) {
  const y = 60.96 + i * 12.7;
  const J = place(`J${i + 1}`, "Connector_Generic:Conn_01x02", 25.4, y, { mirror: "y", value: "Solar", fp: i < 2 ? FP.solarBelow : FP.solarAbove });
  const D = placeByPin(`D${i + 5}`, "Diode:1N5819WS", "2", P(35.56, y), { rot: 180, ...SCHOTTKY });
  wire(J.pin("1"), D.pin("2"));
  wire(D.pin("1"), P(BUS_X, y));
  gnd(J.pin("2"));
  taps.push(P(BUS_X, y));
}
wire(P(BUS_X, RAIL), ...taps);
junction(...taps.slice(0, -1));
label("PV", taps[0]);
wire(P(25.4, 38.1), P(25.4, 40.64));
flag(P(25.4, 38.1));
gnd(P(25.4, 40.64));

// Solar current shunt (INA3221 channel 2): PV -> R7 -> VIN
const R7 = R("R7", "1", P(BUS_X, RAIL), "0.1R 1%", { rot: 90, fp: FP.r1206, textAbove: true });
const C1 = C("C1", P(67.31, RAIL), "10uF/50V", { fp: FP.c1206 });
gnd(C1.pin("2"));
const C5 = C("C5", P(83.82, RAIL), "100nF/50V", { fp: FP.c0603 });
gnd(C5.pin("2"));
const R3 = R("R3", "1", P(99.06, RAIL), "200k 1%");
const R4 = R("R4", "1", R3.pin("2"), "61.9k 1%");
gnd(R4.pin("2"));
// Panel-voltage jumper: middle pad = MPPSET, pad 3 -> R11 -> VIN, pad 1 -> R12 -> GND.
const R11 = R("R11", "1", P(124.46, RAIL), "1.43M 1%");
const JP2 = placeByPin("JP2", "Jumper:SolderJumper_3_Open", "3", P(124.46, 59.69), { rot: 90, mirror: "y", value: "PANEL_V", fp: FP.jumper3, textAt: { ref: [5.08, -1.27], val: [7.62, 1.27] } });
wire(R11.pin("2"), JP2.pin("3"));
const R12 = R("R12", "1", wire(JP2.pin("1"), P(124.46, 71.12)), "47.5k 1%");
gnd(R12.pin("2"));
const mpp = R3.pin("2");
wire(mpp, P(119.38, mpp.y), P(119.38, JP2.pin("2").y), JP2.pin("2"));
junction(mpp);
label("MPPSET", P(110.49, mpp.y));

// Synchronous buck: Q1 high side, Q3 low side, D2 carries the current while the chip runs
// non-synchronously (below about 50 mA, or 100 mA with the 0.8 A setting).
const Q1 = placeByPin("Q1", "Transistor_FET:Q_NMOS_GSD", "3", P(134.62, RAIL), { rot: 90, ...POWER_NFET, textAt: { ref: [0, -5.72], val: [0, -8.26] } });
wire(R7.pin("2"), P(63.5, RAIL), C1.pin("1"), C5.pin("1"), R3.pin("1"), R11.pin("1"), Q1.pin("3"));
junction(P(63.5, RAIL), C1.pin("1"), C5.pin("1"), R3.pin("1"), R11.pin("1"));
flag(P(63.5, RAIL));
label("VIN", P(110.49, RAIL));
stub(Q1.pin("1"), "down", "HIDRV");
const SW = P(160.02, RAIL);
const Q3 = placeByPin("Q3", "Transistor_FET:Q_NMOS_GSD", "3", P(SW.x, 55.88), { ...POWER_NFET, textAt: { ref: [-7.62, -6.35], val: [-10.16, -3.81] } });
wire(SW, Q3.pin("3"));
gnd(Q3.pin("2"));
stub(Q3.pin("1"), "left", "LODRV");
const D2 = placeByPin("D2", "Diode:1N5819WS", "1", P(170.18, RAIL), { rot: 270, ...SCHOTTKY });
gnd(D2.pin("2"));
const L1 = placeByPin("L1", "Device:L", "1", P(182.88, RAIL), { rot: 90, value: "15uH", fp: "Inductor_SMD:L_Bourns_SRN6045TA", mpn: "SRN6045TA-150M" });
wire(Q1.pin("2"), P(149.86, RAIL), SW, D2.pin("1"), L1.pin("1"));
label("SW", P(149.86, RAIL));
junction(SW, D2.pin("1"));

// Charge current shunt: ISNS -> R5 -> VBAT
const ISNS = P(195.58, RAIL);
wire(L1.pin("2"), ISNS);
stub(ISNS, "up", "ISNS", 5.08);
const R5 = R("R5", "1", P(200.66, RAIL), "0.1R 1%", { rot: 90, fp: FP.r1206 });
wire(ISNS, R5.pin("1"));
junction(ISNS);
const VB = P(213.36, RAIL);
const C3 = C("C3", P(220.98, RAIL), "10uF/25V", { fp: FP.c1206 });
gnd(C3.pin("2"));
wire(R5.pin("2"), VB, C3.pin("1"));
stub(VB, "up", "VBAT", 5.08);
junction(VB, C3.pin("1"));
flag(P(228.6, RAIL));
junction(P(228.6, RAIL));

// Off-board panel switches: J7 isolates the cell, J8 switches only the load.
const J7 = placeByPin("J7", "Connector_Generic:Conn_01x02", "1", P(246.38, RAIL), { value: "SW_BATT", fp: FP.hdr2 });
wire(C3.pin("1"), J7.pin("1"));
stub(J7.pin("2"), "left", "BATT+", 5.08);

// Battery current shunt (INA3221 channel 1): BATT+ -> R6 -> BAT_CELL -> Q2 -> J5
const R6 = R("R6", "1", P(226.06, 71.12), "0.1R 1%", { rot: 90, fp: FP.r1206, textAbove: true });
stub(R6.pin("1"), "left", "BATT+");
const cell = P(236.22, 71.12);
wire(R6.pin("2"), cell);
stub(cell, "up", "BAT_CELL", 5.08);
junction(cell);
const J5 = placeByPin("J5", "Connector_Generic:Conn_01x02", "1", P(246.38, 71.12), { value: "Battery_1S", fp: FP.pico2 });
const j5Gnd = wire(J5.pin("2"), P(243.84, J5.pin("2").y), P(243.84, 78.74));
gnd(j5Gnd);
// Q2: reverse-battery protection, rated at Vgs = -1.8 V so it still turns on from an empty LTO cell.
const Q2 = placeByPin("Q2", "Transistor_FET:AO3401A", "3", J5.pin("1"), { rot: 90, mirror: "y", value: "AO3415A", desc: "-20V P-channel MOSFET, 65 mOhm max at Vgs = -1.8V, SOT-23", ds: "https://www.aosmd.com/pdfs/datasheet/AO3415A.pdf", mpn: "AO3415A", lcsc: "C133233", textAt: { ref: [-6.35, 1.27], val: [-6.86, 3.81] } });
if (Q2.pin("2").x !== cell.x || Q2.pin("2").y !== cell.y) throw new Error("Q2 source is not on BAT_CELL");
wire(Q2.pin("1"), j5Gnd);
junction(j5Gnd);

const J8 = placeByPin("J8", "Connector_Generic:Conn_01x02", "1", P(246.38, 90.17), { value: "SW_LOAD", fp: FP.hdr2 });
stub(J8.pin("1"), "left", "VBAT", 5.08);
stub(J8.pin("2"), "left", "LOAD_SW", 5.08);

// ---------- charge current select: 0.4 A open, 0.8 A with SW1 pole 4 closed
text(144.78, 78.74, "Charge current: 0.4A, or 0.8A with SW1-4 on", 1.5);
const srp = P(170.18, 88.9);
const R10 = R("R10", "1", P(157.48, 88.9), "4.99R 1%", { rot: 90, textAbove: true });
stub(R10.pin("1"), "left", "ISNS");
const R13 = R("R13", "1", P(193.04, 88.9), "4.99R 1%", { rot: 90, textAbove: true });
const C13 = C("C13", srp, "100nF/25V");
const C9 = C("C9", P(187.96, 88.9), "100nF");
wire(R10.pin("2"), srp, C9.pin("1"), R13.pin("1"));
junction(srp, C9.pin("1"));
label("SRP", P(173.99, 88.9));
stub(R13.pin("2"), "right", "I_SEL");
gnd(C13.pin("2"));
const C10 = C("C10", C9.pin("2"), "100nF/25V");
stub(C9.pin("2"), "right", "VBAT", 10.16);
junction(C9.pin("2"));
gnd(C10.pin("2"));

// ============================================================ INA3221 power monitor
// All shunts 0.1R, which Meshtastic and MeshCore assume. Bus voltage is read at each IN- pin.
//   CH1: IN+ = BATT+, IN- = BAT_CELL -> battery current (+ charging), bus = cell voltage
//   CH2: IN+ = PV,    IN- = VIN      -> total solar current, bus = VIN
text(281.94, 24.13, "I2C power monitor (0x42)", 2);
const IX = 312.42, IY = 66.04;
const U2 = place("U2", "Power_Management:INA3221", IX, IY, { value: "INA3221", mpn: "INA3221AIRGVR", icText: [-7.62, 7.62, -20.32] });
stub(U2.pin("12"), "left", "BATT+", 5.08);
stub(U2.pin("11"), "left", "BAT_CELL", 5.08);
stub(U2.pin("15"), "left", "PV", 5.08);
stub(U2.pin("14"), "left", "VIN", 5.08);
// Channel 3 is unused: inputs tied together and to GND.
const ch3 = P(IX - 17.78, U2.pin("1").y);
wire(U2.pin("2"), P(ch3.x, U2.pin("2").y), ch3, P(ch3.x, ch3.y + 2.54));
wire(U2.pin("1"), ch3);
junction(ch3);
gnd(P(ch3.x, ch3.y + 2.54));
stub(U2.pin("4"), "up", "VCC_MCU", 5.08);
stub(U2.pin("16"), "up", "VCC_MCU", 5.08);
gnd(U2.pin("3"));
gnd(U2.pin("17")); // exposed pad
stub(U2.pin("7"), "right", "SDA", 5.08);
stub(U2.pin("6"), "right", "SCL", 5.08);
stub(U2.pin("5"), "right", "SDA", 5.08); // A0 = SDA -> 0x42
["8", "9", "10", "13"].forEach((n) => noConnect(U2.pin(n)));
const C6 = C("C6", P(340.36, 55.88), "100nF");
stub(C6.pin("1"), "up", "VCC_MCU");
gnd(C6.pin("2"));
const R8 = R("R8", "1", P(353.06, 57.15), "10k");
stub(R8.pin("1"), "up", "VCC_MCU");
stub(R8.pin("2"), "down", "SDA");
const R9 = R("R9", "1", P(365.76, 57.15), "10k");
stub(R9.pin("1"), "up", "VCC_MCU");
stub(R9.pin("2"), "down", "SCL");
const J9 = placeByPin("J9", "Connector_Generic:Conn_01x04", "1", P(393.7, 58.42), { value: "I2C_MCU", fp: FP.pico4, textAt: { ref: [0, -5.08], val: [0, 7.62] } });
const vccMcu = P(383.54, 58.42);
wire(J9.pin("1"), vccMcu);
label("VCC_MCU", P(384.81, 58.42));
wire(vccMcu, P(vccMcu.x, 53.34));
flag(P(vccMcu.x, 53.34));
wire(J9.pin("2"), P(383.54, J9.pin("2").y), P(383.54, 68.58));
gnd(P(383.54, 68.58));
label("SCL", J9.pin("3"), 180);
label("SDA", J9.pin("4"), 180);

// ============================================================ BQ24650 charger
text(17.78, 111.76, "BQ24650 charger", 2);
const U1 = place("U1", "Battery_Management:BQ24650", 63.5, 147.32, { value: "BQ24650", mpn: "BQ24650RVAR", lcsc: "C53712", icText: [-6.35, 7.62, -21.59] });
// VCC filter: VIN -> 10R -> 1uF
const vcc = P(63.5, 119.38);
const R2 = R("R2", "1", P(27.94, 119.38), "10R", { rot: 90, fp: FP.r0603 });
stub(R2.pin("1"), "left", "VIN");
const C2 = C("C2", P(41.91, 119.38), "1uF/50V", { fp: FP.c0603 });
wire(R2.pin("2"), C2.pin("1"), vcc, U1.pin("1"));
junction(C2.pin("1"));
flag(vcc);
junction(vcc);
gnd(C2.pin("2"));
// VREF: 3.3 V from the chip while VCC is present; supplies the NTC divider and the LEDs
const vref = P(25.4, U1.pin("6").y);
const C8 = C("C8", vref, "1uF/10V");
const vrefTee = P(48.26, vref.y);
wire(U1.pin("6"), vrefTee, vref);
wire(U1.pin("7"), P(48.26, U1.pin("7").y), vrefTee); // TERM_EN high: charge termination on
junction(vrefTee);
label("VREF", P(38.1, vref.y));
gnd(C8.pin("2"));
stub(U1.pin("2"), "left", "MPPSET", 5.08);
gnd(U1.pin("11"));
stub(U1.pin("15"), "right", "HIDRV", 5.08);
stub(U1.pin("14"), "right", "SW", 5.08);
stub(U1.pin("13"), "right", "LODRV", 5.08);
stub(U1.pin("10"), "right", "SRP", 5.08);
stub(U1.pin("9"), "right", "VBAT", 5.08);
stub(U1.pin("8"), "right", "VFB", 5.08);
stub(U1.pin("4"), "right", "TS", 5.08);
stub(U1.pin("3"), "right", "STAT1", 5.08);
stub(U1.pin("5"), "right", "STAT2", 5.08);
// Bootstrap: REGN -> D1 -> BTST, C4 from BTST to the switch node
const btst = P(101.6, U1.pin("16").y);
const C4 = placeByPin("C4", "Device:C", "2", btst, { value: "100nF/25V", fp: FP.c0402 });
stub(C4.pin("1"), "up", "SW");
const D1 = placeByPin("D1", "Diode:1N5819WS", "1", P(114.3, btst.y), { rot: 270, ...SCHOTTKY });
wire(U1.pin("16"), btst, D1.pin("1"));
junction(btst);
const regn = P(96.52, D1.pin("2").y);
wire(U1.pin("12"), P(93.98, U1.pin("12").y), P(93.98, regn.y), regn, D1.pin("2"));
label("REGN", P(102.87, regn.y));
const C7 = C("C7", regn, "1uF/10V");
junction(regn);
gnd(C7.pin("2"));
// Status LEDs. The trace between R1 and the anodes is the LED cut point (no component).
const R1 = R("R1", "1", P(109.22, 157.48), "2.2k");
stub(R1.pin("1"), "up", "VREF");
const D4 = placeByPin("D4", "Device:LED", "2", P(109.22, 167.64), { rot: 90, value: "RED", fp: FP.led });
const D3 = placeByPin("D3", "Device:LED", "2", P(123.19, 167.64), { rot: 90, value: "GREEN", fp: FP.led });
wire(R1.pin("2"), D4.pin("2"), D3.pin("2"));
junction(D4.pin("2"));
stub(D4.pin("1"), "down", "STAT1");
stub(D3.pin("1"), "down", "STAT2");

// ============================================================ settings: DIP switch and feedback
text(140.97, 111.76, "Battery settings (SW1)", 2);
const SW1 = place("SW1", "Switch:SW_DIP_x04", 162.56, 124.46, { value: "DSHP04TS", fp: FP.dip4, mpn: "DSHP04TSGET", lcsc: "C40736", textAt: { ref: [0, -9.53], val: [0, 8.89] } });
stub(SW1.pin("1"), "left", "VBAT", 5.08);
stub(SW1.pin("2"), "left", "VBAT", 5.08);
stub(SW1.pin("3"), "left", "V_MAX", 5.08);
stub(SW1.pin("4"), "left", "I_SEL", 5.08);
stub(SW1.pin("8"), "right", "CHEM_A", 5.08);
stub(SW1.pin("7"), "right", "CHEM_B", 5.08);
wire(SW1.pin("6"), P(187.96, SW1.pin("6").y), P(187.96, 130.81));
gnd(P(187.96, 130.81));
stub(SW1.pin("5"), "right", "VBAT", 5.08);

// Setting table, one text per column.
const TX = [195.58, 213.36, 219.71, 226.06, 236.22], TY = 118.11;
const col = (i, rows) => text(TX[i], TY + 1.27 * 1.62 * (rows.length - 1), rows);
col(0, ["Cell", "LTO", "LiFePO4", "Li-ion"]);
col(1, ["1", "off", "ON", "ON"]);
col(2, ["2", "off", "off", "ON"]);
col(3, ["3 off", "2.60V", "3.40V", "4.00V"]);
col(4, ["3 ON", "2.79V", "3.59V", "4.19V"]);
text(195.58, 135.89, ["4 off = 0.4A, 4 ON = 0.8A. As supplied: all off.", "An open contact always means a lower voltage or current."]);

// Charge voltage: VBAT = 2.1V x (1 + R14 / Rbottom). R15 is always in; SW1 adds the others.
const FBY = 153.67;
const R14 = R("R14", "2", P(152.4, FBY), "200k 0.1%", { fp: FP.r0603 });
const C11 = placeByPin("C11", "Device:C", "2", P(143.51, FBY), { value: "22pF", fp: FP.c0402, textAt: { ref: [-5.08, -1.27], val: [-5.08, 1.27] } });
wire(C11.pin("1"), R14.pin("1"));
stub(R14.pin("1"), "up", "VBAT");
junction(R14.pin("1"));
const R15 = R("R15", "1", P(152.4, FBY), "845k 0.1%", { fp: FP.r0603 });
gnd(R15.pin("2"));
const R16 = R("R16", "1", P(180.34, FBY), "523k 0.1%", { fp: FP.r0603 });
const R17 = R("R17", "1", P(208.28, FBY), "698k 0.1%", { fp: FP.r0603 });
const R18 = R("R18", "1", P(223.52, FBY), "2.21M 1%", { fp: FP.r0603 });
wire(C11.pin("2"), R14.pin("2"), R16.pin("1"), R17.pin("1"), R18.pin("1"));
junction(R14.pin("2"), R16.pin("1"), R17.pin("1"));
label("VFB", P(171.45, FBY));
stub(R18.pin("2"), "down", "V_MAX");
// Dual N-FETs: unit 1 switches the charge-voltage leg, unit 2 the load-cutoff leg.
function chemFet(ref, unit, leg, net) {
  const [d, g, s] = unit === 1 ? ["6", "2", "1"] : ["3", "5", "4"];
  const Q = placeByPin(ref, "Transistor_FET:Q_Dual_NMOS_S1G1D2S2G2D1", d, leg.pin("2"), { ...DUAL_NFET, unit });
  gnd(Q.pin(s));
  stub(Q.pin(g), "left", net);
}
chemFet("Q4", 1, R16, "CHEM_A");
chemFet("Q5", 1, R17, "CHEM_B");
// Gate pull-downs: an open switch contact turns the leg off.
const R19 = R("R19", "1", P(238.76, 156.21), "2.2M");
stub(R19.pin("1"), "up", "CHEM_A");
gnd(R19.pin("2"));
const R20 = R("R20", "1", P(251.46, 156.21), "2.2M");
stub(R20.pin("1"), "up", "CHEM_B");
gnd(R20.pin("2"));

// ============================================================ load cutoff
text(270.51, 111.76, "Load cutoff, follows the cell type", 2);
const SY = 137.16;
const R21 = R("R21", "2", P(281.94, SY), "1M 1%");
stub(R21.pin("1"), "up", "VBAT");
const C14 = C("C14", P(273.05, SY), "100nF", { textAt: { ref: [-5.08, -1.27], val: [-5.72, 1.27] } });
gnd(C14.pin("2"));
const R22 = R("R22", "1", P(281.94, SY), "274k 1%");
gnd(R22.pin("2"));
const R23 = R("R23", "1", P(306.07, SY), "604k 1%");
const R24 = R("R24", "1", P(332.74, SY), "1.02M 1%");
chemFet("Q4", 2, R23, "CHEM_A");
chemFet("Q5", 2, R24, "CHEM_B");
const U4 = place("U4", "SolarNode:TPS3895P", 365.76, SY + 2.54, { value: "TPS3895P", mpn: "TPS3895PDRYR", lcsc: "C135984", icText: [-7.62, 7.62, 13.97] });
wire(C14.pin("1"), R21.pin("2"), R23.pin("1"), R24.pin("1"), U4.pin("3"));
junction(R21.pin("2"), R23.pin("1"), R24.pin("1"));
label("LOAD_SENSE", P(292.1, SY));
const C15 = C("C15", P(350.52, U4.pin("5").y), "1uF/10V", { textAt: { ref: [-5.08, -1.27], val: [-6.99, 1.27] } });
wire(U4.pin("5"), C15.pin("1"));
gnd(C15.pin("2"));
gnd(U4.pin("2"));
const u4v = P(U4.pin("6").x, 124.46);
const C16 = C("C16", P(386.08, 124.46), "100nF");
wire(U4.pin("6"), u4v, P(U4.pin("1").x, 124.46), C16.pin("1"));
wire(U4.pin("1"), P(U4.pin("1").x, 124.46));
junction(P(U4.pin("1").x, 124.46));
stub(u4v, "up", "VBAT");
junction(u4v);
gnd(C16.pin("2"));
stub(U4.pin("4"), "right", "LOAD_EN", 2.54);
// R25 from the output back to SENSE sets the gap between off and on
const R25 = R("R25", "1", P(314.96, 124.46), "9.1M 5%", { rot: 90 });
stub(R25.pin("1"), "left", "LOAD_SENSE");
stub(R25.pin("2"), "right", "LOAD_EN");

// ============================================================ load boost and output
text(270.51, 170.18, "Load output: 3.6V minimum, or 5V with JP3", 2);
const U3 = place("U3", "SolarNode:TPS61023", 312.42, 193.04, { value: "TPS61023", mpn: "TPS61023DRLR", lcsc: "C919459", icText: [-3.81, 8.89, 10.16] });
const bin = P(275.59, U3.pin("3").y);
const C17 = C("C17", bin, "10uF/10V", { fp: FP.c0805 });
gnd(C17.pin("2"));
const lx = P(294.64, bin.y);
wire(P(273.05, bin.y), bin, lx, U3.pin("3"));
label("LOAD_SW", P(273.05, bin.y), 180);
junction(bin, lx);
const L2 = placeByPin("L2", "Device:L", "1", P(299.72, 180.34), { rot: 90, value: "1uH", fp: "Inductor_SMD:L_Sunlord_SWPA4030S", mpn: "SWPA4030S1R0NT", textAt: { ref: [0, -5.08], val: [0, -2.54] } });
wire(lx, P(lx.x, 180.34), L2.pin("1"));
wire(L2.pin("2"), P(312.42, 180.34), U3.pin("5"));
flag(P(287.02, bin.y));
junction(P(287.02, bin.y));
gnd(U3.pin("4"));
stub(U3.pin("2"), "left", "LOAD_EN");
const R26 = R("R26", "1", P(335.28, bin.y), "511k 1%");
const fb = R26.pin("2");
const R27 = R("R27", "1", fb, "100k 1%");
gnd(R27.pin("2"));
wire(U3.pin("1"), P(327.66, U3.pin("1").y), P(327.66, fb.y), fb);
const R28 = R("R28", "1", P(347.98, fb.y), "221k 1%");
wire(fb, R28.pin("1"));
junction(fb);
const JP3 = placeByPin("JP3", "Jumper:SolderJumper_2_Open", "2", R28.pin("2"), { rot: 90, value: "VOUT_5V", fp: FP.jumper2, textAt: { ref: [5.08, -1.27], val: [6.99, 1.27] } });
gnd(JP3.pin("1"));
const C18 = C("C18", P(361.95, bin.y), "22uF/10V", { fp: FP.c0805 });
gnd(C18.pin("2"));
// U5: ideal diode, so a node on USB cannot push current back into the cell
const U5 = placeByPin("U5", "Analog_Switch:MAX40200AUK", "1", P(377.19, bin.y), { value: "MAX40203", fp: "Package_TO_SOT_SMD:SOT-23-5", desc: "Ideal diode with current switchover, 1A, 1.2-5.5V, SOT-23-5 (same pins as MAX40200AUK)", ds: "https://www.analog.com/media/en/technical-documentation/data-sheets/max40203.pdf", mpn: "MAX40203AUK+T", lcsc: "C2653639", icText: [-5.08, 5.08, -6.35] });
const enTie = P(374.65, bin.y);
wire(U3.pin("6"), R26.pin("1"), C18.pin("1"), enTie, U5.pin("1"));
label("VBOOST", P(341.63, bin.y));
wire(U5.pin("3"), P(enTie.x, U5.pin("3").y), enTie);
junction(R26.pin("1"), C18.pin("1"), enTie);
gnd(U5.pin("2"));
noConnect(U5.pin("4"));
stub(U5.pin("5"), "right", "VOUT");
const J6 = placeByPin("J6", "Connector_Generic:Conn_01x02", "1", P(393.7, 217.17), { value: "VOUT", fp: FP.pico2 });
const C19 = C("C19", P(378.46, 217.17), "10uF/10V", { fp: FP.c0805 });
wire(P(375.92, 217.17), C19.pin("1"), J6.pin("1"));
label("VOUT", P(375.92, 217.17), 180);
junction(C19.pin("1"));
gnd(C19.pin("2"));
gnd(wire(J6.pin("2"), P(391.16, J6.pin("2").y), P(391.16, 224.79)));

// ============================================================ battery temperature
text(17.78, 199.39, "Charge temperature window: +2C to 45C", 2);
const TSY = 217.17;
const R29 = R("R29", "2", P(27.94, TSY), "5.11k 1%");
stub(R29.pin("1"), "up", "VREF");
const R30 = R("R30", "1", P(27.94, TSY), "30.1k 1%");
gnd(R30.pin("2"));
const C12 = C("C12", P(45.72, TSY), "100nF");
gnd(C12.pin("2"));
const TH1 = placeByPin("TH1", "Device:Thermistor_NTC", "1", P(68.58, TSY), { value: "10k NTC", fp: FP.r0603, mpn: "NCP18XH103F03RB", lcsc: "C13564", textAt: { ref: [-6.35, -1.27], val: [-8.26, 1.27] } });
const J10 = placeByPin("J10", "Connector_Generic:Conn_01x03", "1", P(90.17, TSY), { value: "TEMP", fp: FP.hdr3 });
wire(R29.pin("2"), C12.pin("1"), TH1.pin("1"), J10.pin("1"));
junction(R29.pin("2"), C12.pin("1"), TH1.pin("1"));
label("TS", P(57.15, TSY));
gnd(J10.pin("2"), 270);
wire(TH1.pin("2"), P(77.47, TH1.pin("2").y), P(77.47, J10.pin("3").y), J10.pin("3"));
text(17.78, 238.76, [
  "J10: jumper cap on pins 2-3 = on-board sensor TH1 (as supplied).",
  "10k NTC at the cell: move it to pins 1-2. Nothing fitted = no charging.",
]);

// M2 mounting holes
for (let i = 0; i < 4; i++) place(`H${i + 1}`, "Mechanical:MountingHole", 312.42 + i * 12.7, 231.14, { value: "M2", fp: "MountingHole:MountingHole_2.2mm_M2" });

// ============================================================ notes
text(120.65, 281.94, [
  "Design notes (reasons and calculations: docs/v2.0-design.md)",
  "- Panels: VMPP = 1.2V x (1 + R3/R4). JP2 open = 6V panels, 5.08V. Middle pad to 12V side = 10.1V. All three pads = two 5V panels in series, 9.0V.",
  "  Middle pad to 5V side = 4.60V: below the BQ24650's 5V minimum, bench test first. 20V max input, 0.5A per input.",
  "- Charge voltage = 2.1V x (1 + R14/Rbottom). SW1-1 adds R16 (+0.80V), SW1-2 adds R17 (+0.60V), SW1-3 adds R18 (+0.19V).",
  "- Set SW1 before plugging in the cell. The board cannot tell cell types apart: a wrong setting can overcharge an LTO or LiFePO4 cell.",
  "- Charge current = 40mV / R5 = 0.4A. SW1-4 on: R10 and R13 halve the sense voltage, 0.8A. The contact carries about 8mA, never the charge current.",
  "- Route ISNS (R10) and VBAT (C9, U1 SRN) as a Kelvin pair from R5's pads. Precharge and termination: 40mA or 80mA.",
  "- Load cutoff (VBAT, off / on): LTO 2.12V / 2.38V, LiFePO4 2.86V / 3.21V, Li-ion 3.30V / 3.70V. Back on after about 4s (C15).",
  "- VOUT = 3.6V from the boost, or the cell voltage where that is higher (Li-ion). JP3 closed = 5.0V: for a 5V pin only, never a battery pin.",
  "- U5 blocks current from VOUT back to the cell. Keep the cell's current under 1A (connectors, R6): about 0.5A at 3.6V from LTO, 0.6A at 5V from Li-ion.",
  "- D4 red = charging, D3 green = done, both off = no sun, temperature hold or fault. Cut the marked trace between R1 and the LEDs to disable them.",
  "- Kept from v1.2: J1-J4 back wire pads, J7 / J8 switch headers, Q2 reverse-battery FET, INA3221 at 0x42, J9 order 1 VCC 2 GND 3 SCL 4 SDA.",
]);

// ---------- emit ----------
const SHEET_UUID = "94501acb-e983-4695-a18c-1a4d3ecd2660";
const indent = (s) => s.replace(/\n/g, "\n\t");
function prop(name, value, x, y, { hide, justify, ang = 0 } = {}) {
  return `\t\t(property "${name}" "${value}"
			(at ${r(x)} ${r(y)} ${ang})
			${hide ? "(hide yes)\n\t\t\t" : ""}(effects
				(font
					(size 1.27 1.27)
				)${justify ? `\n\t\t\t\t(justify ${justify})` : ""}
			)
		)`;
}
function emitPart(p) {
  const { x, y, o } = p;
  // Property values may contain escaped quotes (e.g. power:GND's description).
  const libVal = (name) => (p.sym.text.match(new RegExp(`\\(property "${name}" "((?:[^"\\\\]|\\\\.)*)"`)) || [])[1];
  let libDesc = o.desc || libVal("Description") || "";
  if (o.fp === FP.sod123) libDesc = libDesc.replace(/SOD-323/g, "SOD-123");
  // Text is centre-justified; its width is estimated to park it beside the body. Field angles are
  // relative to the symbol, so counter-rotate to keep text horizontal.
  const w = (s) => s.replace(/~\{|\}/g, "").length * 1.1;
  const ang = p.rot % 180 ? (360 - p.rot) % 360 : 0;
  const pinIds = Object.keys(p.sym.pins);
  const looksVertical = pinIds.length === 2 && Math.abs(p.pin(pinIds[0]).x - p.pin(pinIds[1]).x) < 0.01;
  const side = (s, dy) => [x + 2.79 + w(s) / 2, y + dy];
  let refAt, valAt, justR, justV, hideVal;
  if (o.icText) {
    // [ref x, value x, y]: reference right-aligned or left of the pin, value left-aligned
    const [rx, vx, dy] = o.icText;
    refAt = [x + rx, y + dy]; valAt = [x + vx, y + dy];
  } else if (o.textAt) {
    refAt = [x + o.textAt.ref[0], y + o.textAt.ref[1]]; valAt = [x + o.textAt.val[0], y + o.textAt.val[1]];
  } else if (o.power) {
    refAt = [x, y]; valAt = p.rot === 270 ? [x - 4.83, y] : [x, y + 3.81];
    hideVal = p.libId === "power:PWR_FLAG";
  } else if (p.libId.startsWith("Connector")) {
    const dir = p.mirror === "y" ? -1 : 1;
    refAt = [x, y - 3.81 - (pinIds.length === 3 ? 1.27 : 0)]; valAt = [x + dir * (2.54 + w(o.value) / 2), y + 3.81];
  } else if (p.libId.startsWith("Transistor")) {
    refAt = [x - 3.81 - w(p.ref) / 2, y - 6.35]; valAt = [x - 3.81 - w(o.value) / 2, y - 3.81];
  } else if (looksVertical) {
    refAt = side(p.ref, -1.27); valAt = side(o.value, 1.27);
  } else if (o.textAbove) {
    refAt = [x, y - 5.08]; valAt = [x, y - 2.54];
  } else {
    refAt = [x, y - 3.81]; valAt = [x, y + 3.81];
  }
  const props = [
    prop("Reference", p.ref, ...refAt, { hide: o.power, justify: justR, ang }),
    prop("Value", o.value, ...valAt, { hide: hideVal, justify: justV, ang }),
    prop("Footprint", o.fp || libVal("Footprint") || "", x, y, { hide: true }),
    prop("Datasheet", o.ds || libVal("Datasheet") || "~", x, y, { hide: true }),
    prop("Description", libDesc, x, y, { hide: true }),
    ...(o.mpn ? [prop("MPN", o.mpn, x, y, { hide: true })] : []),
    ...(o.lcsc ? [prop("LCSC", o.lcsc, x, y, { hide: true })] : []),
  ];
  const suffix = p.unit > 1 ? `/unit${p.unit}` : "";
  const pins = pinIds.map((n) => `\t\t(pin "${n}"\n\t\t\t(uuid "${uuid(`pin/${p.ref}/${n}${suffix}`)}")\n\t\t)`);
  return `\t(symbol
		(lib_id "${p.libId}")
		(at ${x} ${y} ${p.rot})
${p.mirror ? `\t\t(mirror ${p.mirror})\n` : ""}		(unit ${p.unit})
		(exclude_from_sim no)
		(in_bom ${o.power || /\n\t\t\(in_bom no\)/.test(p.sym.text) ? "no" : "yes"})
		(on_board ${o.power ? "no" : "yes"})
		(dnp no)
		(uuid "${uuid(`sym/${p.ref}${suffix}`)}")
${props.join("\n")}
${pins.join("\n")}
		(instances
			(project "${NAME}"
				(path "/${SHEET_UUID}"
					(reference "${p.ref}")
					(unit ${p.unit})
				)
			)
		)
	)`;
}
const JUST = { 0: "left bottom", 90: "left bottom", 180: "right bottom", 270: "right bottom" };
const out = [
  `(kicad_sch
	(version 20260306)
	(generator "eeschema")
	(generator_version "10.0")
	(uuid "${SHEET_UUID}")
	(paper "A3")
	(title_block
		(title "SNAP Power Controller")
		(date "2026-12-25")
		(rev "2.0")
		(comment 1 "BQ24650 MPPT charger for one Li-ion, LiFePO4 or LTO cell, set by a DIP switch")
		(comment 2 "Load output with boost, load cutoff per cell type, INA3221 I2C power monitor (0x42)")
		(comment 3 "Work in progress: not built, not tested")
	)
	(lib_symbols
${Object.values(SYMS).map((s) => "\t\t" + indent(s.text.replace(/^\t/, ""))).join("\n")}
	)`,
  ...NOCONNECTS.map((n) => `\t(no_connect\n\t\t(at ${n.x} ${n.y})\n\t\t(uuid "${uuid(`nc/${n.x},${n.y}`)}")\n\t)`),
  ...JUNCTIONS.map((j) => `\t(junction\n\t\t(at ${j.x} ${j.y})\n\t\t(diameter 0)\n\t\t(color 0 0 0 0)\n\t\t(uuid "${uuid(`junction/${j.x},${j.y}`)}")\n\t)`),
  ...WIRES.map(([a, b]) => `\t(wire\n\t\t(pts\n\t\t\t(xy ${a.x} ${a.y}) (xy ${b.x} ${b.y})\n\t\t)\n\t\t(stroke\n\t\t\t(width 0)\n\t\t\t(type default)\n\t\t)\n\t\t(uuid "${uuid(`wire/${a.x},${a.y}/${b.x},${b.y}`)}")\n\t)`),
  ...TEXTS.map((t) => `\t(text "${t.text}"\n\t\t(exclude_from_sim no)\n\t\t(at ${t.at.x} ${t.at.y} 0)\n\t\t(effects\n\t\t\t(font\n\t\t\t\t(size ${t.size} ${t.size})\n\t\t\t)\n\t\t\t(justify left bottom)\n\t\t)\n\t\t(uuid "${uuid(`text/${t.at.x},${t.at.y}`)}")\n\t)`),
  ...LABELS.map((l) => `\t(label "${l.name}"\n\t\t(at ${l.at.x} ${l.at.y} ${l.ang})\n\t\t(effects\n\t\t\t(font\n\t\t\t\t(size 1.27 1.27)\n\t\t\t)\n\t\t\t(justify ${JUST[l.ang]})\n\t\t)\n\t\t(uuid "${uuid(`label/${l.name}/${l.at.x},${l.at.y}`)}")\n\t)`),
  ...PARTS.map(emitPart),
  `\t(sheet_instances
		(path "/"
			(page "1")
		)
	)
	(embedded_fonts no)
)
`,
];
fs.writeFileSync(SCH, out.join("\n"));

// Project symbol library, so the project's own parts are in the symbol chooser.
fs.writeFileSync(
  path.join(PROJ, "SolarNode.kicad_sym"),
  `(kicad_symbol_lib\n\t(version 20251024)\n\t(generator "kicad_symbol_editor")\n\t(generator_version "10.0")\n${Object.values(PROJECT_SYMBOLS).join("\n")}\n)\n`
);
console.log(`${PARTS.filter((p) => !p.o.power).length} symbols, ${WIRES.length} wires, ${LABELS.length} labels, ${JUNCTIONS.length} junctions`);
