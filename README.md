# SNAP Power Controller 2.0

A solar charger and power controller for a single cell, built for solar-powered LoRa mesh nodes such as [SNAP v1.2](https://makerworld.com/en/models/3360988-snap-v1-2-solar-node-adaptable-platform-2x200ma).

What's new? One DIP switch sets the cell type (Li-ion, LiFePO4 or LTO), the maximum charge voltage, and the charge current (0.4A or 0.8A). The BQ24650 does the charging, and a boost converter keeps the output at 3.6V or more, even from an LTO cell.

Designed in KiCad 10.

> **Status: the charger is being reconsidered.** The schematic on this branch (`dev_2.0`) still uses the BQ24650, which draws too much of a small panel's power. The alternatives are in [docs/v2.0-charger-options.md](docs/v2.0-charger-options.md), and nothing is decided. The rest of this README describes the BQ24650 version, which is kept on [`dev_2.0_BQ24650`](https://github.com/jaisor/SNAP_Power_Controller/tree/dev_2.0_BQ24650). **There is no board layout, and nothing has been built or tested.** The built and tested board is the [v1.1 release](https://github.com/jaisor/SNAP_Power_Controller/releases/tag/v1.1) on `main`. v1.2, with the CN3791, is on [`dev_1.2`](https://github.com/jaisor/SNAP_Power_Controller/tree/dev_1.2).

## Features

- **Three cell types:** Li-ion, LiFePO4 and LTO, one cell in series. SW1 selects the type and changes the charge voltage and the load cutoff together.
- **MPPT charging:** [BQ24650](https://www.ti.com/lit/ds/symlink/bq24650.pdf) synchronous buck charger with a constant-voltage MPPT input. JP2 matches it to the panels.
- **Charge current:** 0.4A, or 0.8A with SW1-4 on.
- **Load output:** 3.6V minimum from a TPS61023 boost converter. Solder JP3 closed for 5V. A Li-ion cell above 3.6V passes straight through.
- **Load cutoff:** a TPS3895 turns the output off before the cell runs flat, and back on once it has recovered. The thresholds follow the cell type.
- **Charge temperature window:** charging stops below about +2°C and above 45°C, through the BQ24650's own temperature input. It reads the on-board sensor, or a 10k NTC at the cell plugged into J10.
- **Solar inputs:** up to four, each isolated by its own 1N5819W Schottky, 0.5A per input, 20V open-circuit maximum. Connectors, plus wire pads on the back.
- **Protection:** a reversed cell is blocked (Q2). An ideal diode (U5) stops a node on USB from pushing current back into the cell.
- **Power monitoring:** INA3221 at I2C address 0x42, for the battery and the total solar input. Meshtastic and MeshCore support it.
- **Switch headers:** SW_BATT disconnects the cell. SW_LOAD cuts only the output.

## Battery settings (SW1)

**Set SW1 before connecting the cell. The board can't tell cell types apart, and a setting that is too high overcharges an LTO or LiFePO4 cell.**

| Cell | SW1-1 | SW1-2 | Charge voltage, SW1-3 off | Charge voltage, SW1-3 on | Load off / back on |
|---|---|---|---|---|---|
| LTO, as supplied | off | off | 2.60V | 2.79V | 2.12V / 2.38V |
| LiFePO4 | **on** | off | 3.40V | 3.59V | 2.86V / 3.21V |
| Li-ion | **on** | **on** | 4.00V | 4.19V | 3.30V / 3.70V |

| SW1-4 | Charge current |
|---|---|
| off, as supplied | 0.4A |
| on | 0.8A |

- **A bad contact is safe.** An open contact always lowers the voltage or the current. No combination of switches charges above 4.19V nominal.
- **SW1-2 on alone** isn't a setting. It gives 3.20V, or 3.39V with SW1-3 on.
- **SW1-3 off** charges lower for longer cell life, at some cost in capacity.

## Panel settings (JP2)

| Panels | JP2 | Set point at VIN |
|---|---|---|
| 6V (12 cells), as supplied | Open | 5.08V |
| Two 5V panels in series | All three pads joined | 9.03V |
| Two 6V panels in series, or one 24-cell panel | Middle pad joined to the 12V side | 10.13V |
| One 5V panel (10 cells) | Middle pad joined to the 5V side | 4.60V, **below the BQ24650's 5V minimum: not recommended** |

- **5V panels:** wire two in series. The BQ24650 is specified from 5V up.
- **36-cell "12V" panels** reach about 22V open-circuit. That is over the 20V limit.

## Schematic

[![Schematic](docs/images/schematic.svg)](docs/images/schematic.svg)

The reasons and calculations are in [docs/v2.0-design.md](docs/v2.0-design.md).

## Connectors

| Ref | Connector | Pins | Use |
|---|---|---|---|
| J1–J4 | Micro JST 1.25, 2-pin, plus back wire pads | 1 +, 2 GND | Solar panels |
| J5 | Micro JST 1.25, 2-pin | 1 +, 2 GND | The cell |
| J6 | Micro JST 1.25, 2-pin | 1 VOUT, 2 GND | The node |
| J7, J8 | 2.54mm header, 2-pin | | SW_BATT, SW_LOAD: a panel switch rated 1A or more, or a jumper cap |
| J9 | Micro JST 1.25, 4-pin | 1 VCC, 2 GND, 3 SCL, 4 SDA | I2C to the node |
| J10 | 2.54mm header, 3-pin | 1 TS, 2 GND, 3 on-board sensor | Jumper cap on 2–3: on-board sensor. 10k NTC on 1–2: sensor at the cell. Nothing fitted: no charging |

- **1A limit:** the Micro JST contacts are rated 1.0A. That allows about 0.5A at 3.6V from an LTO cell, or 0.6A at 5V from a Li-ion cell.
- **JP3 closed (5V):** connect VOUT only to a 5V input, never to a node's battery pads.

## Before a layout

- [ ] Measure the BQ24650's own supply current. TI gives 25mA typical while charging, against about 1mA for the CN3791. That is a large share of a small panel's 130–190mA.
- [ ] Test the 0.4A / 0.8A sense divider (R10, R13, SW1-4) for accuracy and stability. It isn't a TI reference circuit.
- [ ] Test a single 5V panel at 4.60V, if that setting is to stay.
- [ ] Check the boost's pass-through and the ideal diode with a Li-ion cell above 3.6V.
- [ ] Measure the night drain. The estimate is about 80µA with a Li-ion cell.
- [ ] Pick part numbers for the passives. R14–R17 are 0.1%.

## Editing the design

The schematic is generated by `tools/gen-schematic.js`, which also writes the project's symbol library:

```bash
node tools/gen-schematic.js
kicad-cli sch erc --format json --severity-all -o erc.json SNAP_Power_Controller.kicad_sch   # expect 0 items
kicad-cli sch export svg --no-background-color -o docs/images SNAP_Power_Controller.kicad_sch   # then rename to schematic.svg
```

Set `KICAD_SYMBOL_DIR` if KiCad isn't in its default folder. Once the schematic has been edited in KiCad, stop running the generator: it overwrites the file.

The board file is empty apart from the layer setup and design rules. The v1.x layouts, their scripts and the v1.2 documents are on `main` and `dev_1.2`.

## Safety

This is an experimental design for charging a lithium cell. It's provided as is, with no warranty, and hasn't been certified to any safety standard. If you build it, you're responsible for:

- Setting SW1 for the cell before connecting it. A wrong setting can overcharge an LTO or LiFePO4 cell.
- Assembling it correctly and checking connector polarity. J1–J6 share one connector type, so a lead plugs into the wrong socket easily. Q2 blocks a reversed cell on J5, but not every fault.
- Using a protected cell or a separate protection circuit. The load cutoff protects against a discharging node, not against a fault.
- Placing the temperature sensor. The on-board sensor reads the board, not the cell. Use J10 with an NTC on the cell where the two can differ. Check the cell's own temperature limits.
- Fusing, wiring and an enclosure suited to where the node is installed.
- Not using it where a failure could hurt someone or damage property.

| | Limit | Set by |
|---|---|---|
| Panel voltage | 20V open-circuit, in any JP2 setting | Margin to the BQ24650's 28V and the 30V MOSFETs |
| Panel current | 0.5A per input | Heat in each input's 1N5819W diode |
| Cell current | 1A, charge or discharge | The connector contacts at J5 |

**No warranty:** the board is provided as is, and you use it at your own risk. Where the law allows a limit, liability for a board you bought is limited to the price you paid for it. The design itself is covered by the disclaimer in the [licence](#license).

## License

Copyright 2026 Jordan Marinov (JaisorGadgets).

The hardware design (schematic, board, symbol library) and its documentation, including the images in `docs/images/`, are licensed under the [CERN Open Hardware Licence Version 2 – Permissive](LICENSE) (CERN-OHL-P-2.0). You may redistribute and modify them, and make and sell products from them, under the terms of the licence. They are distributed WITHOUT ANY EXPRESS OR IMPLIED WARRANTY, INCLUDING OF MERCHANTABILITY, SATISFACTORY QUALITY AND FITNESS FOR A PARTICULAR PURPOSE. See section 5 of the licence for the disclaimer and limitation of liability.

The scripts in `tools/` are licensed under the [MIT License](tools/LICENSE).

Source location: https://github.com/jaisor/SNAP_Power_Controller
