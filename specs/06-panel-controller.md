# 06 — Panel controller

The panel controller is a small MCU that reads the capacitive touch sensors of the footswitches,
twenty further switches (buttons, joystick) and eight rotary encoders, and drives the twelve RGB
footswitch LED rings. It talks to the host controller (spec 02) over one UART with a two-wire
handshake, and the host reprograms it through the MCU's ROM bootloader. The mechanical
footswitch contacts, the expression pedal, its toe switch and the volume knob are read by the host,
not by the panel controller (§7). The LCD is driven by the host (spec 07).

Nothing here has been measured on a unit: every hardware fact is **UNVERIFIED** unless noted.

---

## 1. Part

| property | value |
|---|---|
| Family | NXP LPC177x/8x or LPC407x/8x (Cortex-M3/M4, same memory map). 32 KiB local SRAM and ≥ 128 KiB flash. The board uses pins that exist only in the 144-pin and larger packages (P4.24, P4.25, P4.31, P5.2), and a panel firmware needs no FPU. The smallest fit is the **LPC1774FBD144**, which is favoured; the pin- and code-compatible LPC4074FBD144 is not excluded. Exact part UNVERIFIED (ISP command `J` returns the part ID: LPC1774 0x27011132, LPC4074 0x47011132) |
| Flash | at 0x0000_0000, 4 KiB sectors 0–15 then 32 KiB sectors; 128 KiB (sectors 0–17) are erased for an update (§2.4) |
| Local SRAM | 0x1000_0000, 32 KiB. The ROM bootloader and its flash-programming calls use the top 32 bytes, so the initial SP is 0x1000_7FE0 |
| Peripheral SRAM | 0x2000_0000 |
| GPIO | 0x2009_8000, 0x20 bytes per port (DIR +0x00, PIN +0x14, SET +0x18, CLR +0x1C) |
| Peripherals on the board's functions | SYSCON 0x400F_C000, IOCON 0x4002_C000, UART0 0x4000_C000 (IRQ 5), PWM1 0x4001_8000, I2C0 0x4001_C000 |

### 1.1 Clocks

No main oscillator is needed (whether a crystal is fitted is UNVERIFIED). A working set-up from
the 12 MHz internal RC oscillator through PLL0:

1. SCS (0x1A0) = 0x05; CLKSRCSEL (0x10C) = 0 (IRC).
2. PLL0CFG (0x84) = 0x07 (M = 8, P = 1); PLL0CON (0x80) = 1; PLL0FEED (0x8C) = 0xAA, 0x55.
3. CCLKSEL (0x104) = 1; PCLKSEL (0x1A8) = 1; EMCCLKSEL (0x100) = 0.
4. Wait for PLL0STAT (0x88) bit 10 (lock); CCLKSEL |= 0x100; USBCLKSEL (0x108) |= 0x100.

CCLK = PCLK = 96 MHz. PCONP (0xC4) bits to set: 15 (GPIO), 3 (UART0), 7 (I2C0), 6 (PWM1). The
flash accelerator keeps its reset timing (FLASHCFG 0x303A: FLASHTIM 3, 4 CPU clocks per access)
and PBOOST keeps its reset value 0x3 (power boost on). With boost on, 4 clocks are specified up to
120 MHz; with boost off they are valid only to 80 MHz, so a firmware that turns boost off must also
set FLASHTIM 4 (UM10562 Tables 18 and 49).

### 1.2 Pin use

`Pp.n` is port p pin n. IOCON values are the full register value.

| pin(s) | dir | IOCON | function |
|---|---|---|---|
| P0.2, P0.3 | – | 0x31 | UART0 TXD, RXD (host link, §3; also the ROM bootloader port) |
| P3.0 | out | reset | panel-ready line to host (§3.2). Driven 1 at start |
| P2.10 | in | reset | host-ready line from host (§3.2). Also the bootloader-entry pin, sampled at reset (§2) |
| RESET | in | – | driven by the host (§2) |
| P0.27, P0.28 | – | 0x01 | I2C0 SDA, SCL to the touch controller (§5.2) |
| P3.23 | out | 0x30 | touch controller reset (active low) |
| P0.29 | in | 0x00 (type U pin: FUNC only) | touch controller change line (not needed; touch is polled) |
| 20 pins, §5.1 | in | 0x30 (pull-up, hysteresis). This is the reset value on LPC177x/8x, so leaving the pins at reset suffices there; writing it explicitly is recommended. On LPC407x/8x P1.16 and P1.17 are type W: 0xB0 (pull-up, hysteresis, bit 7 ADMODE = digital) | switches 0–19, active low |
| 16 pins, §5.3 | in | 0x28 (pull-down, hysteresis); P1.14 on LPC407x/8x (type W): 0xA8; P5.2 (type I, no pull resistors): 0x00, pull provided on the board | encoder A/B inputs |
| P3.24, P3.25, P3.26 | out | 0x32 | PWM1[1], PWM1[2], PWM1[3]: LED colour channels, group 0 (§6) |
| P1.23, P1.24, P1.26 | out | 0x32 | PWM1[4], PWM1[5], PWM1[6]: LED colour channels, group 1 |
| P3.5, P0.23, P3.6 | out | 0x30, 0x90, 0x30 | LED row select bits 0, 1, 2 (§6) |
| P0.12 | out | reset (type A, digital) | LED driver enable: drive 0, wait ≥ 10 µs, drive 1 at start-up |

P0.12 and P0.23 are type A pins (UM10562 Table 84): bit 7 (ADMODE) must stay 1 (digital), which
is its reset value, and bit 5 is reserved (write 0). For P0.23 that gives 0x90 (pull-up, digital).
0xB0 also sets the reserved bit; whether that matters is UNVERIFIED.

P0.1 (encoder 5 input A) is a type D pin: 0x28 like the other encoder pins is the consistent
choice. Whether the board needs a pull-up there instead (0x30) is UNVERIFIED. Bit 7 is reserved on
type D pins, so never write 0xB0 to it.

On LPC407x/8x, P1.14 (encoder 7 input B) is a type W pin and must be written 0xA8. With 0x28 its
bit 7 (ADMODE) would be 0, the pin would be in analog mode, and encoder 7 would lose its
direction. This is one more reason the LPC177x/8x reading is favoured (§1).

---

## 2. Firmware image and update

The panel firmware is record 3 of the update package (spec 01), stored in its partition (spec
09 §2.1). The panel MCU is reprogrammed through its ROM serial bootloader (§2.4). A unit with the
stock host firmware does this at start whenever the panel's reported version differs from the
version in the image header, or the panel does not answer (the version-equality rule below).

### 2.1 Image header

All fields u32 little-endian.

| offset | field |
|---|---|
| 0x00 | magic 0x31323334 (bytes `34 33 32 31`) |
| 0x04 | firmware version, compared for equality only |
| 0x08 | N = image length in 32-bit words |
| 0x0C | checksum: sum of the N image words, modulo 2^32 |
| 0x10 | image: 4·N bytes, programmed at flash address 0 |

The image is a flash image starting with the Cortex-M vector table. Word 7 must make words 0–7 sum
to zero (the bootloader's valid-image signature); a programmer should recompute it before writing.

The panel firmware must report the same version word in its ready message (§4.1); a host
implementation should store the version it programmed. A new panel firmware should define its own
version numbering.

Version-equality rule: with the stock host firmware, a unit whose panel reports a version other
than the record 3 header word reprograms the panel before it can reach normal operation or update
mode (spec 08 §7.8). An image whose firmware reports a version other than its header word is
therefore reprogrammed on every start, and the unit never finishes starting. A tool that builds a panel image
must check that the version the image reports equals header word 0x04. A host implementation
should bound its reprogramming attempts (UNVERIFIED limit; three is a reasonable choice) and then
continue without the panel.

Code-protection rule: the LPC177x/8x and LPC407x/8x read a code-read-protection word at flash
address 0x2FC (image offset 0x2FC, file offset 0x30C). A host or tool must refuse any panel image
whose word there is 0x12345678 (CRP1), 0x87654321 (CRP2), 0x43218765 (CRP3) or 0x4E697370 (NO_ISP).
Each of them breaks §2.4 for good once it is in flash and the panel has been power-cycled:

- CRP1 forbids writing sector 0.
- CRP2 forbids Write to RAM and Copy.
- CRP3 also stops P2.10 from entering the bootloader.
- NO_ISP (the LPC17xx pattern; not listed in UM10562) disables the P2.10 entry.

CRP1–3 also disable SWD/JTAG (UM10562 §38.6, Tables 735–736). Any other value, for example 0,
leaves the bootloader usable.

### 2.2 Host lines

| host pin | panel pin | use |
|---|---|---|
| GPIO7[16] (PF_1, output) | RESET | panel reset, active low |
| GPIO7[15] (PE_15, output) | P2.10 | host-ready line; held low through reset to enter the bootloader |
| GPIO6[24] (PD_10, input) | P3.0 | panel-ready line |
| USART0 TXD (PF_10) | P0.3 RXD | data host → panel |
| USART0 RXD (PF_11) | P0.2 TXD | data panel → host |

### 2.3 Normal start

1. Drive RESET low; wait 70 ms.
2. Configure the UART for 250 000 baud 8N1 (§3.1). Drive the host-ready line high.
3. Release RESET; wait 70 ms.
4. Receive the ready message (§4.1), toggling the host-ready line as in §3.2. Allow 50 ms per read.
   A missing or malformed message counts as "version unknown".
5. Wait at least 0.5 s after the ready message before sending the first message to the panel
   (UNVERIFIED). The stock panel firmware is ready for host messages only up to about 0.45 s
   after RESET is released; a message sent earlier can make the panel stop responding until it
   is reset, and no input events are reported before that point. A new panel firmware should
   read its UART throughout start-up, so that a host needs no such wait.

### 2.4 Programming through the ROM bootloader

The bootloader protocol is NXP's public UART ISP protocol (UM10470). End every command and data
line with CR LF; replies end in CR LF. Until echo is switched off, the bootloader echoes each
command line (including its CR LF) before its reply.

1. Drive the host-ready line (P2.10) low and RESET low; wait 700 ms. Configure the UART for
   57 600 baud 8N1. Release RESET; wait 700 ms (the bootloader starts because P2.10 is low).
2. Synchronise: send `?` (no line end); expect `Synchronized`. Send `Synchronized`; expect its
   echo, then `OK`. Send the clock in kHz, `12000`; expect its echo, then `OK`. Send `A 0` (echo
   off); expect its echo `A 0`, then `0`. From here on no command is echoed.
3. Send `U 23130` (unlock), `P 0 17` (prepare sectors 0–17), `E 0 17` (erase); each must return `0`.
4. For each 1024-byte block k of the image (pad the last block with zeros):
   1. `W 268435968 1024` (write to RAM 0x1000_0200); expect `0`.
   2. Send the block as UU-encoded lines of up to 45 data bytes (length character, then 4
      characters per 3 bytes, value 0 encoded as `` ` ``), each line ended by CR LF. After every
      20 lines, and after the last line of the block, send the decimal sum of the raw data bytes of
      those lines, CR LF. Expect `OK` to continue or `RESEND` to resend those lines.
   3. `P 0 17`; expect `0`. `C <1024·k> 268435968 1024` (copy RAM to flash at 1024·k); expect `0`.
5. Do the normal start (§2.3) and check the reported version.

Programming a 12-block (12 KiB) image takes about 3.3 s of bootloader traffic at 57 600 baud,
plus the two 700 ms waits (UNVERIFIED).

Before programming, the host must check the header magic and checksum (§2.1).

---

## 3. Host link

### 3.1 UART

UART0 of the panel MCU, 250 000 baud, 8 data bits, no parity, 1 stop bit, no hardware flow
control (the handshake lines of §3.2 take its place). At PCLK 96 MHz: DLL = 24, DLM = 0,
FDR = 0x10. FIFOs enabled, receive trigger 1 byte.

### 3.2 Handshake

Each side has one output "ready" line watched by the other: panel-ready (P3.0 → host) and
host-ready (host → P2.10). Both are high after reset.

- **Receiver:** immediately before it starts to read a message, it inverts its ready line.
- **Sender:** keeps an expected level, initially 0. Before sending a message it waits until the
  peer's ready line equals the expected level (polling every 100 µs is enough), sends the whole
  message, then inverts the expected level.

So every edge, rising or falling, of a ready line allows exactly one message to the side that
drives it. The line is level-sensitive: a sender that missed an edge still sees the level.

A receiver inverts its line only once per message: if a read times out, it discards any partial
frame and keeps waiting without inverting again. There is no checksum or start marker; a receiver
that loses bytes resynchronises by discarding the partial frame at the next timeout.

### 3.3 Message

| offset | size | field |
|---|---|---|
| 0 | 4 | length L of the payload, u32 LE |
| 4 | 4 | type, u32 LE (receivers look at the low byte only) |
| 8 | L | payload |

L ≤ 127. A receiver must read and discard payload bytes beyond its buffer and ignore types it does
not know.

---

## 4. Messages

| type | direction | L | content |
|---|---|---|---|
| 0 | panel → host | 9 | ready (§4.1) |
| 1 | panel → host | 8 | input event (§4.2) |
| 2 | host → panel | 12 | LED command (§4.3) |

A message of a known type whose L differs from this table, or an LED command with index > 11, is
ignored.

### 4.1 Ready

Sent once after reset, as the panel's first message: bytes `52 45 41 44 59` (ASCII `READY`), then
the firmware version (u32 LE, the header word of §2.1). A host should reject any other length or text. A ready message after start-up means the panel
has restarted: the host should re-send the LED state.

### 4.2 Input event

| offset | size | field |
|---|---|---|
| 0 | 1 | class: 1 = switch, 2 = encoder |
| 1 | 1 | index (§5) |
| 2 | 2 | unused (any value) |
| 4 | 4 | value, u32 LE |

Switch values:

| value | meaning |
|---|---|
| 1 | pressed |
| 2 | released |
| 3 | released without a hold: sent right after 2 when 5 was not sent for this press |
| 5 | held: still pressed after the hold time (1.0 s) |

A short press gives 1, 2, 3; a long press gives 1, 5, 2.

Encoder value: signed 32-bit count of steps since the previous event for that encoder, never 0.

What the host may rely on (a panel firmware must keep it):

- Each switch change is one event, at a resolution of 10 ms; the hold time is 1.0 s. Touch
  sensors give the same events with the same hold time.
- A touch is reported only once the touch controller reports it (UNVERIFIED: with its default
  detection integrator, four consecutive detections at its 16 ms acquisition interval, a touch
  must last about 70 ms). Reading the controller at least every 40 ms keeps up with it.
- Each encoder is reported at most once per 10 ms, with the steps counted since its previous
  event. The encoders must be sampled often enough to see every state change (§5.3; every
  250 µs is known to work). Consecutive events of encoder 7 still waiting to be sent may be
  merged by adding their values.
- Events arrive in the order they happened, one message per event, between about 1 ms and 30 ms
  after the change.
- Encoder 7 is not reported while any of switches 8–11 is pressed; the counts accumulated
  meanwhile are discarded.

### 4.3 LED command

| offset | size | field |
|---|---|---|
| 0 | 1 | LED index 0–11 (§6) |
| 1 | 1 | mode |
| 2 | 2 | unused |
| 4 | 4 | blink period P, u32 LE (modes 6 and 10) |
| 8 | 3 | colour c0, c1, c2 (§6) |
| 11 | 1 | unused |

| mode | effect |
|---|---|
| 1 | off. Colour bytes are ignored and the stored colour is kept |
| 2 | on, steady, with the given colour |
| 6 | blink with the given colour and period; restart the blink phase of every LED in mode 6, so all mode-6 LEDs blink together |
| 10 | blink with the given colour and period, free running |
| other | ignored |

Blink: the LED alternates between its colour and dark, each phase lasting max(⌊P/2⌋, 1) + 1 steps
of 0.9–1.0 ms (P = 100 gives about 50 ms per phase, P = 40 about 21 ms). The unit of P is
therefore roughly 1 ms per full period (UNVERIFIED).

---

## 5. Inputs

### 5.1 Switches

Index 0–19 are GPIO inputs, active low, internal pull-ups. Index 20–31 are the touch sensors of
the footswitches (§5.2); the footswitch contacts themselves are host inputs (§7). Which physical
control each index is, is UNVERIFIED (buttons under the display, knob pushes, joystick push and
directions). Switches 8–11 inhibit encoder 7 (likely the joystick directions inhibiting joystick
rotation, UNVERIFIED).

| index | pin | | index | pin |
|---|---|---|---|---|
| 0 | P2.7 | | 10 | P1.16 |
| 1 | P4.10 | | 11 | P4.25 |
| 2 | P2.9 | | 12 | P0.18 |
| 3 | P2.8 | | 13 | P0.20 |
| 4 | P1.8 | | 14 | P2.11 |
| 5 | P1.9 | | 15 | P4.4 |
| 6 | P1.4 | | 16 | P0.10 |
| 7 | P4.31 | | 17 | P0.0 |
| 8 | P1.15 | | 18 | P0.15 |
| 9 | P1.17 | | 19 | P1.10 |

### 5.2 Touch sensors

A 12-channel capacitive touch controller on I2C0, 7-bit address 0x1C, 400 kHz (I2C0 SCLH = SCLL =
120). Its register map matches the Microchip AT42QT2120 (part UNVERIFIED).

Start-up: drive P3.23 high, low, high (≥ 10 µs each); read registers 0–4; write 0x14 to each of
registers 0x10–0x1B (detect threshold of keys 0–11). After its reset the controller does not
acknowledge its address for up to about 85 ms (AT42QT2120 data sheet). Retry the first read
(address NACK → STOP) every few milliseconds (≈ 5 ms) until it answers. The whole start-up then
ends roughly 0.4–0.45 s after the panel's own reset (UNVERIFIED). Register write: START, address+W, register,
value, STOP. Register read: START, address+W, register, STOP; START, address+R, one byte with NACK,
STOP. Allow 500 µs between bus operations.

At least every 40 ms read register 3 (keys 0–7) and register 4 (keys 8–11) and form
K = reg4·256 + reg3. With the 500 µs spacing between bus operations one read takes a large part of
that interval.
Touch sensor t (switch index 20 + t) is active when bit B[t] of K is set:

| t | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B[t] | 5 | 4 | 3 | 2 | 1 | 0 | 6 | 7 | 8 | 9 | 10 | 11 |

Touch sensors give the same events as switches, including hold.

### 5.3 Encoders

Eight quadrature encoders, each with two GPIO inputs A and B. State s = 2·A + B (pin level 1 = high).
On every 250 µs sample add d[s_old, s_new] to the encoder's count.

| encoder | A | B | steps |
|---|---|---|---|
| 0 | P0.17 | P4.8 | full |
| 1 | P4.7 | P0.19 | full |
| 2 | P5.2 | P0.21 | full |
| 3 | P2.12 | P4.5 | full |
| 4 | P0.11 | P2.13 | full |
| 5 | P0.1 | P4.3 | full |
| 6 | P0.16 | P4.9 | single |
| 7 | P4.24 | P1.14 | single |

*full* (4 counts per cycle): d = +1 for 00→10, 10→11, 11→01, 01→00; d = −1 for 00→01, 01→11,
11→10, 10→00; 0 otherwise. *single* (1 count per cycle): d = +1 for 00→10, −1 for 10→00, 0
otherwise. Which encoder is which knob, and the direction sign, are UNVERIFIED (likely 0–5 the six
knobs under the display and 7 the joystick rotation).

---

## 6. LEDs

Twelve RGB LEDs (the footswitch rings), multiplexed in six time slots. In slot s (0–5) the row
select lines carry s (P3.5 = bit 0, P0.23 = bit 1, P3.6 = bit 2); LED s is lit through PWM1[1–3]
and LED s + 6 through PWM1[4–6]:

| PWM output | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| drives | LED s, c2 | LED s, c1 | LED s, c0 | LED s+6, c2 | LED s+6, c1 | LED s+6, c0 |

c0, c1, c2 are the colour bytes of §4.3. If the host builds them from a 0x00RRGGBB value (c0 = B,
c1 = G, c2 = R), PWM outputs 1 and 4 are red, 2 and 5 green, 3 and 6 blue (UNVERIFIED). Which LED
index is which footswitch is UNVERIFIED.

PWM1 setup: PR = 2, MCR = 0, MR0 = 0xFF, PCR = 0x7E00 (outputs 1–6 enabled), LER = 0x7F, TCR = 0x09
(counter and PWM enabled): 125 kHz at PCLK 96 MHz. Duty of output n: MRn = colour byte / 2, then set
LER bit n. Full colour value 255 is therefore about 50 % duty.

Open question (UNVERIFIED): UM10562 resets the PWM counter on match 0 only when MCR bit 1 is set.
With MCR = 0 the counter does not restart at MR0. Each output with 0 < MRn < MR0 would then be
set at the first match 0 (about 8 µs into the slot) and stay high to the end of the slot. The
colour bytes would switch channels on and off but would not dim them. The PWM pin in one slot
(e.g. P3.24) settles it on a scope. A new firmware that wants dimming should set MCR = 0x02
(reset on MR0), which gives the 125 kHz PWM described above.

Slot sequence (2.16 ms per slot, 13 ms per frame, is flicker-free; UNVERIFIED limits):

1. Set MR1–MR6 to 0, latch, stop and reset the counter (TCR = 0, TC = 0).
2. Set the row select lines to s.
3. Load MR1–MR6 for LEDs s and s + 6, latch (LER), start (TCR = 0x09).

A dark LED (mode 1, or the dark phase of a blink) has all its channels at 0.

---

## 7. Inputs not on the panel controller

The host reads these itself (spec 10 for their electrical details):

- the expression pedal and the other analog controls (host ADCs);
- thirteen switches: the twelve mechanical footswitch contacts and the pedal toe switch, through
  a 6-way multiplexer read on two lines and one direct line (spec 10 §3.4). A host firmware can
  give them the same event semantics as panel switches (§4.2, same hold time).
