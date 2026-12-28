# 00 — Overview

The device, its major blocks, the scope of these specs and the glossary. Read
`01-update-package.md` next. Nothing in these specs has been checked on a unit yet: every hardware
fact is **UNVERIFIED** until it is.

---

## 1. Device

| property | value |
|---|---|
| Product | Line 6 Helix LT guitar processor; the formats are checked against update package 3.80.0 |
| DSP | 2 × Analog Devices SHARC ADSP-21469, 450 MHz, each booted from the host over SPI (spec 03). DSP 1 takes all inputs, DSP 2 drives all outputs; DSP 1 → DSP 2 over a link port (spec 05) |
| Host controller | NXP LPC43xx (most likely LPC4350): Cortex-M4F at 204 MHz + Cortex-M0, external SDRAM, no internal flash (spec 02) |
| Image loader | Resident on the unit, not in the update package (spec 02 §4.2, UNVERIFIED) |
| Storage | eMMC on the host's SD/MMC controller, fixed sector map: 16 firmware partitions and user volumes (spec 09) |
| Panel controller | NXP LPC177x/407x-class Cortex-M, on the host's USART0 at 250 000 baud; drives LED rings, reads touch, knobs and joystick; reprogrammed through its ROM loader (spec 06) |
| Display | 800 × 480 colour LCD on the host's LCD controller, 16 bpp (spec 07) |
| USB | High-speed composite device: vendor-class message pipe, UAC2 8 × 8 at 48 kHz, USB-MIDI, HID keyboard (spec 08) |
| Control I/O | MIDI DIN on UART1, expression pedals on ADC0, EXT AMP outputs, L6 LINK on USART3 (spec 10) |
| Update | One package file over USB; MD5 + per-record CRC-32, no signature (spec 01) |

## 2. Block diagram

```text
                       ┌──────────── host LPC43xx ─────────────┐
 USB-B (HS) ◀────────▶ │ M0: USB device, USB audio, USB-MIDI   │
 MIDI DIN  ◀── UART1 ─▶│ M4: presets, UI, controllers, DSP ctl │
 pedals ────── ADC0 ──▶│      eMMC ◀── SD/MMC                  │
 FS1–12, toe ── mux ──▶│      SDRAM ◀─ EMC     LCD ──▶ display │
 EXT AMP ◀──── GPIO ───│ USART0 ──▶ panel MCU ─▶ LEDs, touch,  │
 L6 LINK ◀── USART3 ──▶│                         knobs, joystick│
                       │ SSP0 ──▶ DSP 1     SSP1 ──▶ DSP 2     │
                       │ I2S0 ◀─▶ DSPs (USB audio, 8 ch each way)
                       └───────────────────────────────────────┘
 analog/digital inputs ─▶ converters ═▶ DSP 1 ══ link port ══▶ DSP 2 ═▶ converters ─▶ outputs
```

The converter parts and their control path are not identified yet; they sit on the DSP side (spec 05).

## 3. Scope of these specs

See `README.md` for the index. The specs describe what new firmware needs: the hardware, the
boot and update scheme, the DSP boot, the interfaces a computer and the panel controller use, and
the formats of the update package and of the user data stored on the unit. Records that hold the
manufacturer's own DSP code, graphics and model data are described only as far as a package tool
needs to carry them (specs 01, 04, 07); an open firmware brings its own.

## 4. Glossary

| term | meaning |
|---|---|
| package | The update file a user downloads (spec 01) |
| archive | The inflated payload of a package: a header and a list of records |
| record | One image in the archive: host firmware, panel firmware, DSP code, assets, presets |
| path | One of four signal chains (1A, 1B, 2A, 2B); each DSP runs two |
| block | One processing unit placed on a path (amp, cab, effect, I/O) |
| message pipe | The vendor-class USB bulk channel used by editor and updater (spec 08 §6) |
