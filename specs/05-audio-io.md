# 05 — Audio I/O

The audio path as hardware: who owns the converters and clocks, the physical inputs and outputs,
and how USB audio reaches the DSPs. The DSPs themselves are in `03-dsp-subsystem.md`; the USB
audio class interface is in `08-usb.md` §4. Nothing here has been measured on a unit: every fact
is **UNVERIFIED**.

---

## 1. Ownership of the audio hardware

| item | controlled by |
|---|---|
| ADCs, DACs, digital audio receivers/transmitters | the DSP side (DSP 1: inputs, DSP 2: outputs), or fixed by board strapping |
| sample clock and serial audio between converters and DSPs | DSP side (ADSP-21469 DAI / serial ports / precision clock generators) |
| DSP 1 → DSP 2 audio | DSP link port (spec 03 §5) |
| USB audio ↔ DSP | host controller, I2S0 (§3) |

The converters are not connected to the host controller: neither of its I2C ports is wired to
them, and none of its SPI ports or GPIOs addresses a converter (UNVERIFIED). Part identification,
control bus and register initialisation of the converters are **open**; if the converters need
register set-up, DSP code must do it. A host-only firmware needs none of them.

| property | value |
|---|---|
| Sample rate | 48 kHz, fixed (the USB audio clock has no rate control, spec 08 §4.1) |
| Master clock | an external audio master clock enters each DSP on DAI P07 (§1.1); the DSPs and the host's I2S are clock slaves. Frequency UNVERIFIED: 24.576 MHz (512 × 48 kHz) fits the clocks of §1.1 |
| Converter word length | 32-bit slots on the DSP serial ports (§1.1); sample width UNVERIFIED (24-bit samples on USB, spec 08) |

### 1.1 DSP serial-audio pins (DAI)

Everything here is **UNVERIFIED**; frequencies are inferred for a 24.576 MHz master clock.
Whether DSP 1 and DSP 2 are wired alike is open, and the converter-input (ADC) pins are not
known yet.

"Input" means the board drives the pin and the DSP only reads it. "Output" means the DSP drives
it.

| DAI pin | direction | role | format / frequency |
|---|---|---|---|
| P07 | input | audio master clock | 24.576 MHz (inferred) |
| P01 | input | frame clock (LRCLK) | 48 kHz (inferred) |
| P16 | input | frame sync of the TDM converter port | 48 kHz |
| P17 | input | bit clock of the TDM converter port | 256 × 48 kHz = 12.288 MHz (inferred: 8 × 32-bit slots) |
| P18 | output | TDM8 data: 8 slots of 32 bits per frame, frame sync on P16, bit clock on P17 (most likely the DAC data) | — |
| P10, P11 | input | frame sync and bit clock of I2S port 1 | I2S, 32-bit words (64 bits per frame) |
| P12 | output | I2S data on port 1 (P10/P11 clocks) | — |
| P04, P09 | input | frame sync and bit clock of I2S port 2 | I2S, 32-bit words |
| P15 | output | I2S data on port 2 (P04/P09 clocks) | — |
| P14 | output | a clock of master clock ÷ 16 | 1.536 MHz (inferred); the receiving part and its role are UNVERIFIED |
| P02, P06 | output | S/PDIF transmitter output, the same signal on both pins | biphase-mark, 48 kHz frames |
| P03, P05, P08, P13, P19, P20 | — | no known use | — |

Clock ownership: the board (converter, oscillator or a clock part) drives the master clock (P07),
the frame clock (P01) and the bit clocks and frame syncs of all three serial ports (P16/P17,
P10/P11, P04/P09). The DSP drives only data, the P14 clock and S/PDIF. Which part masters P01 and
P16/P17, and whether they are the same clock net, is UNVERIFIED. Whether an S/PDIF input pin is
connected is UNVERIFIED.

Requirement on DSP firmware: configure the serial ports as clock and frame-sync **slaves** on the
pins above, and never drive P01, P04, P07, P09–P11, P16 or P17 (pin buffers off): the board
drives them.

## 2. Physical ports

The audio ports and the DSP that owns each. Everything here is UNVERIFIED, including which
ports are fitted on the LT; converter channel numbers are open.

| port | direction | channels | owner DSP |
|---|---|---|---|
| Guitar input | in | 1 jack; very likely two converter channels with different analog gain | 1 |
| Aux input (UNVERIFIED whether fitted on the LT) | in | 1 | 1 |
| Effect returns 1–4 | in | 4 | 1 |
| S/PDIF input | in | 2 | 1 |
| Effect sends 1–4 | out | 4 | 2 |
| XLR main outputs L/R | out | 2 | 2 |
| 1/4" main outputs L/R | out | 2 | 2 |
| Headphone output | out | 2 | 2 |
| S/PDIF output | out | 2 | 2 |
| L6 LINK (AES/EBU) | out | 2 | 2 (spec 10 §5) |

Larger units of the same family have further ports (for example a microphone input); on the LT
the corresponding converter channels, if present on the board, are unpopulated or silent
(UNVERIFIED).

## 3. USB audio path (host I2S0)

USB audio is exchanged between the core that serves USB (spec 02 §5) and the DSPs over the
host's I2S0 interface.

### 3.1 Pins

| pin | SCU value | function selected |
|---|---|---|
| P3_1 | `0x51` | function 1 (I2S0_RX_WS; shared with the transmitter in 4-pin mode) |
| P3_2 | `0x10` | function 0 (I2S0 transmit data) |
| P6_0 | `0x54` | function 4 (I2S0 receive bit clock) |
| P6_2 | `0x53` | function 3 (I2S0 receive data) |

The function names are from the LPC4350 data sheet pin table. The I2S0 branch clock in the CCU must be enabled.

### 3.2 Register set-up

| register | value | meaning |
|---|---|---|
| I2S0 DAO (`0x400A2000`) | `0x000087FB` while configuring | 32-bit words, stereo, stop + reset + mute, word-select **slave**, half period 31 (64 bit clocks per word-select period); clear stop, reset and mute to run |
| I2S0 DAI (`0x400A2004`) | `0x000007FB` while configuring | 32-bit words, stereo, stop + reset, word-select slave, half period 31; clear stop and reset to run |
| I2S0 TXMODE (`0x400A2030`) | `0x6` | transmit clock source per field value 2; transmitter uses the receiver's bit clock and word select (4-pin mode) |
| I2S0 RXMODE (`0x400A2034`) | `0x0` | receiver clocked from its own pins |
| I2S0 TXRATE, RXRATE, TXBITRATE, RXBITRATE | `0` | unused: the clocks come from the pins (slave) |
| I2S0 IRQ, DMA1, DMA2 | as the firmware chooses | FIFO service by interrupt or GPDMA |

The bit clock and word select therefore come from the DSP side; the host neither generates nor
divides them.

### 3.3 Frame format

The bit clock and word select come from the DSP side, so the DSP code sets the frame. What the
hardware allows and these specs assume:

| property | value |
|---|---|
| word | 32 bits, MSB first, I2S timing |
| frame | 8 words = 8 channels per 48 kHz sample period, i.e. 4 word-select periods (192 kHz word select, 12.288 MHz bit clock, UNVERIFIED) |
| sample | 24-bit audio in bits 31..8 of each word |
| channels | 8 each way, matching the USB audio interfaces (spec 08 §4.2) |

The frame carries no hardware marker for slot 0. A firmware must give the receiver a way to find
slot 0 (for example a marker bit in the low byte of a word, which 24-bit audio leaves free) and
must re-synchronise when it is lost. Which DSP the I2S0 lines connect to is UNVERIFIED.

## 4. Levels and trims

No host-side analog gain, pad or impedance control is known. Level controls are part of the DSP
code; any analog switching (input impedance, pad, output level ranges) is done by host GPIOs
listed in spec 02 or by the DSP side (UNVERIFIED).
