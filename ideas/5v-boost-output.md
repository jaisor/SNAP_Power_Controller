# Idea: 5 V boost output

**Status:** idea, not decided. No schematic or PCB changes.

## The idea

Add a 5 V output from the 1S battery using a TI TPS61022 boost converter: 1 A continuous, 2 A bursts. The battery connector would move from Micro JST 1.25 (1 A) to something larger, such as JST XH.

## Evaluation

The boost itself is a good fit. The TPS61022 runs from a single Li-ion cell and its switch current limit covers 2 A out at 5 V. The problems are everywhere else on the battery path, because the battery current is much higher than the output current.

Battery current = 5 V × I_out / (V_cell × ~90 % efficiency):

| Output | Cell at 4.2 V | Cell at 3.6 V | Cell at 3.0 V |
| --- | --- | --- | --- |
| 1 A continuous | 1.3 A | 1.5 A | 1.9 A |
| 2 A burst | 2.6 A | 3.1 A | 3.7 A |

What that breaks on the current board:

| Part | Rating | Problem |
| --- | --- | --- |
| J5 battery connector, Micro JST 1.25 | 1 A | Over its rating even at 1 A out. Needs replacing, as planned. |
| JST XH (B2B-XH-A) | 3 A | Fine for 1 A continuous. 2 A bursts from a low cell (3.7 A) exceed it. Short bursts are probably tolerable; sustained 2 A is not. JST VH (10 A) or XT30 have real margin. |
| J6 VOUT connector, Micro JST 1.25 | 1 A | The 5 V output also needs a bigger connector: 2 A bursts exceed it. |
| R6 battery shunt, 0.1 Ω | INA3221 full scale ±1.64 A | Saturates above 1.64 A, so 1 A continuous from a 3.0 V cell (1.9 A) already reads wrong. At 3.7 A it drops 0.37 V and burns 1.4 W. A 0.02 Ω shunt fixes range and loss, but firmwares assume 0.1 Ω, so Meshtastic would need its shunt value set. |
| Q2 reverse-polarity P-FET | AO3401-class | About 60 mV at 0.8 A today; check RDS(on) and heating at 3.7 A, or use a lower-RDS(on) part. |
| SW_BATT switch, J7 header | Must carry the full battery current | The panel switch needs a rating of 4 A or more. |
| Cell protection | Typical protected-18650 trip 2–5 A | A low-trip protected cell will cut out on bursts. |
| Cell voltage under burst | | 3.7 A through cell resistance and the path above sags a low cell toward the boost's input limit; plan the low-battery cutoff around it. |

## Verdict

Worth doing for 1 A continuous with JST XH, a lower-value battery shunt, and a bigger VOUT connector. For 2 A bursts, either cap them near 1.5 A out, use a higher-current connector (JST VH or XT30), or pair the boost with two parallel packs so each carries about half (see [parallel-battery-packs.md](parallel-battery-packs.md)).

## Open questions

- [ ] What does the 5 V rail power, and how long do the 2 A bursts last?
- [ ] Is a firmware shunt-value change acceptable, or must the 0.1 Ω shunt stay?
