# 11 — Calibration and identity

Per-unit data, how the unit identifies itself, and what must be saved before any experiment on a
unit. Every fact is **UNVERIFIED** until checked on a unit.

---

## 1. Model identity

| question | answer |
|---|---|
| How is the LT told apart from Floor / Rack / others? | By the firmware build: the update package is product-specific (package file name, spec 01). No model strap, GPIO or stored model field is known (UNVERIFIED). |
| USB product ID | fixed `0x424A` in the device descriptor (VID `0x0E41`) (spec 08) |
| USB product string | fixed (spec 08) |
| Package acceptance | the host does not check a product code in the package; the 16-byte partition headers carry only magic, version, CRC and size (spec 09 §2.1). Installing another model's package is therefore not prevented by the unit (UNVERIFIED whether the update application on the computer prevents it); a host tool must check the package's product itself. |

An independent firmware for the LT must present PID `0x424A` so that host software treats the unit
as an LT.

## 2. Serial number

- The unit has a 32-bit serial number. The USB serial-number string (spec 08) is that number in
  decimal, right-aligned in 10 characters, left-padded with spaces; USB enumeration waits until
  the number is available.
- Where it is stored is UNVERIFIED. It is not in the update package, not in the user-data volumes
  of spec 09, and there is no indication that it is the MCU's OTP or the eMMC CID (UNVERIFIED). The host MCU has
  no internal flash (spec 02 §4.2). Candidates: the resident loader's flash (spec 02 §4.2), or
  eMMC sectors outside the map of spec 09. These are the gaps between mapped areas (the largest
  `0x2217EA–0x2A367B`; also `0x01927C–0x01CFBB`, `0x010D08–0x0130E7`, `0x1D03E–0x1DA7F`,
  `0x1A0D0D–0x1A134C` and smaller ones) and everything from `0x3B7607` on.
- Until located, read it from the unit over USB (the serial-number string descriptor) and record
  it before any change.

## 3. Calibration data

| data | where | format | default |
|---|---|---|---|
| expression pedal 1 min / max | global settings, ids 57 / 58 (spec 09 §6) | raw 10-bit ADC counts (int) | 0 / 1023 |
| expression pedal 2 min / max | ids 59 / 60 | same | 0 / 1023 |
| expression pedal 3 min / max | ids 61 / 62 | same | 0 / 1023 |

How pedals 1–3 map to ADC channels: spec 10 §3 (UNVERIFIED). Pedal calibration is user-runnable
(spec 10 §3.2) and is lost by a factory reset of the global settings (defaults restored); a
replacement firmware must preserve ids 57–62 when it rewrites the global-settings file.

No per-unit calibration of the audio converters (input gain, output level, offset) is known; if
the converters are trimmed per unit, the trim lives on the DSP side or in hardware (spec 05,
UNVERIFIED).

## 4. What to back up before any experiment

In order of importance:

1. The serial number (USB string descriptor 3) and the label on the unit.
2. The whole eMMC, sector by sector, if any means of reading it exists (spec 09 §1). At minimum:
   - user-data volumes: sectors `0x01DA80–0x11F5C7` (IRs, global settings with the pedal
     calibration, setlists, both preset volumes);
   - auxiliary volumes: `0x22174A–0x2217E9` and `0x2A367C–0x2A377B`;
   - every unmapped sector: the gaps listed in §2 and everything from `0x3B7607` to the end
     (possible per-unit data).
3. Through the manufacturer's editor software, before opening the unit: a backup of all setlists, presets, IRs and
   global settings (restorable without low-level access).
4. The resident loader's flash, if it can be read (spec 02 §4.2: most likely a serial NOR on the
   SPIFI pins; the MCU itself has no internal flash). It holds the boot code and possibly the
   serial number, is not part of the update package, and cannot be restored from it.

The firmware partitions (spec 09 §2.1) can be restored from the update package if update mode can be reached; back them up as well if
possible.
An update writes only those partitions (spec 08 §7.8).
