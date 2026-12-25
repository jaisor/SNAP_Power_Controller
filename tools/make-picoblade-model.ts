// SPDX-License-Identifier: MIT
// 3D model of the Molex PicoBlade 53047 vertical through-hole header (1.25 mm pitch).
// KiCad 10 ships the footprints but no model for this series, so SolarNode.3dshapes/
// holds the 2-pin (J1-J6) and 4-pin (J9) models made with this script.
//
// It is a SolidCraft code-mode program: run it with SolidCraft's run_script on an empty
// design, with N set to the circuit count and OUT to a folder SolidCraft may write, then
// copy the STEP file to SolarNode.3dshapes/ as
//   Molex_PicoBlade_53047-0<N>10_1x0<N>_P1.25mm_Vertical.step
//
// Dimensions are from Molex's 2D drawings of 53047-0210 and 53047-0410 (1:1 DXF):
//   housing (pins - 1) x 1.25 + 3.0 long, 4.2 tall; 3.2 deep up to 3.2 mm, 2.8 above;
//   pin row 1.15 from the back face; cavity floor at 2.75, walls 0.6 (ends) and 0.4 (back);
//   the front is open above the 3.2 mm ledge, with a friction-lock notch down to 2.6;
//   pins 0.32 x 0.57 blades to 3.5, tails 0.32 x 0.35, 2.3 below the seating plane.
// Small internal details are simplified. Natural nylon housing, tin-plated pins.
// Axes follow KiCad's model convention: origin at pin 1, +x along the row, z up from the
// board, back wall toward -y (the footprint's +y side).

const N = 2;
const OUT = "C:/Temp";

const P = 1.25;
const B = P * (N - 1) + 3.0;
const x0 = -1.5, x1 = B - 1.5;            // housing ends
const yb = -1.15, yu = 1.65, yf = 2.05;   // back face, upper front face, ledge front face
const H = 4.2, HB = 3.2, FL = 2.75;       // top, ledge top, cavity floor
const box = (name: string, a: number[], b: number[], op = "new", targets?: string[]) =>
  solid.box({ length: b[0] - a[0], width: b[1] - a[1], height: b[2] - a[2], corner: a, operation: op,
              targets, name, body_name: op === "new" ? name : undefined });

check(inspect.measure({}).bodies.length === 0, "start from an empty design");
box("Housing", [x0, yb, 0], [x1, yu, H]);
box("Ledge", [x0, yu, 0], [x1, yf, HB], "join", ["Housing"]);
box("Cavity", [x0 + 0.6, yb + 0.4, FL], [x1 - 0.6, yf - 0.2, H + 0.1], "cut", ["Housing"]);
expect({ bodies: 1, volume_mm3: B * 2.8 * H + B * 0.4 * HB - (B - 1.2) * (2.4 * (H - FL) + 0.2 * (HB - FL)) });
solid.chamfer({ edges: [[x0 + 0.6, -0.3, H], [x1 - 0.6, -0.3, H], [(x0 + x1) / 2, yb + 0.4, H]],
                distance: 0.25, distance2: 0.2, tangent_chain: false, name: "LeadIn" });
box("LockNotch", [x0 + 0.95, yf - 0.2, 2.6], [x1 - 0.95, yf + 0.1, HB + 0.1], "cut", ["Housing"]);
box("GrooveL", [x0 + 0.3, 0.03, FL], [x0 + 0.6, 0.88, H + 0.1], "cut", ["Housing"]);
box("GrooveR", [x1 - 0.6, 0.03, FL], [x1 - 0.3, 0.88, H + 0.1], "cut", ["Housing"]);
for (let k = 1; k < N; k += 2) {          // back-wall windows between pins 1-2, 3-4, ...
  const c = P * (k - 1) + P / 2;
  box(`Window${k}`, [c - 0.55, yb - 0.1, 1.6], [c + 0.55, yb + 0.3, FL], "cut", ["Housing"]);
}
for (let i = 0; i < N; i++) {
  const x = P * i, nm = `Pin${i + 1}`;
  box(nm, [x - 0.16, -0.175, -2.3], [x + 0.16, 0.175, FL]);
  box(`${nm}Blade`, [x - 0.16, -0.285, FL], [x + 0.16, 0.285, 3.5], "join", [nm]);
  box(`${nm}Shoulder`, [x - 0.16, -0.375, FL], [x + 0.16, 0.375, 2.9], "join", [nm]);
  solid.chamfer({ body: nm, edges: [[x, 0.285, 3.5], [x, -0.285, 3.5], [x + 0.16, 0, 3.5], [x - 0.16, 0, 3.5]],
                  distance: 0.1, distance2: 0.4, tangent_chain: false, name: `${nm}Tip` });
  solid.chamfer({ body: nm, edges: [[x, 0.175, -2.3], [x, -0.175, -2.3], [x + 0.16, 0, -2.3], [x - 0.16, 0, -2.3]],
                  distance: 0.6, distance2: 0.075, tangent_chain: false, name: `${nm}Tail` });
}
expect({ bodies: N + 1, bbox: { min: [x0, yb, -2.3], max: [x1, yf, H] } });
appearance.assign({ bodies: ["Housing"], color: "#EEE6CF", pbr: { metallic: 0, roughness: 0.65, dielectric_ior: 1.5 } });
appearance.assign({ bodies: Array.from({ length: N }, (_, i) => `Pin${i + 1}`), color: "#D3D5D8",
                    pbr: { metallic: 0.9, roughness: 0.35, dielectric_ior: 1.5 } });
file.export_step({ path: `${OUT}/Molex_PicoBlade_53047-0${N}10_1x0${N}_P1.25mm_Vertical.step` });
inspect.measure({}).bodies.map((b: any) => `${b.name} ${b.volume_mm3.toFixed(3)} mm3`)
