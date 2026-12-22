# Changelog

Changes to the Solar Charge Module that matter to someone building or using the board. Versions match the release tags and the label on the back of the board.

## Unreleased, branch `cn3163`

Documentation only; the board and its files are unchanged from v1.0_cn3163.

- The README now covers only this variant, plus comparisons with the CN3791 board. The component map of a SNAP build with a different charge controller, its parts table, and the test results from CN3791 v1.0 boards are gone.
- The README now shows the built board: photos, example wiring, pinout, a comparison with the CN3791 board, and an example SNAP v1.2 build with seven days of telemetry. These replace the old wiring diagram and the top and angled renders. The dimension drawing is now its own image, `docs/images/dimensions.png`.
- The README now has the NTC test results: on a built board, charging paused in a freezer and in a heated enclosure, and resumed each time. The full report is in the [whitepaper](https://jaisorgadgets.com/support/whitepapers/snap-power-controller-cn3163-ntc-testing/).
- The README now says the CN3163's 130 °C is its die temperature for thermal regulation, not a board or ambient rating, and lists the operating ambient range, −40 to 85 °C, under Limits.
- The README's panel limit is now 16 V open-circuit (as rated at 25 °C), not 18 V. U3 is still rated 18 V in, but a panel's open-circuit voltage rises about 0.34 % per °C in the cold, so an 18 V panel would reach about 20.8 V at −20 °C, over U3's 20 V absolute maximum. The v1.0 back label still says 18 V.
- New README section, Higher-voltage panels: U3 burns the difference between the panel and 5 V whenever the charger asks for less than the panel can give, so above 6 V a panel has to be small (about 0.2 A short-circuit total for 9 V panels, 0.1 A for 12 V), and it delivers only about 40–70 % of its rated power.

## v1.0_cn3163 (2026-11-20), branch `cn3163`

The CN3163 variant of the board on `main`, and its first release. Not built or tested. ERC reports 0 violations; DRC reports 0 violations, 0 unconnected items and 0 schematic parity issues. Its files don't match the v1.1 release files, which are `main`'s CN3791 board.

### Release files

- The fab files are named `SNAP_Power_Controller_CN3163_v1.0_*` (were `SolarChargeModule_v1.1_*`), and the title-block revision is 1.0.
- Every BOM line has a JLCPCB/LCSC part number, Basic parts wherever one fits. D5–D8 are Changjiang B5819W (C8598): 1 A, 0.6 V at most at 1 A. The first match JLCPCB's tool offered for "1N5819W" was a 350 mA part.

### Charger

- A CN3163 linear charger replaces the CN3791 MPPT buck charger. Q1, D2, L1, R5, the MPPT divider R3/R4, C4, C5 and the old R2 and C2 are removed. The new R2 = 1.5k sets the charge current to 0.79 A (was 0.8 A).
- The CN3163 reduces its charge current to keep its input at 4.4 V or above. That threshold is fixed, so there is no set point to tune (the CN3791 board's was 4.42 V).
- U3, an LDL1117S50R 5.0 V regulator, sits between the solar shunt and the charger, with a new C2 = 10 µF on its output. Every CN3163 pin is rated 6.5 V at most; U3 makes panels up to 18 V open-circuit safe. The status LEDs take their supply after U3.
- C3, on the battery side, is 10 µF (was 22 µF).
- Battery temperature sensing: R3 = 4.7k from VCHG to TEMP and R4 = 47k from TEMP to GND, as in the datasheet's Figure 7, for a 10k B3950 NTC across R4 (TH1, off the board). Charging pauses below about 1 °C and above about 46 °C. TEMP was tied to GND before.
- JP2, a solder jumper bridged by a trace, holds TEMP at GND as supplied, so sensing is off and the board charges without an NTC, as before. Its pads are the NTC's solder pads: cut the trace, then solder the NTC to them. With JP2 closed, R3 draws about 1 mA from VCHG while the panels are lit.
- JP1 uses JP2's footprint: two pads joined by a trace. The status LEDs now work as supplied (they were off until JP1 was bridged); cut the trace to turn them off. A lit LED draws about 3 mA from the panels.
- The charger runs warmer: as a linear charger it turns the input-to-battery difference into heat, about 0.55 W at full current from panels.

### Board

- The same 36.4 × 23.6 mm board as `main`, with four M2 mounting holes. The connectors, the INA3221, the input diodes, the shunts, Q2 and the LEDs are in `main`'s exact positions; the charger parts take the space of the old buck stage. Re-routed, with six thermal vias in the CN3163's exposed pad.
- JP2 (marked `NTC`) sits left of D5, with R3 and R4 below it. TEMP runs on the bottom layer from U1 pin 1. To make room, JP1 is 3.2 mm lower and R1 lies flat under D3. U1 pin 1 lost its ground via. The footprint for JP2 is in a new project library, `SolarNode.pretty`.
- Tracks near the mounting holes moved, after an outside layout review: VCHG to the NTC divider now runs on the bottom layer under JP1 (it passed 2.2 mm from H3's centre), TEMP's via at H1 and the BATT+ sense line at H2 (as on `main`) moved out. Every track is now at least 3 mm from a hole centre. Two bare pads stay closer, C6's at H2 (2.8 mm) and JP1's at H3 (2.7 mm), so **mount the board with nylon washers and standoffs**, not metal ones.
- As on `main`: J4 and J3 on the bottom edge sit directly under J1 and J2 (0.625 mm and 0.875 mm further left than before), with their `+S4-` and `+S3-` labels.
- As on `main`: R10 and INA3221 channel 3 are removed, and channel 3's inputs are tied to GND. The front silkscreen has function labels only (`+S1-` to `+S4-`, `+1S BATT-`, `+LOAD-`, `SW BATT`, `SW LOAD`, `I2C`, `LED`), at 0.6 mm minimum.
- As on `main`: the input diodes D5–D8 are 1N5819W in SOD-123 (was 1N5819WS in SOD-323), so each solar input is good for 0.5 A instead of about 0.3 A.
- The back label reads "SNAP Power Controller CN3163 v1.0 / Nov. 20, 2026". Printed under it: check polarity; battery 1S Li-ion 4.2 V only; solar 5–6 V panels, 18 V max (20 V on the CN3791 board, now set by U3), 0.5 A max per input; load 1 A max; and a notice that the board is provided as is, with no warranty, and liability limited to the purchase price. The README lists the same limits under Safety.

## v1.1 (2026-11-09)

Not built or tested yet. ERC reports 0 violations; DRC reports 0 violations, 0 unconnected items and 0 schematic parity issues. The test results in the README are from v1.0 boards.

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
