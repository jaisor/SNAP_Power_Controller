# BQ24650: concerns and considerations

This branch (`dev_2.0_BQ24650`) keeps the BQ24650 version of the v2.0 schematic, parked on 2026-12-25. The charger for v2.0 is being reconsidered on `dev_2.0`. Nothing here was built or tested. Figures are from the TI datasheet (SLUSA75) or calculated, unless marked as measured. The circuit and its numbers are in [v2.0-design.md](v2.0-design.md).

**Short version:** the BQ24650 handles all three cell types from one adjustable divider, but it is made for larger panels. Its own supply current and its 5 V minimum input don't suit a node with one or two 1 W panels.

## Main concerns

### 1. It uses too much of a small panel's power

- TI lists 25 mA typical into VCC while charging, with 10 nC of total gate charge. The CN3791 takes about 1 mA.
- The two IRLML0030 gates total about 5 nC. At 600 kHz that saves about 3 mA, so expect roughly 22 mA.
- The v1.1 board measured 130–190 mA from two 5 V, 200 mA panels in winter sun. 22–25 mA is 12–19 % of that.
- In weak light the share grows. A panel delivering less than about 25 mA charges nothing.
- Two panels in series don't help. The current is the same at twice the voltage, so the lost share stays about the same.
- The LDO that makes the gate supply wastes the difference between the panel voltage and 6 V, so a higher input is worse in watts.

### 2. A single 5 V panel is out of specification

- Specified input: 5–28 V. A 5 V panel needs a set point near 4.4–4.6 V, after the input diode.
- Charging stops at 4.1 V falling and restarts at 4.35 V rising.
- The bootstrap capacitor is refreshed near 4.2 V. With a 4.6 V input, the gate supply minus D1's drop is close to that.
- The user's SNAP panels are 5 V. They would have to be wired in series, so one shaded or failed panel stops the string.

### 3. The 0.4 A / 0.8 A switching is improvised

- DIP contacts are rated 25 mA, so they can't switch the shunt.
- R10 and R13 halve the sensed voltage instead. TI doesn't show this circuit. It also halves the signal for the undercurrent comparator (5 mV) and the overcurrent limit.
- At 0.4 A with 0.1 Ω the thresholds are already small. Termination is 4 mV, ±25 %.

## Secondary concerns

| Concern | Detail |
|---|---|
| Runs non-synchronously most of the time | Below about 50–100 mA the low-side MOSFET stays off. A small panel gets little from the synchronous stage, so D2 has to be a good Schottky |
| More parts than the CN3791 | Two MOSFETs, bootstrap, gate supply and reference capacitors, plus the 0.1 % divider |
| Night drain | About 80 µA estimated for the whole board, against about 33 µA for v1.2. The BQ24650 is up to 15 µA of it. The boost, the divider and the MPPT divider make up most of the rest |
| MPPSET leakage | Up to 1 µA, which with R3 = 200k can move the set point by 0.2 V. A lower R3 costs night drain |
| VFB leakage | Up to 100 nA, 20 mV at the cell with R14 = 200k. Included in the 4.25 V worst case |
| Load and termination | The node's current flows through the shunt. A node above 40 / 80 mA keeps the charge from finishing |
| No main charge timer | Only the 30-minute precharge timer |

## What it does well

- One divider covers LTO, LiFePO4 and Li-ion. The reference is 2.1 V, low enough for a 1S LTO cell.
- The TS pin gives a documented temperature cutoff.
- It works without firmware.
- With panels of 5 W or more, 25 mA stops mattering. This design is worth keeping for that case.

## Concerns that don't depend on the charger

These come with the three cell types, so any alternative has to answer them too.

- **1S LTO needs a boost** for the node (U3), plus its idle current and a limit of about 0.5 A at 3.6 V through the 1 A connectors.
- **USB on the node** can push 4.2 V into an LTO or LiFePO4 cell. U5 blocks that, and with it USB charging.
- **A wrong switch setting** overcharges an LTO or LiFePO4 cell. The board can't detect the cell type.
- **The load cutoff has to follow the cell type**, on the same switch poles.
- **The node's battery percentage** is wrong behind a boost. INA3221 channel 1 has the real voltage.

## If this branch is picked up again

1. Measure VCC current on a BQ24650 board at 5–10 V in and 50–200 mA out.
2. Test the sense divider at 0.4 A and 0.8 A: accuracy, stability, termination.
3. Drop the single 5 V panel setting, or prove it on the bench across temperature.
