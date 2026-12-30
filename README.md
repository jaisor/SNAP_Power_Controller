# SNAP Power Controller

A small solar charger board for a single-cell (1S) LiFePO4 battery, built for solar-powered LoRa mesh nodes such as [SNAP v1.2](https://makerworld.com/en/models/3360988-snap-v1-2-solar-node-adaptable-platform-2x200ma). Up to four panels feed a CN3801 MPPT buck charger. A switched output powers the node and turns off when the cell runs low, charging stops when the board is too cold or too hot, and an INA3221 reports the battery's and the panels' voltage and current over I2C.

Designed in KiCad 10.

> **Status:** this branch (`dev_1.2`) holds v1.2. The schematic and the board layout are drawn, and ERC and DRC report no errors. **Nothing has been built or tested yet**; see [Pre-production to-do](#pre-production-to-do). The built and tested board is the [v1.1 release](https://github.com/jaisor/SNAP_Power_Controller/releases/tag/v1.1) on `main`, with its test results.

<p align="center">
  <img src="docs/images/v1.2/board-angle.png" alt="3D render of the v1.2 board, 36.4 × 24.6 mm: four solar inputs on the left, the CN3801 charger and inductor in the middle, the INA3221 at the top, battery and load connectors and the two switch headers on the right" width="800">
</p>

As supplied, the board is set for 6V panels. One 3-way solder jumper on the back sets it for 5V, 10V or 12V panels instead, so each type of panel gives the most it can. 20V open-circuit is the limit, not a panel's nominal voltage: see [Choosing panels](#choosing-panels).

This branch covers the LiFePO4 version of the v1.2 board. It is the [`dev_1.2`](https://github.com/jaisor/SNAP_Power_Controller/tree/dev_1.2) board, which charges Li-ion, with four changes: the CN3791 charger is swapped for the CN3801, its LiFePO4 version with the same pinout, which charges to 3.625V instead of 4.2V; the load cutoff turns back on at 3.35V instead of 3.51V; the back label and the knockout badge under JP2 name the battery type (`LIFEPO4` where the Li-ion board says `LITHIUM`); and the solder mask is red instead of green, so the two boards can't be mixed up. Placement and copper are the same. A lower-cost linear version, the CN3163 board, is on the [`cn3163` branch](https://github.com/jaisor/SNAP_Power_Controller/tree/cn3163).

## Built for solar mesh nodes

This controller is meant for solar mesh nodes like the [SNAP v1.2: Solar Node Adaptable Platform](https://makerworld.com/en/models/3360988-snap-v1-2-solar-node-adaptable-platform-2x200ma). It simplifies their build in four ways:

- **Easy, clean connections:** the panels, battery, node and switches each plug into their own connector. Panel wires can also be soldered straight to pads on the back.
- **Improved solar charging:** an MPPT charger with a diode for every panel built into the board.
- **Protection for the cell and the node:** the load turns off before the cell runs flat and back on once it has recovered, and charging stops in freezing or hot weather.
- **I2C power sensing:** the battery and the total solar input, read at the same time.

I2C power sensors are supported natively by both [Meshtastic](https://meshtastic.org) and [MeshCore](https://github.com/meshcore-dev/MeshCore). In most cases the node recognizes the INA3221 automatically once it's connected.

### Example wiring

<p align="center">
  <img src="docs/images/v1.2/pinout.png" alt="Pinout of the v1.2 board: solar inputs J1 to J4, I2C J9, battery J5, load J6, switch headers J7 and J8, the temperature sensor U3 and the LED cut mark. Plus is the left pin on every power connector" width="900">
</p>

The table is for a two-panel SNAP v1.2 build.

| Board connector | Connects to |
|---|---|
| J1, J2 (Solar_6V) | Two 6V panels (12 cells, about 7.2V open-circuit). J3 and J4 take up to two more. Each input also has a pair of solder pads on the back, behind its connector, for soldering the panel wires instead. The [FellDen 5V 200mA 110×60mm panels](https://www.amazon.com/dp/B0BND5NYGK) that SNAP v1.2 uses work too, once JP2 is set for 5V: see [Solder jumpers](#solder-jumpers) |
| J5 (BATT) | A LiFePO4 cell (1S, 2.5–3.6V), such as an 18650 or 26650, in its holder. Use a protected cell, or add a LiFePO4 protection board. Node firmware that assumes a Li-ion cell shows the wrong battery percentage |
| J8 (SW_LOAD) | The SNAP on/off switch cap's latching button. To cut the battery entirely, use J7 (SW_BATT) as well, or instead |
| J7 / J8 left unswitched | Both switch connectors are in series with the power path, so an unused one needs a 2.54mm jumper cap, or a wire bridging its pads on the back of the board. Otherwise the battery or the node stays disconnected |
| J6 (VOUT) | The XIAO nRF52840's BAT+ / BAT− pads |
| J9 (I2C) | XIAO 3V3 → VCC, D6 → SDA, D7 → SCL, GND → GND, on a 4-wire cable coloured red VCC, black GND, yellow SCL, white SDA. These pins need Meshtastic's I2C build profile (see below) |
| `LED` cut mark | Nothing. The status LEDs work as supplied. To turn them off for good, cut the trace at the mark |
| JP2, JP5, JP4 (back) | Nothing with 6V panels. With 5V panels, join JP2's middle pad to its `5V` pad with solder |

Why does Meshtastic need a custom build? Its default XIAO nRF52840 profile uses D6 and D7 as a UART for a GNSS module. The [`seeed_xiao_nrf52840_kit_i2c`](https://github.com/meshtastic/firmware/blob/develop/variants/nrf52840/seeed_xiao_nrf52840_kit/platformio.ini) profile puts I2C on them instead. No code changes are needed: select that profile in PlatformIO and build it.

```bash
pio run -e seeed_xiao_nrf52840_kit_i2c
```

The XIAO's I2C pins per build are below. D4 and D5 can't be used with the Wio-SX1262, because the radio uses them. J9's wiring is the same as on [v1.1](https://github.com/jaisor/SNAP_Power_Controller/releases/tag/v1.1), where the first build was tested.

| Firmware build | SDA | SCL | Status |
|---|---|---|---|
| Meshtastic `seeed_xiao_nrf52840_kit_i2c` | D6 | D7 | Tested with a v1.1 board |
| Meshtastic `seeed_xiao_nrf52840_kit`, the default (D6/D7 are the GNSS module's UART) | NFC1 pad (underside) | NFC2 pad (underside) | From the firmware source, not tested |
| MeshCore `Xiao_nrf52` | D7 | D6 | From the firmware source, not tested |

The INA3221 uses address 0x42. Meshtastic also expects the DFRobot Lark weather sensor at 0x42, so the two can't share a bus.

In Meshtastic, enable power metrics in the telemetry settings so the readings are sent to the mesh.

## Features

- **Solar input:** up to four panels in parallel (Micro JST 1.25, or 2.54mm solder pads on the back), each isolated by its own 1N5819W Schottky (SOD-123), good for 0.5A per input, so a shaded or unplugged panel doesn't drag the others down.
- **MPPT charging:** [CN3801](https://www.lcsc.com/datasheet/C840499.pdf) PWM buck charger, the LiFePO4 version of the CN3791, with constant-voltage MPPT. The set point is 4.93V for 6V panels as supplied; JP2 on the back changes it to 4.42V for 5V panels, 8.9V for 10V panels or 10.1V for 12V panels. Charges at 0.8A to 3.625V (CC/CV, trickle charge below 2.41V, automatic recharge below 3.32V); cut JP4 for 0.4A.
- **Charge temperature cutoff:** U3, a [TMP390](https://ti.com/lit/gpn/TMP390) temperature switch, stops charging below 0°C and above 46°C and lets it resume at 5°C and 41°C. It reads the board's temperature, not the cell's. Cut JP5 to turn it off.
- **Load cutoff:** U4, a [MIC841L](https://e2e.ti.com/cfs-file/__key/communityserver-discussions-components-files/14/Microchip_2D00_MIC841.pdf) voltage supervisor, turns VOUT off through Q3 when the cell falls to 3.2V and back on at 3.35V.
- **Battery and load switching:** connectors for two panel-mount switches. **SW_BATT** disconnects the battery from everything. **SW_LOAD** cuts only the output, so the battery keeps charging.
- **Output:** VOUT connector (Micro JST 1.25) that powers the module from the battery.
- **Reverse-battery protection:** Q2, a P-channel MOSFET between the battery connector and the rest of the board. A cell plugged in backwards is blocked instead of shorting through the charger. With the cell the right way round, Q2 is fully on in both directions, adding about 60mV of drop at 0.8A.
- **Power monitoring:** [INA3221](https://www.ti.com/lit/ds/symlink/ina3221.pdf) at I2C address 0x42, on two channels: the battery (bidirectional current plus voltage) and the total solar input. The third channel is unused.
- **Status LEDs:** red while charging, green when charging is done, at about 0.6mA from the panels. A silkscreen mark marked `LED` shows where to cut the trace that feeds them.

## Choosing panels

As supplied, the board is tuned for "6V" panels: 12 cells, about 7.2V open-circuit and about 6V at maximum power at 25°C. The charger holds its input at 4.93V and each input diode drops about 0.35V, so a panel works at about 5.3V. A panel's maximum-power voltage falls about 0.4% per °C, to about 5V at a 65°C cell temperature, so the set point sits between a cool panel's maximum-power voltage and a hot one's.

JP2 on the back matches the charger to the panels, so each type works near its best voltage. Its middle pad is the CN3801's MPPT pin:

| Panels | Open-circuit at 25°C | JP2 | Set point at VIN |
|---|---|---|---|
| 5V (10 cells) | about 6V | Middle pad joined to `5V` | 4.42V |
| 6V (12 cells), as supplied | about 7.2V | Open | 4.93V |
| 10V (20 cells) | about 12V | All three pads joined | 8.92V |
| 12V (24 cells) | about 14.4V | Middle pad joined to `12V` | 10.14V |

Two 5V panels wired together, the plus of one to the minus of the other, make a 10V panel; two 6V panels make a 12V one.

The model below covers the 5V and 6V settings:

| Panel | Open-circuit at 25°C | Share of maximum power at 25 / 45 / 65°C, JP2 open (4.93V) | JP2 set for 5V (4.42V) |
|---|---|---|---|
| "6V" panel, 12 cells | about 7.2V | 93 / 99 / 99% | 85 / 92 / 98% |
| "6V" panel with a lower maximum-power voltage (about 5.8V) | about 7.0V | 96 / 100 / 95% | 88 / 95 / 100% |
| "5V" panel, 10 cells | about 6.0V | 97 / 74 / 18% | 99 / 99 / 84% |
| "5V" panel that measures about 5.5V, like SNAP v1.2's | about 5.5V | 62 / 7 / 0% | 98 / 80 / 31% |

The temperatures are the panel cells', not the air's. All figures come from a single-diode panel model with the input diode's drop, not from measurements. For 6V panels, 309k is within a few percent of the best fixed set point from 25 to 65°C; 301k (4.83V) and 316k (5.01V) are close alternatives. The 10V and 12V settings haven't been modeled.

**With 5V panels, set JP2 for 5V.** At 4.93V a 5V panel stops charging on hot days. The `5V` side puts R11 (1.96M) across R3: 309k ∥ 1.96M = 266.9k, which sets 4.42V, below the CN3801's specified 4.5V minimum input: typical parts run down to their 3.8V undervoltage lockout, but the datasheet doesn't guarantee it. 4.93V is inside the specification on every part. The loss with 5V panels comes from the diode drop as much as the set point: a lower-drop input diode, or an ideal-diode circuit rated above the panel's open-circuit voltage, would recover most of it.

**12V panels and the 20V limit.** A 24-cell 12V panel reaches about 16.6V open-circuit at −20°C, which fits. Most panels sold as "12V" have 36 cells and read about 21–22V open-circuit, more in the cold, so they are over the limit; that is why the back of the board says `12V (20V MAX)`.

## Schematic

[![Schematic](docs/images/schematic.svg)](docs/images/schematic.svg)

The charger follows the CN3791 datasheet's typical application circuit (Figure 1), with U1 replaced by the CN3801, which has the same pinout, input range (4.5–28V), MPPT reference and current sense, and with these changes and additions. The reasons behind each v1.2 choice are in [docs/v1.2-proposal.md](docs/v1.2-proposal.md).

| Item | Value | Why |
|---|---|---|
| Charge current | 0.8A: R5 ∥ R13, 0.30Ω each, with JP4 bridged. 0.4A with JP4 cut | I<sub>CH</sub> = 120mV / R<sub>sense</sub>: 0.15Ω gives 0.8A, R5 alone 0.4A. 0.8A leaves margin on the 1.0A-rated connectors. JP4 sits right behind R13, and its tracks and vias add about 3mΩ to R13's path, under 1%. The charger ends a charge at 16% of full scale, 128mA or 64mA; the node's current flows through R5 too, so a node drawing more than that keeps the charger holding 3.625V instead of finishing. |
| Charge voltage | 3.625V ±40mV, fixed in the CN3801 | The LiFePO4 version of the CN3791. Trickle charge at 17.5% of the set current below 2.41V; charging ends at 16% of it and starts again below 3.32V. It also stops at 3.88V (1.07 × 3.625V) as overvoltage protection. Figures from the Consonance datasheet (Rev 1.0), which also confirms the pinout matches the CN3791's. |
| MPPT set point | 4.93V at VIN (R3/R4 = 309k/100k), JP2 open | V<sub>MPPT</sub> = 1.205V × (1 + R3/R4). Across the CN3801's 1.18–1.23V reference (the same as the CN3791's) that's 4.83–5.03V, inside its 4.5V minimum input on every part. Charging starts once VIN passes about 5.03V (MPPT pin at 1.23V). The divider is 309k/100k and not 30.9k/10k so that it draws about 9µA, not 90µA, from the battery at night (see D1 below); the MPPT pin's bias current (±100nA at most) moves the set point by under 31mV. See [Choosing panels](#choosing-panels). |
| Other set points | JP2, a 3-way solder jumper: `5V` side → R11 (1.96M) across R3; `12V` side → R12 (71.5k) across R4 | R3 ∥ R11 = 266.9k gives 4.42V. R4 ∥ R12 = 41.7k gives 10.14V. Both gives 8.92V. R11 and R12 sit next to JP2, so an open side leaves only a 2–3mm stub beside the MPPT node's pad. The MPPT node itself runs out to JP2 and JP5 (see **Routing** under [Dimensions](#dimensions)). |
| Charge temperature cutoff | U3 TMP390A2, R14 = 3.32k (46°C), R15 = 21.5k (0°C), both open-drain outputs through JP5 to the MPPT pin | Either output pulls the MPPT pin low, which holds the charger off. Trips at 0°C and 46°C, resumes at 5°C and 41°C; ±1.5°C from 0 to 70°C; 0.5µA. It sits at the left edge, away from the power stage, and reads the board, not the cell: the cell warms and cools more slowly. While charging is held off the panels don't power the node either, so in a long freeze the node runs on the cell. The datasheet says only that a charge starts with MPPT above 1.23V. Bench tests on a [v1.1](https://github.com/jaisor/SNAP_Power_Controller/releases/tag/v1.1) board showed that pulling it low also stops a charge already running, and that charging resumes when it is released (see [Pre-production to-do](#pre-production-to-do)). The red charging LED stays on while charging is held off. |
| Load cutoff | U4 MIC841L, divider R16/R17/R18 = 1.82M/51.1k/1.10M, C9 = 100nF, Q3 AO3401A with R19 = 100k | Off at 3.20V, on at 3.35V, nominal. Off stays at 3.2V, as on the Li-ion board, because Meshtastic puts the node into deep sleep below 3.10V, and the XIAO kit variant has no input to wake it when the battery recovers; cutting the power first lets the node restart cleanly (from the firmware source, not tested). That leaves roughly 10–15% of a LiFePO4 cell's charge unused. On is 3.35V, not 3.51V: a LiFePO4 cell only reaches 3.5V near the end of a charge, while a nearly empty one rests at about 3.2–3.25V, so only charging lifts it past 3.35V and a resting cell can't switch the node back on and off. C9 ignores dips shorter than about 70ms. R19 slows Q3's gate to limit inrush. Q3's body diode still lets a node on USB charge the cell, outside the temperature cutoff. Most LiFePO4 cells rest below 3.35V at any charge level, so a cell first connected leaves the node off until the charger has run, for example once the panels see sun. |
| Blocking diode D1 | omitted | The input diodes already stop the battery feeding back into the panels, and leaving D1 out saves ~0.4V of headroom. The trade-off: in the dark the battery back-feeds VIN through L1 and Q1's body diode, so everything on VIN drains the battery. With the additions the board draws a few tens of µA at night: the CN3801's sleep current (its datasheet gives up to 15µA into BAT at 3.6V; the Li-ion CN3791 draws about 21µA), about 8µA through R3/R4, and about 3µA for U3, U4 and the cutoff divider (datasheet figures, not measured). |
| Inductor | 47µH, in the 6 × 6mm Bourns SRN6045TA footprint | Meets the datasheet's L > 5 × (VCC − VBAT) µH, which is about 39µH at 10.1V in and a 2.4V cell (the end of trickle charge). Ripple is about 0.08A at 4.93V in and 0.16A at 10.1V in, both to a 3.3V cell. The part is named in [docs/v1.2-proposal.md](docs/v1.2-proposal.md). |
| Input diodes | 1N5819W, SOD-123 (40V/1A) | Rated 0.5A per input here: about 0.2W in the diode, which the SOD-123 package handles with margin in a warm enclosure. |
| Status LEDs | R1 = 5.1k, fed through a plain trace with a cut mark | 5.1k keeps R1's heat low at the 10V and 12V settings; the LEDs run at about 0.6mA, so they are dim. |

## PCB

<p align="center">
  <img src="docs/images/v1.2/board-top.png" alt="Top side of the v1.2 board, 3D render" width="440">
  <img src="docs/images/v1.2/board-back.png" alt="Back of the v1.2 board, 3D render: module label, the panel wire pads, the three solder jumpers and the I2C pin names" width="440">
</p>

| Area | Parts |
|---|---|
| Corners | M2 mounting holes H1–H4 |
| Top edge | Solar inputs J1 (`+S1-`) and J2 (`+S2-`), the 4-pin I2C connector J9, then the INA3221 (U2) with its bypass capacitor C6 |
| Left edge | The temperature switch U3 with R14, R15 and C7, away from the power stage. Below them JP2's set-point resistors R11 and R12, R1 and the `LED` cut mark |
| Upper middle | Input diodes D5/D6 and the solar shunt R7, then the buck power stage: C1/C5, Q1, D2, with the I2C pull-ups R8/R9 above Q1. Right of D2: the reverse-battery MOSFET Q2 and the battery shunt R6 |
| Middle | CN3801 (U1), with C2, the status LEDs D4/D3, R2 and C4 on its left, and the MPPT divider R3/R4 under it. L1 is to its right, its switch pad facing Q1 and its quiet pad facing U1's MPPT pin. Q3, the load switch, sits above J7 |
| Right edge | Battery (J5, `+1S BATT-`) and VOUT (J6, `+LOAD-`) |
| Lower middle | The charge-current shunts R13 and R5 side by side under L1, with C3 below them. The load-cutoff supervisor U4 with R16–R18, C8 and C9, left of J8 |
| Bottom edge | Solar inputs J4 (`+S4-`) and J3 (`+S3-`), directly under J1 and J2, with their diodes D8/D7 lying above them, then the switch headers J7 (`SW BATT`) and J8 (`SW LOAD`) |
| Back | The panel wire pads behind J1–J4. JP5 and JP2 stand at the right edge as seen from the back, behind U3 and R11/R12, with their labels on their left; JP4 is behind R13 and R5, its label above it. The module label and J9's pin names. No components |

Reference designators aren't printed; the silkscreen carries only function labels.

### Copper layout

<p align="center">
  <img src="docs/images/v1.2/layout-top.svg" alt="Top copper layer of the v1.2 board with its silkscreen; the GND pour is shown darker than the tracks" width="440">
  <img src="docs/images/v1.2/layout-bottom.svg" alt="Bottom copper layer of the v1.2 board seen from the back, with its silkscreen; the GND pour is shown darker than the tracks" width="440">
</p>

### Dimensions

<p align="center">
  <img src="docs/images/dimensions.png" alt="Dimension drawing: 36.4 × 24.6mm outline, four 2.2mm holes 31.4 × 18.6mm apart, centre to centre, 2.5mm from the top and sides and 3.5mm from the bottom" width="900">
</p>

| | |
|---|---|
| Outline | 36.4 × 24.6mm, with a 1mm × 45° chamfer on each corner |
| Thickness | 1.6mm PCB, two layers. All components are on the top side; the through-hole connector pins stick out the back |
| Mounting holes | Four, 2.2mm diameter, not plated, for M2 screws |
| Mounting hardware | M2 screws with heads no wider than 4mm, and nylon washers and standoffs. **Don't use metal washers or metal standoffs:** a 5mm M2 washer reaches within 0.5mm of C6's bare pad at H2, and within 0.6mm of masked tracks at H1 and H3 |
| Hole positions | One in each corner, centre 2.5mm from the top and side edges and 3.5mm from the bottom edge |
| Hole spacing | 31.4mm across, 18.6mm down, centre to centre |

**Silkscreen labels:**

- **Connector labels with polarity:** each solar, battery and VOUT connector has one label centred under or over it, with `+` on the pin-1 side and `-` on the GND side: `+S1-` to `+S4-` on J1–J4, `+1S BATT-` on J5 and `+LOAD-` on J6. All six face the same way, so pin 1 is the left pin with the board read as printed.
- **Switch headers:** `SW BATT` left of J7 and `SW LOAD` right of J8, both vertical.
- **I2C connector:** `I2C` under J9 on the front. The pin names (`VCC`, `GND`, `SCL`, `SDA`) are printed under its pads on the back.
- **LED cut mark:** `LED` beside a short mark across the LED trace, left of the LEDs.
- **Back:** the module label, left-justified: "SNAP Power Controller / v1.2, Dec. 23, 2026 / Licensed to Jaisor Gadgets LLC / jaisorgadgets.com / BATTERY: 1S LIFEPO4 3.6V / PROVIDED AS IS. NO WARRANTY. / USE AT YOUR OWN RISK." Above it, the stacked Jaisor Gadgets logo (6.4 × 5.2mm), left of J9's pin names as seen from the back. A few via holes fall under it, as they do under the label. The jumper labels `TEMP CUTOFF`, `5V`, `6V: OPEN` and `12V (20V MAX)` are right-justified against JP5 and JP2 as seen from the back. Centred under them, `LIFEPO4` is printed knocked out of a solid white box (1.2mm letters, 7.3 × 1.8mm box) to mark the battery chemistry; the Li-ion board on the [`dev_1.2`](https://github.com/jaisor/SNAP_Power_Controller/tree/dev_1.2) branch says `LITHIUM` there. `0.8A CHARGE` sits above JP4, and the wire pads are labelled `- S1 +` to `- S4 +`.
- **Text size:** the front labels are 0.6mm text, the board's minimum. Board houses often recommend 0.8–1mm or more, so check that yours prints 0.6mm cleanly. The back labels are 0.7 to 0.8mm.

**Routing** (drawn with pcbnew scripts and a small router; the board file is the source of truth):

- **Power stage:** U1, L1, Q1, D2, C1 and C5 keep their v1.1 positions. L1's switch pad is 1.35mm from U1's DRV, VIN and CSP pins and 2.3mm from the high-impedance MPPT pin, which faces L1's quiet pad.
- **Kelvin sensing:** the CN3801's current-sense lines (CSP, VBAT) run on the top layer between U1 and L1. VBAT passes between R13's pads to reach R5; CSP taps R13's pad, which is the same copper as R5's. The INA3221's channel inputs connect straight to the pads of R6 and R7. The two solar sense lines run between J1/J2 and the diodes, then partly on the bottom layer past J9 to U2.
- **Jumpers:** JP5 and JP2 stand at the board's left edge (the right edge seen from the back). JP5 is next to U3, so its CHG_HOLD line is short; R11 and R12 moved beside JP2. The MPPT line runs from R3/R4 on the top layer below U1, then up the left side on the bottom layer to JP2 and JP5. With JP5 bridged the MPPT node is about 27mm of copper (v1.2's first layout: 24mm with JP2 open, 31–34mm with it set), and none of it comes within 3.5mm of the DRV line or within 4mm of the switch node. JP4 carries up to 0.4A, so it sits behind R13 and R5: about 3mm of 0.6mm track with doubled vias.
- **U3's supply:** a few microamps, tapped from the VBAT sense line under D7 and run along the left edge on the top layer.
- **Battery path:** BATT+ hops to the bottom layer between J7 and R6 on a 0.8mm track with doubled vias.
- **LED cut mark:** about 1.4mm of the LED trace has no other copper near it, so a knife can't reach another track.
- **Ground:** both layers have a GND pour, and the bottom pour is one piece. Apart from the DRV hop from U1 to Q1's gate, nothing but GND runs on the bottom layer under U1, L1, Q1, D2, C1/C5 and R7. U1's ground pin has three vias, two of them under the chip. 107 of the 139 vias are on GND.
- **Track widths:** power paths are 0.6–0.8mm, with short 0.4mm necks into small pads. Signals are 0.2–0.25mm.
- **Size:** 311 track segments (257 on the top layer, 54 on the bottom), about 326mm of track on the top layer and 99mm on the bottom.
- **Mounting holes:** the nearest non-GND copper is C6's pad, 2.9mm from H2's centre; everything else is at least 3mm from a hole centre.
- **Checks:** ERC reports no items; DRC reports 0 violations and 0 unconnected items, and schematic parity is clean.

## Mounting plate

A 3D-printed plate holds the board on its four M2 holes and screws into an enclosure. The files are in [`mechanical/mounting-plate/`](mechanical/mounting-plate/). They carry v1.1 in their names because the plate was drawn for that board; v1.2's holes are the same 31.4 × 18.6mm pattern, so the plate fits.

<p align="center">
  <img src="mechanical/mounting-plate/snap-v1.1-mounting-plate-iso.png" alt="Render of the mounting plate, pin version: a rounded plate with four pillars on the board's hole pattern and four M3 holes" width="440">
  <img src="mechanical/mounting-plate/snap-v1.1-mounting-plate-screw-iso.png" alt="Render of the mounting plate, screw version, with M2 blind holes in the pillars" width="440">
</p>

| | |
|---|---|
| Plate | 43.9 × 31.1 × 2mm, with a sunken logo on top |
| Pillars | Four, 4.5mm diameter, on the board's 31.4 × 18.6mm hole pattern |
| Plate mounting | Four 3.2mm holes, for M3 screws, between the pillars |
| Gap under the board | 2.4mm (pin version) or 4.4mm (screw version) |

Two versions:

| Version | Files | Holds the board with |
|---|---|---|
| Pin | `snap-v1.1-mounting-plate.stl` / `.step` / `.sc` | Snap-fit pins through the board's 2.2mm holes. No tools or screws |
| Screw | `snap-v1.1-mounting-plate-screw.stl` / `.step` / `.sc` | M2 screws into 1.94mm × 3mm blind holes in 4.4mm pillars. 6.4mm tall overall |

- **Print:** use the `.stl`. The `.step` is for editing in other CAD tools, and the `.sc` is the SolidCraft source.
- **Pin fit:** the pins are 2.2mm with a 2.3mm snap bulge. Printers vary, so print one test plate first. If the pins are loose, raise the `pin_bulge_d` parameter in the `.sc` file.
- **Wires on the back pads:** the through-hole pins and any panel wires soldered to the back sit in the gap under the board. With soldered wires, the screw version's 4.4mm leaves more room.
- **Insulation:** the plate is plastic, so it meets the nylon-hardware rule in [Dimensions](#dimensions). With the screw version, use M2 screws with heads no wider than 4mm.
- **Renders:** `snap-v1.1-mounting-plate-iso.png`, `-top.png` and `-pin.png` show the pin version; `-screw-iso.png` and `-screw-top.png` show the screw version.

## Connectors

| Ref | Connector | Pin 1 | Pin 2 | Notes |
|---|---|---|---|---|
| J1–J4 | Micro JST 1.25, 2-pin, plus two 2.54mm solder pads on the back | Panel + | GND | Solar panels, any combination of 1–4, on the JP2 setting that matches them. Use the connector or the pads, not both |
| J5 | Micro JST 1.25, 2-pin | Battery + | GND | 1S LiFePO4, 3.6V |
| J6 | Micro JST 1.25, 2-pin | VOUT | GND | Battery voltage out to the powered module, through SW_LOAD and the load cutoff |
| J7 | 2.54mm pin header, 2-pin | VBAT (charger) | BATT+ (battery) | SW_BATT: panel-mount SPST switch, rated ≥1A or the module's peak current |
| J8 | 2.54mm pin header, 2-pin | VBAT | Load switch Q3 | SW_LOAD: panel-mount SPST switch, same rating |
| J9 | Micro JST 1.25, 4-pin | VCC (3.3–5V) | GND | Pin 3 = SCL, pin 4 = SDA, matching the common red/black/yellow/white 4-wire cable. VCC comes from the MCU and powers the INA3221 |

J1–J6 and J9 are Micro JST 1.25 (Molex PicoBlade-compatible) vertical headers, Molex 53047-0210 (2-pin) and 53047-0410 (4-pin). They mate with standard female cable housings (Molex 51021). J7 and J8 are standard 2.54mm vertical pin headers, which take a 2.54mm female housing or a jumper cap. Notes:

- **Current:** PicoBlade contacts are rated 1.0A. The charge current is 0.8A as supplied to stay under that on the battery connector (J5). Keep the module's load current under 1A too, since it flows through J5 when the panels are dark.
- **No keying between functions:** J1–J6 are the same 2-pin type, so a battery lead fits a solar socket. Check the silkscreen before plugging in. The switch headers take a different plug, so they can't be mixed up with these.
- **Battery polarity:** "JST 1.25" LiPo pigtails have no standard polarity. Check that red goes to the pin marked `+` (pin 1 on J5) before connecting. Q2 blocks a reversed cell, but fit the cell with SW_BATT off anyway: with SW_BATT on in sunlight, the charger's output can partly turn Q2 on and push a limited current into a reversed cell, which heats Q2.
- **Panel wire pads:** seen from the back, `-` is on the left and `+` on the right of each `- Sn +` label. They connect to the same nets as the connector in front of them.

**Operating note:** if SW_BATT is off while the panels are in sun, the charger sees no battery and VBAT pulses around 3.6V. Keep SW_LOAD off in that state.

## Solder jumpers

<p align="center">
  <img src="docs/images/v1.2/jumpers.png" alt="Back of the v1.2 board: the panel voltage jumper JP2 with its four settings, the temperature cutoff jumper JP5, the charge current jumper JP4 and the panel wire pads behind J1 to J4" width="860">
</p>

All three jumpers are bare solder pads on the back, labelled by purpose. JP5 and JP2 are at the right edge as seen from the back, JP4 lower in the middle. Set them before mounting the board, because the back is hard to reach afterwards.

| Jumper | Label | As supplied | To change |
|---|---|---|---|
| JP2 | `12V (20V MAX)`, `6V: OPEN`, `5V` | Open: 6V panels, 4.93V | Join the middle pad to `5V` for 5V panels (4.42V) or to `12V` for 12V panels (10.14V), or join all three pads for 10V panels (8.92V) |
| JP5 | `TEMP CUTOFF` | Bridged: the temperature cutoff is on | Cut the trace between the pads to charge at any temperature. Solder them together to turn it back on |
| JP4 | `0.8A CHARGE` | Bridged: 0.8A | Cut the trace between the pads for 0.4A, for small cells. Solder them together to go back to 0.8A |

## Power monitor (INA3221)

- **Address:** 0x42 (A0 = SDA). That's the INA3221 default in both Meshtastic and MeshCore.
- **Shunts:** both are 0.1Ω, which both firmwares assume. Full scale is ±163.8mV, so about ±1.64A, in 0.4mA steps.
- **What it can't measure:** sleep current. A sleeping node draws 50–100µA, which is 5–10µV across 0.1Ω, below the chip's 40µV step and its offset (up to 80µV). The monitor is for charge and load telemetry, in the tens to hundreds of milliamps; profile sleep current on the bench with a tool made for it. A larger battery shunt isn't an option here: 0.5–1Ω would drop 0.4–0.8V at the 0.8A charge current and exceed the chip's input range.
- **Supply current:** the INA3221 draws 350µA typical, 450µA max, while it converts continuously ([datasheet](https://www.ti.com/lit/ds/symlink/ina3221.pdf)). Its sense inputs add about 10µA each. J9's VCC comes from the node, and the node runs from VOUT, so this current comes out of the same battery day and night: about 8.4mAh a day (10.8mAh at the maximum), over 10 times the board's own ~33µA night drain. Below the load cutoff the node and the INA3221 are both off. Meshtastic and MeshCore leave the chip in continuous mode; neither uses its power-down mode (checked in their source, Dec. 2026).
- **Cutting it:** power-down mode draws 0.5µA typical, 2µA max. Firmware can set it through the configuration register between telemetry reads, or use single-shot mode, which powers down after each conversion. This is the planned fix ([#12](https://github.com/jaisor/SNAP_Power_Controller/issues/12)); v1.2 has no hardware change for it.
- **Pull-ups:** R8/R9 are 10k I2C pull-ups to the MCU's VCC. Leave them off if the MCU board already has pull-ups.

| Channel | Shunt | Current | Bus voltage |
|---|---|---|---|
| 1 | R6, between BATT+ and the cell | Positive while charging, negative while discharging | Cell voltage, readable even with SW_BATT off. It's measured after Q2, so it reads up to about 50mV off while current flows |
| 2 | R7, between the PV bus and VIN | Total solar current, always ≥ 0 | VIN (panel voltage minus the diode drop) |
| 3 | None: both inputs are tied to GND | Unused, reads zero | Unused, reads zero |

**Firmware support** (checked in the source code on 2026-11-09):
- **Meshtastic:** looks for an INA3221 at 0x42. It reports all three channels' voltage and current as power metrics (channel 3 reads about zero on this board), and uses channel 1 as the battery by default.
- **MeshCore** (not tested on hardware): the XIAO nRF52 build includes INA3221 support (`ENV_INCLUDE_INA3221`). It reports voltage, current and power for each channel.

## Safety

This is an experimental design for charging a LiFePO4 cell. It's provided as is, with no warranty, and hasn't been certified to any safety standard. If you build it, you're responsible for:

- Assembling it correctly and checking connector polarity before connecting a cell. J1–J6 share one connector type, so a lead plugs into the wrong socket easily. Q2 protects against a reversed cell on J5, but not against every fault, such as a battery plugged into a solar input.
- Using a protected cell or a separate protection circuit. The CN3801 charges the cell but doesn't protect it from over-discharge or short circuits; the load cutoff protects against a discharging node, not against a fault.
- Setting JP2 for the panels you connect. A set point far below the panels' working voltage wastes their power; one above it stops charging.
- Knowing that the temperature cutoff reads the board, not the cell, and that a node charging the cell over USB bypasses it.
- Fusing, wiring and an enclosure suited to where the node is installed, including outdoor heat and moisture.
- Mounting it with nylon washers and standoffs. Metal hardware can reach copper near the holes, including the unfused battery rail.
- Not using it where a failure could hurt someone or damage property.

**Limits.** Only the battery type is printed on the back of the board:

| | Limit | Set by |
|---|---|---|
| Battery | One LiFePO4 cell (1S), charged to 3.625V | The CN3801's fixed charge voltage. A Li-ion cell would only charge to about half, and the load cutoff is set for LiFePO4: use the [`dev_1.2`](https://github.com/jaisor/SNAP_Power_Controller/tree/dev_1.2) board for Li-ion |
| Panel voltage | 20V open-circuit at most, in any JP2 setting | The 25V input capacitors and the CN3801's MPPT pin |
| Panel current | 0.5A per input | Heat in each input's 1N5819W diode |
| Load on VOUT | 1A | The connector contacts at J5 and J6 |

**No warranty:** the board is provided as is, and you use it at your own risk. Where the law allows a limit, liability for a board you bought is limited to the price you paid for it. The design itself is covered by the disclaimer in the [licence](#license).

## Pre-production to-do

v1.2 has not been built. Before ordering boards:

- [x] **Bench tests on a [v1.1](https://github.com/jaisor/SNAP_Power_Controller/releases/tag/v1.1) board (done 2026-12-29).** v1.2's temperature cutoff depends on holding the MPPT pin low to stop a charge that is already running, which the CN3791 datasheet doesn't cover. The hold stopped charging at once at full current (7V and 15V in, stiff or current-limited, JP2 open and closed) and near the end of a charge. It kept charging off through a slow input ramp, and charging resumed cleanly each time it was released. After the charger had finished, a hold and release didn't start a new charge. B8 (precharge) was skipped. Results are in [docs/v1.2-fixes.md](docs/v1.2-fixes.md#1-mppt-hold-agreed-2026-12-24), the raw record in [docs/v1.2-bench-log.md](docs/v1.2-bench-log.md).
- [ ] **Settle the open review findings** in [docs/v1.2-review.md](docs/v1.2-review.md): board versus cell temperature, the load cutoff thresholds against Meshtastic's 3.10V shutdown, the fab script, a spare capacitor footprint and a scope check on the MPPT node, and the L1 part. U1's ground (finding 5) was fixed in the layout on 2026-12-24. Agreed fixes are recorded in [docs/v1.2-fixes.md](docs/v1.2-fixes.md).
- [ ] **Check the CN3801 on the bench:** fit one in place of U1 on a v1.1 board (same pinout), charge a LiFePO4 cell to the end, and repeat the hold tests B1 and B4. The temperature cutoff was proven on the CN3791, not on this part.
- [ ] **Check the load cutoff with a LiFePO4 cell:** the node turns off at 3.2V, the cell at rest doesn't turn it back on, and charging does, at 3.35V.
- [ ] **Check L1 at 47µH** on a v1.1 board: stable charging at 4.93V, then at 10.1V with 71.5k across R4 and a 12V panel.
- [ ] **Check a Meshtastic node at its 3.1V shutdown:** lower its supply slowly past 3.1V, then raise it, to see whether it stays asleep. That behaviour is the reason for the load cutoff's thresholds.
- [x] **Prepare the fab package (done 2026-12-30):** every BOM line has an LCSC part, picked on jlcpcb.com with JLCPCB's basic parts where one fits, and the placement file is adjusted for JLCPCB's footprints (see [Fabrication](#fabrication)).
- [ ] **Before ordering:** check stock for U4 (MIC841LYC5-TR, C144322: 34 left on Dec. 30) and L1 (C2827406: 736), and check every part's rotation and polarity in JLCPCB's placement preview.

## Fabrication

There is no v1.2 release yet. The [latest release](https://github.com/jaisor/SNAP_Power_Controller/releases/latest) is v1.1, for the v1.1 board on `main`: don't use its Gerbers, BOM or placement file for this board. The [change log](CHANGELOG.md) lists what changes in v1.2.

The commands below generate the package into `output/fab/`, which isn't tracked in git. Every BOM line has an LCSC part, checked on jlcpcb.com on Dec. 30, 2026. JLCPCB basic parts cover the capacitors, the diodes, the red LED, the MOSFETs and the common resistor values; the ICs, L1, the green LED, the connectors and the odd-value resistors are extended parts, which carry a setup fee each. U4 (MIC841LYC5-TR) was down to 34 in stock and has no drop-in substitute.

| File | Contents |
|---|---|
| `*_gerbers.zip` | Upload this to the board house. 9 Gerber X2 layers (copper, mask, paste and silkscreen on both sides, plus the outline), a Gerber job file, plated and non-plated Excellon drill files, and drill maps |
| `FAB_NOTES.txt` | Order settings and assembly cautions. Order this board with red solder mask and white silkscreen; the board file's stackup says the same, and the Gerber job file passes it on |
| `*_BOM.csv` | BOM in JLCPCB format (Comment, Designator, Footprint, LCSC Part #), plus a Manufacturer Part column |
| `*_CPL.csv` | Pick-and-place file for top-side assembly, in the same coordinates as the Gerbers. Rotations and positions are adjusted for JLCPCB's footprints: SOT-23, SC-70-5 and SOT-563 parts turn 180°, U1 270°, the PicoBlade headers 180° and the pin headers 270°, and each header is placed by the middle of its body instead of pin 1 |

All components are on the top side, as JLCPCB's Economic assembly requires. The PicoBlade headers and the J7 and J8 pin headers are through-hole parts. JP2, JP4 and JP5 are bare solder pads on the back and the LED cut mark is a plain trace, so none of them has a part to place.

Generating the package (after the board is final and DRC is clean):

```bash
OUT=output/fab
P=SNAP_Power_Controller
kicad-cli pcb export gerbers --layers F.Cu,B.Cu,F.Paste,B.Paste,F.Silkscreen,B.Silkscreen,F.Mask,B.Mask,Edge.Cuts --subtract-soldermask --check-zones -o $OUT/gerbers $P.kicad_pcb
kicad-cli pcb export drill --format excellon --excellon-units mm --excellon-zeros-format decimal --drill-origin absolute --excellon-separate-th --generate-map --map-format gerberx2 -o $OUT/gerbers/ $P.kicad_pcb
kicad-cli pcb export pos --format csv --units mm --side both -o $OUT/pos-kicad.csv $P.kicad_pcb
kicad-cli sch export bom --fields 'Value,Reference,Footprint,${QUANTITY}' --labels 'Comment,Designator,Footprint,Qty' --group-by 'Value,Footprint' --ref-range-delimiter '' --exclude-dnp -o $OUT/bom-kicad.csv $P.kicad_sch
node tools/fab-package.js $OUT
```

## Repository layout

```
SNAP_Power_Controller.kicad_pro / .kicad_sch / .kicad_pcb   KiCad project
SolarNode.kicad_sym             project symbol library (CN3801, MIC841L, TMP390)
SolarNode.pretty/               project footprints (PicoBlade headers with back wire pads, narrow-pad SOT-563)
SolarNode.3dshapes/             3D models of the PicoBlade 53047 headers, which KiCad doesn't have
sym-lib-table / fp-lib-table
tools/
  make-board-images.py          renders the board and draws the pinout, jumper and copper layout images in docs/images/v1.2/
  make-dimensions.py            draws docs/images/dimensions.png
  make-picoblade-model.ts       SolidCraft script that builds the models in SolarNode.3dshapes/
  fab-package.js                JLCPCB BOM/CPL (LCSC parts, rotation fixes), fab notes and Gerber zip from the kicad-cli exports
  gen-schematic.js              generates the earlier 52 × 29mm board's schematic; don't run it on this design
  place-pcb.py, draw-routes.py  place and route the earlier 52 × 29mm board; don't run them on this design
  route-pcb.py                  the earlier auto-router, kept for reference
mechanical/mounting-plate/      3D-printed mounting plate: pin and screw versions (.stl, .step, SolidCraft .sc), renders and a photo
docs/
  images/                       images used in this README (v1.2/: renders, pinout, jumpers and copper layout of the v1.2 board)
  v1.2-proposal.md              why v1.2's circuit looks as it does
  v1.2-considerations.md        ideas considered for v1.2 that are not in it
  v1.2-review.md                design review of v1.2, with findings
  v1.2-fixes.md                 agreed fixes and bench tests for the review findings
ideas/                          ideas for later versions
CLAUDE.md                       design decisions and working notes
LICENSE                         CERN-OHL-P-2.0 (hardware design and documentation)
tools/LICENSE                   MIT (scripts)
```

See [CLAUDE.md](CLAUDE.md) for the full design rationale and workflow. Generated outputs (`output/`: BOM, reports, fab files) are not tracked.

## Editing the design

The schematic and board are edited by hand in KiCad. **Don't run `gen-schematic.js`, `place-pcb.py`, `draw-routes.py` or `route-pcb.py` on this design:** they build the earlier 52 × 29mm board and overwrite the schematic and board files.

After an edit, check both from the repo root, with `kicad-cli` from KiCad 10:

```bash
kicad-cli sch erc --format json --severity-all -o erc.json SNAP_Power_Controller.kicad_sch
# Expect 0 violations, 0 unconnected, 0 parity issues
kicad-cli pcb drc --schematic-parity --severity-all --format json -o drc.json SNAP_Power_Controller.kicad_pcb
```

Refreshing the images in `docs/images/`:

```bash
kicad-cli sch export svg -o docs/images SNAP_Power_Controller.kicad_sch
```

(The schematic export is named `SNAP_Power_Controller.svg`; rename it to `schematic.svg`.)

The board renders, the pinout, the jumper image and the copper layout plots come from one script, run with KiCad's Python. It reads the board file and never saves it:

```bash
"C:/Program Files/KiCad/10.0/bin/python.exe" tools/make-board-images.py
```

The callouts in the pinout and jumper images are placed for the current layout; if parts move, check them and adjust their positions in the script.

KiCad 10 has no 3D model for the PicoBlade 53047 headers (J1–J6, J9), so the board takes them from `SolarNode.3dshapes/` through `${KIPRJMOD}`. They were built from the dimensions on Molex's drawings by `tools/make-picoblade-model.ts`, a SolidCraft script; its header says how to run it. U2 uses KiCad's generic 4 × 4mm QFN-16 model, which has the same pads as TI's RGV package. If a footprint is updated from KiCad's library, its model path goes back to the missing file.

If the outline or the holes change, redraw the dimension drawing:

```bash
"C:/Program Files/KiCad/10.0/bin/python.exe" tools/make-dimensions.py
```

## License

Copyright 2026 Jordan Marinov (JaisorGadgets).

The hardware design (schematic, board, symbol library) and its documentation, including the images in `docs/images/`, are licensed under the [CERN Open Hardware Licence Version 2 – Permissive](LICENSE) (CERN-OHL-P-2.0). You may redistribute and modify them, and make and sell products from them, under the terms of the licence. They are distributed WITHOUT ANY EXPRESS OR IMPLIED WARRANTY, INCLUDING OF MERCHANTABILITY, SATISFACTORY QUALITY AND FITNESS FOR A PARTICULAR PURPOSE. See section 5 of the licence for the disclaimer and limitation of liability.

The scripts in `tools/` are licensed under the [MIT License](tools/LICENSE).

Not covered: the Jaisor Gadgets name and logo, which are printed on the back of the board. If you sell your own version of the board, replace them with your own.

Source location: https://github.com/jaisor/SNAP_Power_Controller
