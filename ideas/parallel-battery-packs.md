# Idea: parallel battery packs

**Status:** idea, not decided. No schematic or PCB changes. Proposed 2026-11-30.
**Full write-up:** [Parallel battery packs for v1.2](https://claude.ai/artifact/FjX5Ymiuf9KxijybZvPJsA)

## Why isolation, not balancing

Cells in parallel share one voltage, so they balance themselves. Cell balancing only matters in series strings. The real risk in parallel is joining packs at different voltages: 4.2 V against 3.0 V across about 0.1 Ω of internal resistance pushes roughly 12 A into the empty pack. The fix is to limit or block current between packs.

Today (v1.1): CN3791 1S charger (fixed 4.2 V, 0.8 A), one Micro JST 1.25 battery connector (1 A), reverse-polarity FET Q2, no on-board cell protection. The CN3791 has no NTC input and no enable pin. INA3221 channel 3 is unused.

## Parts per pack slot

Picked from memory. Check each datasheet and stock before layout.

| Job | Part | Notes |
| --- | --- | --- |
| Over-charge, over-discharge, short, over-current | TI BQ29700 + FS8205A dual N-FET | 4.275 V OV, 2.8 V UV. DW01A + FS8205A is cheaper but cuts off near 2.4 V. Could live in the pack instead (protected 18650s). |
| Block pack-to-pack current on discharge | TI LM66100 ideal diode (1.5 A) | For 2 A boost bursts: LTC4412 controller + P-FET, 20 mΩ or less. |
| Limit pack-to-pack current on charge | Bourns MF-MSMF050-2 PTC (0.5 A hold, 1.0 A trip) | Charge leg in parallel with the diode. |
| Hard fault | 5 A fast-acting 1206 fuse (Littelfuse 0466 series) | Next to the cell. |
| Reverse plug | P-FET per slot, as Q2 today | |
| Temperature | 100 k NTC per pack + TLV3691 comparator | Stops charging above 45 °C or below 0 °C. 100 k keeps the divider near 20 µA. |
| Connector | JST XH 3-pin, B3B-XH-A (3 A) | BATT+, NTC, GND. |
| Telemetry | INA3221 ch1 = pack A, ch3 = pack B, ch2 = solar | Firmware can flag a difference above 100 mV. |

## Schematic outline

```
Solar -> CN3791 -> R5 -> VSYS (4.2 V CV) ----+------> SW_LOAD -> VOUT / boost
                                             |
   per slot:  VSYS <- PTC (charge leg)  -+- NODE_x
              VSYS <- ideal diode       -+   (discharge leg)
              NODE_x -> rev-pol P-FET -> INA shunt -> 5 A fuse -> JST XH (BATT+, NTC, GND)
              BQ29700 + FS8205A in the GND leg (on board or in the pack)

NTC_A, NTC_B -> 100 k dividers -> TLV3691 (wired-OR) -> N-FET pulls CN3791 MPPT pin low -> charging stops
```

The MPPT pull-down is not a documented CN3791 feature; bench-test it. TI BQ24650 (MPPT + TS pin) removes the workaround if the charger changes.

## Behaviour

| Case | Result |
| --- | --- |
| Matched packs, sun | Both charge through their PTCs to 4.2 V. |
| Matched packs, dark | Both diodes conduct; packs share the load. |
| 4.2 V and 3.0 V packs | Higher pack feeds VSYS. Current into the lower pack is capped by its PTC near 1 A, then trickles until they match. No protector trips. |
| Shorted pack | Its PTC trips; its fuse and protector open it. |
| Pack too hot or cold | Charging stops; discharge continues. |
| Pack below 2.8 V | Its protector disconnects it; the other pack runs the node. |

## Trade-offs

- **Burst current:** the diode-OR draws from the higher pack first, so one leg can carry the whole burst. 5 V × 2 A from a 3.0 V cell is about 3.7 A, above JST XH (3 A) and the LM66100 (1.5 A).
- **Board size:** about 12 extra parts per slot. Two slots won't fit 36.4 × 23.6 mm.
- **Night drain:** roughly 25 µA per slot (estimate).
- **Meshtastic:** reads INA3221 ch1 as the battery, so it would report pack A only.

**Simpler option:** identical protected cells in true parallel, a PTC per slot, a 3-pin XH with NTC, and a rule to plug packs in within 0.1 V. Suits packs installed once and never swapped.

## When 2S with a balancing BMS makes sense

Only for loads of 5 V at 1.5 A or more sustained, or 12 V. It needs 6 V panels wired in series pairs (or 12 V panels), an adjustable charger (BQ24650 or CN3722), and 2S protection with balancing (TI BQ29209 plus a 2S protector such as ABLIC S-8252, or an off-the-shelf 2S BMS). For a LoRa node, 1S parallel fits better.

## Open questions (unanswered, Jordan to answer later)

- [ ] Will packs be swapped or mixed in the field, or installed once as a matched set? (Swapped: isolated design. Matched: simpler option.)
- [ ] Should protection live on the board or in the pack (protected cells)?
- [ ] Must one pack alone deliver the 2 A boost bursts?
- [ ] Two slots, or more?
