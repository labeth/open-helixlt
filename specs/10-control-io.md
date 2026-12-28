# 10 — Control I/O

MIDI DIN, expression pedals, EXT AMP switching, L6 LINK and the related outputs, as the host MCU
sees them. Pin and peripheral names are NXP LPC43xx (spec 02). Every hardware fact is
**UNVERIFIED** until measured on a unit. The MIDI implementation (§2.2) is the one published in
the Helix owner's manual.

---

## 1. Peripheral allocation

| function | peripheral | settings |
|---|---|---|
| panel controller link | USART0 | spec 06 |
| MIDI DIN in / out-thru | UART1 | 31 250 baud, 8 data bits, no parity, 1 stop |
| debug console | USART2 | 115 200 baud, 8N1 |
| L6 LINK control data | USART3 | 230 400 baud, 8N1 (§5) |
| expression inputs | ADC0 channels 2, 5, 7 | §3. CR: SEL = channel bit, CLKDIV = 46 (204 MHz / 47 = 4.34 MHz, within 400 kS/s at 11 clocks), PDN = 1, START = 1 per conversion |
| EXT AMP and other switched outputs | GPIO | §4 |

UART line format: 8N1 at the given baud from the UART's fractional divider (spec 02).

## 2. MIDI DIN

### 2.1 Hardware

| signal | pin | SCU function | SCU value |
|---|---|---|---|
| MIDI out (to OUT/THRU jack) | P3_4 | U1_TXD (function 4) | `0x04` |
| MIDI in | P3_5 | U1_RXD (function 4) | `0xC4` (input buffer on, glitch filter off) |

GPIO7[14] is associated with the MIDI port; its role, e.g. a thru switch or line driver enable, is
UNVERIFIED, so it stays an input (§4). If MIDI does not work on a unit, look here first. The OUT/THRU jack is driven by UART1 TXD;
no hardware thru path is known (UNVERIFIED), so MIDI thru is done in software: every byte received
on DIN in is re-sent on DIN out when thru is on.

A firmware should parse DIN input with running status and treat DIN and USB MIDI (spec 08 §4.3)
alike.

### 2.2 MIDI implementation (receive)

Channel: the global "MIDI base channel" setting (spec 09 §6); omni handling UNVERIFIED.

| message | function |
|---|---|
| Program change 0–127 | recall preset 0–127 of the current setlist (when "PC receive" is on) |
| CC 32 | setlist select (value = setlist 0–7) (UNVERIFIED) |
| CC 1, 2, 3 | EXP 1, EXP 2, EXP 3 pedal position (0–127) |
| CC 49–53 | footswitch FS1–FS5 (any value presses) |
| CC 54–58 | footswitch FS7–FS11 |
| CC 59 | EXP toe switch |
| CC 60 | looper record / overdub (value 0–63 overdub, 64–127 record) |
| CC 61 | looper play / stop (0–63 stop, 64–127 play) |
| CC 62 | looper play once |
| CC 63 | looper undo |
| CC 64 | tap tempo (value ≥ 64) |
| CC 65 | looper forward / reverse (0–63 / 64–127) |
| CC 66 | looper full / half speed (0–63 / 64–127) |
| CC 67 | looper block on / off (0–63 / 64–127) |
| CC 68 | tuner screen on / off |
| CC 69 | snapshot select: 0–7 = snapshot 1–8, 8 = next, 9 = previous |
| CC 71 | footswitch mode: values 0–3 select one of four modes (stomp, scroll, preset, snapshot; order UNVERIFIED) |
| MIDI clock (`F8`) | tempo follow when "receive MIDI clock" is on |

A firmware compatible with existing MIDI set-ups keeps these CC numbers for these functions and
does not offer them for user assignment. Transmit: MIDI clock out (`F8` at 24 per quarter note of the current tempo,
when enabled), per-preset and per-footswitch command messages (PC, CC, note, sysex) as assigned in
the preset's command assignments (spec 09 §4.2 key 2).

## 3. Expression pedals

### 3.1 Inputs

| input | ADC0 channel |
|---|---|
| expression input "pot" | 7 |
| expression input 0 | 2 |
| expression input 1 | 5 |

Which channel is the built-in treadle and which are the EXP 2 / EXP 3 jacks is UNVERIFIED (most
likely channel 7 = built-in treadle). Conversion: start, poll the DONE bit (bit 31) of the
channel's data register (`0x400E3010 + 4 × channel`), result = bits 15–6 (10-bit, 0–1023); clamp to
1023. The toe switch of the built-in pedal is not an ADC input: it is one of the host-read switches
(§3.4).

### 3.2 Scaling and calibration

Per pedal, the unit's calibration is a raw minimum `lo` and maximum `hi` (spec 11 §3; defaults 0
and 1023 when uncalibrated). A firmware maps a raw value `r` to a position
`p = clamp((r − lo) / (hi − lo), 0, 1)`, with a small dead band at each end so that the end
positions are reached reliably, and applies the user's polarity setting. Expression input 0 is
wired the other way round (UNVERIFIED): invert it once more.

To calibrate, sample every pedal while the user sweeps it heel to toe, smooth the samples (a
running average of a few samples), and keep the smallest and largest values as `lo` and `hi`.
Store them in the global settings (spec 11 §3).

### 3.4 Host-read switches

Thirteen contacts are read by the host itself, not by the panel controller (spec 06), through a
multiplexer (pins: spec 02 §8.6):

| contact (UNVERIFIED) | how it is read |
|---|---|
| footswitches 1–12 | select value *i* = 0–5 reads footswitch *i* + 1 on the first sense line and footswitch *i* + 7 on the second |
| toe switch of the built-in pedal | its own sense line |

Scan: set the 3 select lines, wait at least 1 µs, read both sense lines (active low). Debounce
and hold timing like the panel switches (spec 06 §4.2) suit them. Further host inputs, most likely
jack-insertion detection, may exist (UNVERIFIED which pins).

## 4. EXT AMP and switched outputs

The LT has one jack (EXP 2, UNVERIFIED) that is either an EXP 2 input or an EXT AMP (footswitch-emulation) output,
chosen by global setting 75 (spec 09 §6: 0 = EXP 2 input, non-zero = EXT AMP). In EXT AMP mode the
jack's tip and ring are two contacts to ground (open / closed), driven by:

| contact | GPIO | active level |
|---|---|---|
| tip | GPIO4[10] | high = closed (UNVERIFIED) |
| ring | GPIO4[1] | high = closed (UNVERIFIED) |

An EXT AMP assignment selects tip, ring or both; switching it on closes the selected contact(s),
off opens them. When setting 75 is 0 both outputs must stay off.

Other switched outputs (roles UNVERIFIED; some may serve functions of larger units of the
family):

| GPIO | note |
|---|---|
| GPIO6[15], GPIO6[7], GPIO4[15], GPIO5[17], GPIO0[3], GPIO6[25], GPIO7[3] | single outputs |
| GPIO0[11] | driven high in normal operation (spec 02 §8.7) |
| GPIO4[2], GPIO0[5], GPIO4[11] | most likely one 3-bit field |
| GPIO5[15] (P6_7) | display/backlight power, 0 = on (spec 07 §1.4); not a general output |

Leave a pin whose role is unknown as an input (its reset state) until it is measured on a unit;
GPIO0[11] is named above as driven high in normal operation, but where that came from is not
recorded. If it is driven at all, then high, never low.

Write a 1 with the port SET register (`0x400F6200 + 4 × port`) and a 0 with the CLR register
(`0x400F6280 + 4 × port`), mask `1 << pin`.

## 5. L6 LINK

L6 LINK is an AES/EBU connection on an XLR jack to Line 6 powered speakers and amplifiers. The
audio stream is AES/EBU (48 kHz assumed; the audio path is spec 05). Control data for the linked
devices (remote parameters such as speaker channel and mode) is exchanged over USART3 at 230 400
baud, 8N1; how it is combined with the AES/EBU stream (separate pair or embedded user data, via an
external transceiver) is UNVERIFIED, as is the message format.

## 6. Not present on the LT

The LT has no VDI (modelling-guitar) jack and no CV output, and a single EXP/EXT AMP jack (§4)
where larger units of the family have separate jacks. Settings for those features exist in the
global settings file (spec 09 §6) and must be kept as they are.
