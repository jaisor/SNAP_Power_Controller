# Changelog

Changes to the Solar Charge Module that matter to someone building or using the board. Versions match the release tags and the label on the back of the board.

## Unreleased

### v1.2, in progress

The schematic and the board layout are drawn. Nothing here has been built or tested.

- The board is 36.4 × 24.6 mm, 1 mm taller than v1.1 at the bottom edge. The four mounting holes and J1, J2 and J5–J9 are where v1.1 has them. J3 and J4 are 0.96 mm lower.
- 2.54 mm solder pads on the back, behind J1–J4, take panel wires straight to the board. Each pair is labelled with its polarity.
- The solder jumpers are on the back, named by purpose instead of number: panel voltage (JP2), `TEMP CUTOFF` (JP5), `0.8A CHARGE` (JP4). JP2 moved there from the front. Seen from the back, JP5 and JP2 stand at the right edge with their labels on their left, and JP4 sits lower in the middle with its label above it.
- The bottom-layer ground plane is one piece. Apart from the gate-drive hop from U1 to Q1, only ground runs on the bottom layer under the charger IC, the inductor and the switching loop, and U1's ground pin has three vias.
- The back label is shorter and left-justified: name, version and date, the license line, jaisorgadgets.com, battery type and `PROVIDED AS IS. NO WARRANTY. USE AT YOUR OWN RISK.`, plus J9's pin names. The Jaisor Gadgets logo sits above it, left of J9 as seen from the back. Under JP2's labels, `LITHIUM` in white-box knockout text marks the battery chemistry (the LiFePO4 board says `LIFEPO4`). The solar and load limits are no longer printed; see the README.

- Load cutoff: VOUT turns off when the cell falls to 3.2 V and back on at 3.5 V (U4, Q3).
- Charge temperature cutoff: charging stops at 0 °C and 46 °C and resumes at 5 °C and 41 °C (U3). Cut JP5 to disable it.
- JP2 is now a 3-way solder jumper for the panel voltage. Leave it open for 6 V panels, join the middle pad to `5V` for 5 V panels or to `12V` for 24-cell 12 V panels (10.1 V set point), or join all three pads for 10 V panels (8.9 V). 36-cell "12 V" panels are over the 20 V limit. L1 is now 47 µH.
- Charge current is 0.8 A as supplied, as on v1.1. Cut the trace between JP4's pads for 0.4 A, for small LiPo packs. Solder the pads together to go back.
- JP1 is gone. The LEDs are cut at an ordinary trace marked `LED`. R1 is 5.1k (was 1k), so the LEDs are dimmer.
- Fab package: every BOM line has an LCSC part, JLCPCB basic parts where one fits, and the placement file is adjusted for JLCPCB's footprints (rotations, and headers placed by their body centre).

### v1.2, LiFePO4 version (branch `dev_1.2-lifepo4`)

The same board as v1.2 above, for one LiFePO4 cell instead of Li-ion. Placement and copper are unchanged. Not built or tested.

- U1 is the CN3801, Consonance's LiFePO4 version of the CN3791 with the same pinout, input range, MPPT reference and current sense. It charges to 3.625 V (was 4.2 V), trickle-charges below 2.41 V and starts again below 3.32 V. The panel settings and the charge current are unchanged.
- Load cutoff: off at 3.2 V as before, back on at 3.35 V (was 3.51 V). R17 is 51.1k (was 100k) and R18 1.10M (was 1.05M). A LiFePO4 cell only reaches 3.5 V near the end of a charge; at rest an almost empty one sits around 3.2–3.25 V, so only charging turns the node back on.
- The back label reads `BATTERY: 1S LIFEPO4 3.6V`, and J5's value is `LiFePO4_1S_3.6V`. The knockout badge under JP2 reads `LIFEPO4`, where the Li-ion board's says `LITHIUM`.
- Red solder mask with white silkscreen, so it can't be mistaken for the green Li-ion board. The board file now has a 2-layer, 1.6 mm stackup that sets these colours, and the renders use them.
- The fab package is named `SNAP_Power_Controller_v1.2_LiFePO4`, and the images are titled "v1.2 LiFePO4".

### Documentation

- On this branch the README covers only v1.2: 3D renders of both sides, an annotated pinout, a solder jumper guide and copper layout plots, all made by `tools/make-board-images.py`, plus the v1.2 schematic and dimension drawing. The v1.1 photos are no longer on this branch; they stay on `main`, and the [v1.1 release](https://github.com/jaisor/SNAP_Power_Controller/releases/tag/v1.1) has the v1.1 test results.
- `tools/fab-package.js` writes v1.2's file names, size and notes.
- The PicoBlade headers have 3D models in `SolarNode.3dshapes/`, built from Molex's drawings with `tools/make-picoblade-model.ts`, so the renders show them. KiCad has none for this series.

## v1.1 (2026-11-20)

Boards made from the [v1.1 release](https://github.com/jaisor/SNAP_Power_Controller/releases/tag/v1.1) files were built and tested in Dec. 2026, and everything worked as expected. Without sun: smoke test, battery alone, battery and load, and battery, load and panels. In sun, from two 5 V 200 mA panels in a SNAP 2x200mA enclosure: about 110 mA from the panels with JP2 open and the LED trace intact, and about 130 mA with JP2 closed and the LED trace cut, peaking at 190–200 mA in winter afternoon sun. The INA3221 reads both channels, and the panel side holds at the 4.42 V set point. ERC reports 0 violations; DRC reports 0 violations, 0 unconnected items and 0 schematic parity issues.

This release replaces the first v1.1 files, published on Nov. 9, 2026 for a 52 × 29 mm board and now withdrawn (see **v1.1, first layout** below). The whole board differs, so don't mix these files with the earlier Gerbers, BOM or placement file.

Compared with v1.0, as in the first layout: an INA3221 at 0x42 replaces the INA219 and the SOLAR/BATT switch, Q2 blocks a reversed cell, J7 and J8 are 2.54 mm pin headers, and J9 is wired 1 VCC, 2 GND, 3 SCL, 4 SDA. The first layout's section below gives the details.

### Changes since the first v1.1 layout

- A new, smaller board, placed by hand: 36.4 × 23.6 mm (was 52 × 29 mm), with 1 mm corner chamfers. It has four M2 mounting holes, 2.2 mm in diameter and 2.5 mm from each edge, 31.4 × 18.6 mm apart (were M3, 44 × 21 mm apart). Every part and connector moves, so mounts made for the 52 × 29 mm board don't fit. The board was re-routed: both layers have a GND pour, and the bottom layer under the buck converter's switching loop carries only ground and the gate-drive hop from U1 to Q1.
- R10 and INA3221 channel 3, which read panel 1 on its own, are removed. Channel 3's inputs are tied to GND. The monitor reads the battery (channel 1) and the total solar input (channel 2).
- Tuned for 6V panels (12 cells, about 7.2V open-circuit): R3 = 309k, so the MPPT set point is 4.93V (was 4.42V, for 5V panels). Modeled, a 6V panel gives 93–99% of its maximum power from 25 to 65 °C, and the set point is now inside the CN3791's specified input range on every part. **With 5V panels, solder JP2 closed**: at 4.93V they stop charging on hot days. J1–J4 are now `Solar_6V`, and the back label reads "SOLAR: 6V PANELS, 20V MAX".
- JP2 (marked `BRIDGE FOR 5V SOLAR`, top-left corner), a new open solder jumper, switches the charger to 5V panels. Bridged, it puts R11 (1.96M, new, under R3) across R3, so R3 becomes 266.9k and the set point 4.42V. Left open, as supplied, the board stays at 4.93V for 6V panels. The PV track under R3 and R4 moved 0.4 mm down to make room for R11.
- After an outside layout review:
  - L1 is turned a quarter turn and sits 0.3 mm lower. Its switch pad now faces Q1, whose drain drops straight into it, and its quiet output pad faces U1's MPPT pin. The switch pad was 0.65 mm from U1's MPPT, VBAT, CSP, VIN and DRV pins; it is now 1.35 mm from U1 and 2.3 mm from the MPPT pin, which is high-impedance (about 75 kΩ) and the most likely to pick up switching noise. To be confirmed on the bench.
  - The CN3791's current-sense lines from R5 run side by side on the bottom layer under L1's quiet pad. They used to split up, one passing under L1's corner, and enclosed about 85 mm²; now about 29 mm².
  - Tracks near the mounting holes moved: the BATT+ sense line at H2 and JP2's line at H3 now stay at least 3 mm from the hole centres (were 2.7 and 2.6 mm). C6's pad at H2 stays 2.8 mm away, so **mount the board with nylon washers and standoffs**, not metal ones.
- JP1 uses a new project footprint, `SolarNode:NTC_SolderPads_Bridged_P2.54mm`: two pads joined by a trace. The status LEDs now work as supplied (they were off until JP1 was bridged); cut the trace to turn them off. A lit LED draws about 3 mA from the panels. JP1 moved to the left edge, R1 took its place and the LED supply no longer hops to the bottom layer.
- The front silkscreen has function labels only. J1–J6 have one label each with both polarity marks, `+` on the pin-1 side and `-` on the GND side: `+S1-` to `+S4-`, `+1S BATT-` and `+LOAD-`. The other labels are `SW BATT`, `SW LOAD`, `I2C` and `LED`. Reference designators aren't printed.
- J4 and J3 on the bottom edge sit directly under J1 and J2, with their `+S4-` and `+S3-` labels (0.625 mm and 0.875 mm further left than in the first version of this board).
- The input diodes D5–D8 are 1N5819W in SOD-123 (was 1N5819WS in SOD-323), so each solar input is good for 0.5 A instead of about 0.3 A. To fit them, J1, J2 and J4 move 0.45 mm left and J3 0.3 mm; J2 is also 0.2 mm lower. The mounting holes and the other connectors don't move.
- The MPPT divider's resistors are about ten times larger than in the first layout: R4 is 100k (was 10k) and R3 is 309k (was 26.7k; see the 6V-panel change above). At night the battery back-feeds the charger's input through the inductor and Q1. The first layout's divider drew about 95 µA from it; this one draws about 10 µA. Total night drain on this path is about 30 µA, not the 21 µA the README used to give (that figure was the chip alone).
- The README has a new "Choosing panels" section: 6 V panels are preferred, and panels that only reach about 5.5 V open-circuit lose most of their output in heat.
- The README now says the power monitor can't resolve a node's sleep current.
- The back label reads "SNAP Power Controller v1.1 / Nov. 20, 2026", the project's new name. J9's pin names are printed under its pads on the back.
- Printed under it: check polarity; battery 1S Li-ion 4.2 V only; solar 5–6 V panels, 20 V max, 0.5 A max per input; load 1 A max; and a notice that the board is provided as is, with no warranty, and liability limited to the purchase price.
- The README lists the same limits under Safety, and gives the board's dimensions.

### Upgrading from v1.0

- **Enclosure:** the board is 36.4 × 23.6 mm with four M2 holes 31.4 × 18.6 mm apart (v1.0: 56.5 × 29 mm, M3 holes 48.5 × 21 mm apart). Mounts made for v1.0 won't fit. Use nylon washers and standoffs.
- **I2C cable:** a cable wired for v1.0's J9 puts SDA and GND on the wrong pins. Don't move cables between v1.0 and v1.1 boards without checking.
- **Firmware:** set it up for an INA3221 at 0x42 instead of an INA219 at 0x40. Anything else at 0x42 on the bus will clash.
- **Switch plugs:** J7 and J8 need 2.54 mm plugs or jumper caps.
- **Panels:** the board is set for 6 V panels. With 5 V panels, bridge JP2.

## v1.1, first layout (2026-11-09, withdrawn 2026-11-20)

The 52 × 29 mm board, which also read panel 1 on its own. Its release was withdrawn on Nov. 20, 2026 and replaced by the board above: discard its Gerbers, BOM and placement file. The design stays in the repository's history at commit 652d64c. It was never built.

v1.1 is not a drop-in replacement for v1.0. The board outline, the mounting holes, the I2C connector pinout and the power monitor's type and address all change; see **Upgrading from v1.0**.

### Power monitor

- A three-channel INA3221 (U2, VQFN-16) replaces the INA219. It reads the battery (CH1, shunt R6), all panels together (CH2, shunt R7) and panel 1 alone (CH3, new 0.1 Ω shunt R10 between J1 and D5) at the same time.
- The SOLAR/BATT slide switch SW3 is removed. The INA219 could only measure the shunt SW3 selected, and firmware couldn't tell which one that was.
- The I2C address is 0x42 (was 0x40), the INA3221 default in Meshtastic and MeshCore.

### Protection and charging

- Q2, an AO3401A P-channel FET at the battery connector, blocks a reversed cell. With the cell the right way round it costs about 60 mV at 0.8 A.
- The MPPT set point is 4.42 V (R3 = 26.7k), down from 4.58 V (28.0k), so hot panels keep more of their output. Modeled for a 5 V panel: 99% of maximum power at 25 °C and 84% at 65 °C, against 100% and 71% before. 4.42 V is below the CN3791's specified 4.5 V minimum input; the README explains why it is kept and gives the in-spec value for 6 V panels (R3 = 30.1k, 4.83 V).
- JP1, an open solder jumper on the top, sits in the status LEDs' supply. The LEDs stay off and draw nothing until it is bridged.

### Connectors

- J7 (SW_BATT) and J8 (SW_LOAD) are 2.54 mm pin headers instead of Micro JST 1.25. An unused switch position can take a jumper cap, and a switch plug can't be mistaken for a power connector.
- J9 (I2C) is now 1 VCC, 2 GND, 3 SCL, 4 SDA, the order of the common red/black/yellow/white cable. v1.0 has SDA on pin 2 and GND on pin 4.
- J9 moves to the left end of the board. The battery and VOUT connectors (J5, J6) sit under the inductor, and J7 and J8 are at the right end.

### Board

- The outline is 52 × 29 mm (was 56.5 × 29 mm), with the same 2 mm corner chamfers.
- The four M3 holes are still 4 mm in from each edge, so the hole pattern is 44 × 21 mm (was 48.5 × 21 mm).
- The copper is drawn by hand from fixed coordinates (`tools/draw-routes.py`) instead of auto-routed, so the tools reproduce the board exactly. Only 25 mm of track is left on the bottom layer, which is one ground plane over about 87% of the board, with ground stitching vias on a 3 mm grid.
- Minimum track width is 0.2 mm (was 0.25 mm) on a few sense lines that pass between pads.

### Silkscreen

- `+` and `-` marks at the solar (J1–J4), battery (J5) and VOUT (J6) connectors.
- `SW_BATT` and `SW_LOAD` printed above the switch headers, pin names beside J9 on the back, and "Solar Charge Module v1.1" on the back.
- J9 has no reference designator, only the `I2C` label.

### Documentation and licence

- The hardware design is licensed under CERN-OHL-P-2.0 and the scripts in `tools/` under MIT.
- The README gains a Safety section, the first test results (from v1.0 boards) and corrected XIAO I2C pins (D6 and D7).

### Upgrading from v1.0

- **Enclosure:** the board is 4.5 mm narrower and the two hole columns are 4.5 mm closer together. Mounts made for v1.0 won't fit.
- **I2C cable:** a cable wired for v1.0's J9 puts SDA and GND on the wrong pins. Don't move cables between v1.0 and v1.1 boards without checking.
- **Firmware:** set it up for an INA3221 at 0x42 instead of an INA219 at 0x40. Anything else at 0x42 on the bus will clash.
- **Switch plugs:** J7 and J8 need 2.54 mm plugs or jumper caps.

### Earlier v1.1 files

A v1.1 release was published on Nov. 5, 2026 and withdrawn. It was the v1.0 board with polarity marks added, and one early set of its files had J5 and J6 swapped by mistake. Discard any v1.1 files downloaded before Nov. 9, 2026.

## v1.0 (2026-11-05)

First release: a CN3791 MPPT Li-ion charger with an INA219 power monitor, for solar mesh nodes.

- 56.5 × 29 mm, 2 layers, four M3 holes
- Up to four 5 V panels, 0.8 A charge current, 4.58 V MPPT set point
