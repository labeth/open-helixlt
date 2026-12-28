# 07 — Display and asset records

The colour LCD, and the update-package records that hold the manufacturer's display assets and
model descriptions (records 4, 6, 8 and 9), as far as a package tool or a firmware needs them.
Record 12 is the preset-name directory (spec 09). Record numbers are those of spec 01. Every
hardware fact is **UNVERIFIED** until measured on a unit.

---

## 1. LCD

6.2" TFT, 800 × 480, 16 bits per pixel, driven by the host controller's LCD controller
(LPC43xx, PL111-compatible, base 0x4000_8000). Pin multiplexing: spec 02.

### 1.1 Clock

CGU BASE_LCD_CLK (0x4005_0088) = 0x0900_0000 (source PLL1, no auto-block). Pixel clock =
PLL1 / 7. With PLL1 at 204 MHz this is 29.14 MHz; a frame is 976 × 483 clocks, 61.8 Hz (PLL1 = 204 MHz,
spec 02 §3). Keep BASE_M4_CLK and BASE_LCD_CLK both at 204 MHz: UM10503 does not say which of
the two feeds the pixel-clock divider when POL.CLKSEL = 0.

### 1.2 Controller registers

| register | offset | value | fields |
|---|---|---|---|
| TIMH | 0x000 | 0x5727_2FC4 | PPL = 800, HSW = 48, HFP = 40, HBP = 88 pixel clocks |
| TIMV | 0x004 | 0x0000_09DF | LPP = 480, VSW = 3 lines; VFP and VBP fields 0. In this controller the VFP/VBP fields are the line count itself (no minus one), so the porches are 0 lines; whether the panel wants more is UNVERIFIED |
| POL | 0x008 | 0x031F_1805 | PCD = 5 (divide by 7), CLKSEL = 0, IVS = 1, IHS = 1, IPC = 0, IOE = 0, CPL = 799, BCD = 0 |
| LE | 0x00C | 0 | line end signal off |
| UPBASE | 0x010 | frame buffer address | §1.3 |
| CTRL | 0x018 | 0x0001_0929 | LcdEn, BPP = 4 (16 bpp 1:5:5:5), TFT, BGR, LcdPwr, WATERMARK |
| INTMSK | 0x01C | 0x04 | LNBU: next-base-update interrupt (NVIC IRQ 7) |
| CRSR_CFG | 0xC04 | 0 | hardware cursor off |

VSYNC and HSYNC are active low; data changes on the rising pixel-clock edge.

Start-up: write TIMH, TIMV, POL, LE, UPBASE; clear the palette (0x200–0x3FC) and the cursor
palettes (0xC08, 0xC0C). Write CTRL with the format bits (0x0001_0128), then set LcdEn, wait 100 ms,
then set LcdPwr. The power-up order the panel needs is UNVERIFIED.

### 1.3 Frame buffer

- 800 × 480 pixels, 2 bytes each, rows top to bottom, 1600 bytes per row, 768 000 (0xBB800) bytes
  per frame, in SDRAM.
- Pixel: bit 15 unused (write 0), bits 14–10 red, 9–5 green, 4–0 blue. With CTRL.BGR = 1 this is
  how the controller sends it to the panel (UNVERIFIED on a unit).
- Two frames, used alternately: draw into the hidden one, write its address to UPBASE, and treat
  the LNBU interrupt as the moment the swap took effect. Any 8-byte-aligned SDRAM area works.

### 1.4 Display power and backlight

GPIO5[15] (pin P6_7, function 4, output) switches display/backlight power: high = off, low = on
(polarity UNVERIFIED). How the backlight brightness is controlled is UNVERIFIED.

---

## 2. Asset records (4, 6, 8, 9)

| record | content | partition (spec 09 §2.1) |
|---|---|---|
| 4 | descriptions of the processing blocks (parameters, ranges, display attributes) | data at `0x00890D`, capacity `0x0800` sectors |
| 6 | description of the audio I/O blocks | data at `0x01CFBD`, capacity `0x0020` sectors |
| 8 | index of the graphics and fonts | data at `0x0130E9`, capacity `0x0080` sectors |
| 9 | bitmaps and font glyphs | data at `0x01327C`, capacity `0x6000` sectors (see spec 09 §2.1 for the sectors after it) |

These records are the manufacturer's content: artwork, fonts and the descriptions of its sound
models. Their internal formats are not specified here. Requirements:

1. A package tool treats them as opaque images, verified by the record CRC and Fletcher pair
   (spec 01 §6).
2. An open firmware brings its own graphics, fonts and block descriptions. It must not read,
   display or redistribute these records.
3. Bitmaps of an open firmware use the frame-buffer pixel format of §1.3, so they can be copied to
   the frame buffer row by row.

## 3. Record 12

Record 12 is not a display asset: it is the preset-name directory of the factory setlists, a
MessagePack document. Its format is in spec 09.
