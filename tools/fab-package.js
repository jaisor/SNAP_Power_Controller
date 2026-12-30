// SPDX-License-Identifier: MIT
// Turns KiCad's BOM and position CSVs into JLCPCB-style assembly files, writes the fab notes and
// zips the Gerbers. Run from the repo root after the kicad-cli exports (see README, "Fabrication"):
//   node tools/fab-package.js [output dir, default: output/fab]
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const OUT = process.argv[2] || "output/fab";
const NAME = "SNAP_Power_Controller_v1.2_LiFePO4";

// The part for each BOM line: [LCSC number, manufacturer part]. Picked on jlcpcb.com/parts on
// Dec. 30, 2026, JLCPCB basic-library parts where one fits (marked "basic"; the others are extended
// parts, which carry a setup fee). Keyed by "value footprint", or by footprint alone for the
// connectors, so one table serves both v1.2 boards: dev_1.2 (Li-ion) and dev_1.2-lifepo4 use
// different U1, R17 and R18 values. Capacitors are rated well above their nets (C1/C5 see VIN, up to 20 V).
const PARTS = {
  "10uF/25V C_1206_3216Metric": ["C13585", "CL31A106KBHNNNE (Samsung, 50V X5R)"],         // basic
  "100nF C_0603_1608Metric": ["C14663", "CC0603KRX7R9BB104 (Yageo, 50V X7R)"],             // basic
  "100nF/25V C_0603_1608Metric": ["C14663", "CC0603KRX7R9BB104 (Yageo, 50V X7R)"],         // basic
  "22uF/10V C_1206_3216Metric": ["C12891", "CL31A226KAHNNNE (Samsung, 25V X5R)"],          // basic
  "220nF C_0402_1005Metric": ["C16772", "CL05B224KO5NNNC (Samsung, 16V X7R)"],             // basic
  "100nF C_0402_1005Metric": ["C1525", "CL05B104KO5NNNC (Samsung, 16V X7R)"],              // basic
  "SS34 D_SMA": ["C8678", "SS34 (MDD)"],                                                   // basic
  "GREEN LED_0603_1608Metric": ["C12624", "KT-0603G (Hubei KENTO)"],                       // no basic green 0603
  "RED LED_0603_1608Metric": ["C2286", "KT-0603R (Hubei KENTO)"],                          // basic
  "1N5819W D_SOD-123": ["C8598", "B5819W SL (Changjiang), the 1N5819W in SOD-123"],        // basic
  "47uH L_Bourns_SRN6045TA": ["C2827406", "SNR6045TYD470M (Sorede, 47uH, 1.4A saturation)"],
  "AO3401A SOT-23": ["C15127", "AO3401A (Alpha & Omega)"],                                 // basic
  "5.1k 1% R_0402_1005Metric": ["C25905", "0402WGF5101TCE (Uniroyal)"],                    // basic
  "120R R_0402_1005Metric": ["C25079", "0402WGF1200TCE (Uniroyal)"],                       // basic
  "309k 1% R_0402_1005Metric": ["C122546", "0402WGF3093TCE (Uniroyal)"],
  "100k 1% R_0402_1005Metric": ["C25741", "0402WGF1003TCE (Uniroyal)"],                    // basic
  "10k R_0402_1005Metric": ["C25744", "0402WGF1002TCE (Uniroyal)"],                        // basic
  "1.96M 1% R_0402_1005Metric": ["C166516", "RTT021964FTH (Ralec)"],
  "71.5k 1% R_0402_1005Metric": ["C43534", "0402WGF7152TCE (Uniroyal)"],
  "3.32k 1% R_0402_1005Metric": ["C60075", "0402WGF3321TCE (Uniroyal)"],
  "21.5k 1% R_0402_1005Metric": ["C25872", "0402WGF2152TCE (Uniroyal)"],
  "1.82M 1% R_0402_1005Metric": ["C423221", "0402WGF1824TCE (Uniroyal)"],
  "51.1k 1% R_0402_1005Metric": ["C25904", "0402WGF5112TCE (Uniroyal)"],                   // LiFePO4 R17
  "1.05M 1% R_0402_1005Metric": ["C423258", "0402WGF1054TCE (Uniroyal)"],                  // Li-ion R18
  "1.10M 1% R_0402_1005Metric": ["C133039", "0402WGF1104TCE (Uniroyal)"],                  // LiFePO4 R18
  "0.30R 1% R_0805_2012Metric": ["C705492", "RL0805FR-070R3L (Yageo)"],
  "0.1R 1% R_1206_3216Metric": ["C25334", "1206W4F100LT5E (Uniroyal, 0.25W)"],             // basic
  "CN3791 SSOP-10_3.9x4.9mm_P1.00mm": ["C154992", "CN3791 (Consonance)"],                  // Li-ion U1
  "CN3801 SSOP-10_3.9x4.9mm_P1.00mm": ["C840499", "CN3801 (Consonance)"],                  // LiFePO4 U1
  "INA3221 Texas_RGV0016A_VQFN-16-1EP_4x4mm_P0.65mm_EP2.1x2.1mm": ["C181255", "INA3221AIRGVR (TI)"],
  "TMP390A2 SOT-563_NarrowPads": ["C5219772", "TMP390A2DRLR (TI)"],
  "MIC841LYC5 SOT-353_SC-70-5": ["C144322", "MIC841LYC5-TR (Microchip)"],                  // low stock, see the notes
  "PicoBlade_1x02_WirePads_Below": ["C114130", "53047-0210 (Molex)"],
  "PicoBlade_1x02_WirePads_Above": ["C114130", "53047-0210 (Molex)"],
  "Molex_PicoBlade_53047-0210_1x02_P1.25mm_Vertical": ["C114130", "53047-0210 (Molex)"],
  "Molex_PicoBlade_53047-0410_1x04_P1.25mm_Vertical": ["C504989", "53047-0410 (Molex)"],
  "PinHeader_1x02_P2.54mm_Vertical": ["C358684", "MTP125-1102S1 (Mintron, 2.54mm 1x02 vertical)"],
};

// JLCPCB places each part by its own (EasyEDA) footprint, whose zero angle and origin differ from
// KiCad's for some packages. Found on Dec. 30, 2026 by laying the pads of JLCPCB's footprint for
// each part above over ours: [degrees to add, the body centre in the footprint's own coordinates
// (mm, y down) where KiCad's origin is pin 1]. Everything else matches as it is, including the
// diodes and LEDs (cathode on the -x pad in both libraries; KT-0603R numbers its pins the other
// way round, but its pads sit the same way). Changing a part's LCSC number can change its row here.
const JLC_FIX = {
  "SOT-23": [180],
  "SOT-353_SC-70-5": [180],
  "SOT-563_NarrowPads": [180],
  "SSOP-10_3.9x4.9mm_P1.00mm": [270],
  "PicoBlade_1x02_WirePads_Below": [180, 0.625, 0],
  "PicoBlade_1x02_WirePads_Above": [180, 0.625, 0],
  "Molex_PicoBlade_53047-0210_1x02_P1.25mm_Vertical": [180, 0.625, 0],
  "Molex_PicoBlade_53047-0410_1x04_P1.25mm_Vertical": [180, 1.875, 0],
  "PinHeader_1x02_P2.54mm_Vertical": [270, 0, 1.27],
};

function parseCsv(text) {
  return text.trim().split(/\r?\n/).map((line) => [...line.matchAll(/"([^"]*)"|([^,]+)/g)].map((m) => m[1] ?? m[2]));
}
const q = (v) => `"${String(v).replace(/"/g, '""')}"`;

// BOM: Comment, Designator, Footprint, LCSC Part #, Manufacturer Part
const [, ...bom] = parseCsv(fs.readFileSync(path.join(OUT, "bom-kicad.csv"), "utf8"));
const bomOut = [["Comment", "Designator", "Footprint", "LCSC Part #", "Manufacturer Part", "Qty"].map(q).join(",")];
const unpicked = [];
for (const [value, refs, footprint, qty] of bom) {
  const fp = footprint.split(":")[1];
  const [lcsc, mpn] = PARTS[`${value} ${fp}`] || PARTS[fp] || ["", ""];
  if (!lcsc) unpicked.push(refs);
  bomOut.push([value, refs, fp, lcsc, mpn, qty].map(q).join(","));
}
fs.writeFileSync(path.join(OUT, `${NAME}_BOM.csv`), bomOut.join("\n") + "\n");
if (unpicked.length) console.warn(`no part picked for ${unpicked.join(" / ")}: add them to PARTS`);

// CPL: Designator, Mid X, Mid Y, Layer, Rotation (same absolute coordinates as the Gerbers), turned and
// moved to JLCPCB's footprints by JLC_FIX. KiCad's position file has y up; a footprint's own y is down.
const [, ...pos] = parseCsv(fs.readFileSync(path.join(OUT, "pos-kicad.csv"), "utf8"));
const cplOut = [["Designator", "Val", "Package", "Mid X", "Mid Y", "Rotation", "Layer"].map(q).join(",")];
for (const [ref, val, pkg, x, y, rot, side] of pos) {
  if (ref.startsWith("H")) continue;  // mounting holes are not placed parts
  if (side !== "top") throw new Error(`${ref} is on the back: JLC_FIX covers top-side parts only`);
  const [turn = 0, dx = 0, dy = 0] = JLC_FIX[pkg] || [];
  const a = (+rot * Math.PI) / 180;
  const mx = +x + dx * Math.cos(a) + dy * Math.sin(a);
  const my = +y + dx * Math.sin(a) - dy * Math.cos(a);
  const r = (((+rot + turn) % 360) + 360) % 360;
  cplOut.push([ref, val, pkg, `${mx.toFixed(4)}mm`, `${my.toFixed(4)}mm`, r.toFixed(1), "Top"].map(q).join(","));
}
fs.writeFileSync(path.join(OUT, `${NAME}_CPL.csv`), cplOut.join("\n") + "\n");

// Order notes: the settings to pick on the board house's form, and assembly cautions.
fs.writeFileSync(path.join(OUT, "FAB_NOTES.txt"), `SNAP Power Controller v1.2, LiFePO4 version (JaisorGadgets, Dec. 23, 2026) - fabrication notes

Upload: ${NAME}_gerbers.zip (Gerber X2 + Excellon drill, generated by KiCad 10.0.7)

PCB order settings
  Layers:            2
  Size:              36.4 x 24.6 mm (1 mm 45-degree corner chamfers)
  Material:          FR-4, 1.6 mm
  Copper weight:     1 oz outer
  Min track / space: 0.2 mm / 0.2 mm
  Vias:              0.6 mm / 0.3 mm, 0.5 mm / 0.3 mm and 0.8 mm / 0.4 mm drill, tented
  Plated holes:      0.5 mm (Micro JST 1.25 / PicoBlade headers), 1.0 mm (2.54 mm pin headers J7, J8)
  Non-plated holes:  4 x 2.2 mm (M2 mounting), in NPTH.drl
  Solder mask:       red, both sides (red marks the LiFePO4 version; the Li-ion board is green)
  Silkscreen:        white, both sides (back carries the module ID, battery type, a no-warranty notice,
                     the solder jumper and wire pad labels and the I2C pin names)
  Surface finish:    HASL lead-free or ENIG
  Panelisation:      none; no castellations, no edge plating, no impedance control

Assembly (optional): top side only
  BOM: ${NAME}_BOM.csv   Placement: ${NAME}_CPL.csv (same coordinates as the Gerbers)
  - Every BOM line has an LCSC part, checked on jlcpcb.com on Dec. 30, 2026. JLCPCB basic parts:
    the capacitors, D2, D4, D5-D8, Q1-Q3 and the 5.1k, 120R, 10k, 100k and 0.1R resistors. The rest
    are extended parts, which carry a setup fee each.
  - Stock was low for U4 (MIC841LYC5-TR, C144322: 34 left) and L1 (SNR6045TYD470M, C2827406: 736).
    Check them first. U4 has no drop-in substitute: the MIC841H and MIC841N have different outputs.
  - D5-D8 are B5819W SL (C8598), JLCPCB's basic 1N5819W in SOD-123 (40 V, 1 A).
  - The placement file is already adjusted for JLCPCB's footprints: Q1-Q3, U3 and U4 turned 180
    degrees, U1 270, the PicoBlade headers 180 and the pin headers 270, and every header's position
    moved from pin 1 to the middle of its body. Don't add a rotation fix on top.
  - Check part rotation and polarity in the assembler's preview before ordering, especially
    U1 (CN3801, the LiFePO4 part: don't substitute the CN3791), U2 (INA3221, VQFN-16 with exposed pad), U3 (TMP390, SOT-563), U4 (MIC841L, SC-70-5),
    Q1-Q3, D2, D5-D8 and the LEDs D3 (green) / D4 (red).
  - Through-hole parts: J1-J6 and J9 (Molex 53047 PicoBlade headers), J7 and J8 (2.54 mm pin headers).
    Order through-hole assembly, or untick them on the assembler's BOM page and hand-solder them.
  - H1-H4 are mounting holes, not parts (left out of the BOM and placement files).
  - Nothing is placed on the back. Its bare pads are for the user: the 1.6 x 2.0 mm pairs behind J1-J4
    take panel wires, and JP2, JP4 and JP5 are solder jumpers.
  - JP2 (back, labelled 5V / 6V: OPEN / 12V (20V MAX)) is a 3-way open solder jumper: leave it open.
    The user joins its pads with solder to set the panel voltage.
  - JP4 (back, 0.8A CHARGE) and JP5 (back, TEMP CUTOFF) are two pads joined by a copper trace: leave them
    as made. The user cuts the trace for 0.4A charging or to turn the temperature cutoff off.
  - The LED trace (top, left edge, marked LED) is an ordinary trace with a cut mark: leave it as made.
`);

// Gerber + drill zip: the file the board house uploads.
const zip = path.join(OUT, `${NAME}_gerbers.zip`);
fs.rmSync(zip, { force: true });
execFileSync("C:/Program Files/KiCad/10.0/bin/python.exe", ["-c",
  `import zipfile, pathlib, sys
src, dst = pathlib.Path(sys.argv[1]), sys.argv[2]
with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(src.iterdir()):
        z.write(f, f.name)`, path.join(OUT, "gerbers"), zip]);
console.log(`wrote ${NAME}_BOM.csv (${bomOut.length - 1} lines), ${NAME}_CPL.csv (${cplOut.length - 1} parts), ${NAME}_gerbers.zip`);
