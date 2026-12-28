# 02 — Host controller

The main microcontroller: part, memory map, clocks, image format, how it starts, the second core,
and the pin map. Other specs refer here for pins and clocks. Everything is **UNVERIFIED** until
checked on a unit.

---

## 1. Part

NXP LPC43xx, Cortex-M4F at 204 MHz with a Cortex-M0 coprocessor ("M0APP"). The part is most
likely the **LPC4350FET256** (UNVERIFIED):

- the host image format (§4.1) loads more than 64 KiB at 0x10000000, which needs the 128 KiB
  local SRAM bank of the flashless LPC43x0 parts (the flash parts have 32 KiB there);
- the board uses the LCD controller (the LPC4330 has none), USB0 at high speed, SD/MMC, SPIFI,
  EMC, SSP0/1, USART0, UART1, USART2/3, I2S0, ADC0, SCT and GPDMA, all present on the LPC4350;
- the pins of §8 exist only in the LBGA256 package.

## 2. Memory regions

| range | memory | notes |
|---|---|---|
| 0x10000000–0x1001FFFF | local SRAM bank 1, 128 KiB | M4 vector table goes here (VTOR = 0x10000000) |
| 0x10080000–0x10091FFF | local SRAM bank 2, 72 KiB | treat the first 0x280 bytes as reserved at image entry (UNVERIFIED whether an image may reuse them) |
| 0x20000000–0x2000FFFF | AHB SRAM | the M0 executes from 0x20000000 (§5); the top of this range is free for an M4↔M0 mailbox |
| 0x28000000– | EMC SDRAM, CS0 | main code, data and the two LCD frame buffers (spec 07); size UNVERIFIED, at least 8 MiB. The EMC supports x16 devices up to 512 Mbit (64 MiB); EMC_A15/A16/A18/A19 being GPIOs does not reduce this, as rows use A0–A12 and the bank bits A13/A14 (UM10503 Table 430) |
| 0x40004000 | SD/MMC | eMMC, all firmware and user storage (spec 09) |

If the resident loader runs from SPIFI flash, an image must not use SPIFI in quad mode after
setting up MIDI: P3_4/P3_5 (SPIFI_SIO3/SIO2) become U1_TXD/U1_RXD (§8.4).

The image loader (§4.2) leaves the EMC configured: an image must not reprogram the SDRAM
controller while running from SDRAM.

## 3. Clocks

At image entry the clocks are already set (§4.2):

| clock | source | frequency |
|---|---|---|
| crystal | | 12 MHz (UNVERIFIED) |
| PLL1 | crystal | 204 MHz |
| BASE_M4_CLK (CPU, AHB) | PLL1 | 204 MHz |
| BASE_SPIFI_CLK | divider from PLL1 | 102 MHz |
| BASE_APB1_CLK, BASE_APB3_CLK | PLL1 | 204 MHz |
| BASE_LCD_CLK | PLL1 (CGU 0x40050088 = 0x09000000) | 204 MHz; the LCD controller divides it (spec 07) |
| BASE_SDIO_CLK | PLL1 | 204 MHz |
| BASE_SSP0_CLK, BASE_SSP1_CLK | PLL1 | 204 MHz (spec 03 derives the SPI bit rates from this) |
| BASE_UART0..3_CLK | PLL1 | 204 MHz |
| BASE_PHY_RX/TX_CLK | — | off (no Ethernet) |
| PLL0USB, BASE_USB0_CLK | crystal | 480 MHz USB PLL, configured by the M0 (spec 08) |

A replacement loader that must bring PLL1 up itself: PLL1_CTRL = 0x061008C0 (source crystal, M = 17,
N = 1, DIRECT, FBSEL, AUTOBLOCK) gives 204 MHz with FCCO = 204 MHz (legal range 156–320 MHz).
UM10503 §12.2.1 requires an intermediate step for BASE_M4_CLK above 110 MHz. Enable the crystal
and wait 250 µs; set PLL1_CTRL = 0x06100800 (M = 17, ÷2: 102 MHz), wait for lock, switch
BASE_M4_CLK to PLL1, wait ≥ 50 µs, then set DIRECT (0x061008C0). (0x06070840, 96 MHz, is an equally
legal intermediate step.) BASE_SPIFI_CLK at 102 MHz is an IDIVx divider of PLL1 set
to divide by 2.

DIRECT is the only legal 204 MHz setting from a 12 MHz crystal: 204 MHz through the ÷2
post-divider needs FCCO = 408 MHz, outside the legal 156–320 MHz range (UM10503 §12.7.6.8). An
image must not derive its clock from PLL1_CTRL assuming the post-divider; all divisors in these
specs assume a fixed 204 MHz.

## 4. Firmware image and start

### 4.1 Image format (records 0 and 1 of the package, spec 01)

Record 0 (kind 2, main code) and record 1 (kind 3, recovery code) hold the same image.

Little-endian words, after the swap of spec 01 §4.

| offset | field |
|---|---|
| 0x00 | `0x230B0C5E` (image magic) |
| 0x04 | image length in bytes, including this header |
| 0x08 | CRC-32 (zlib, as spec 01 §6) of bytes 0x34 to the end of the image, i.e. all section headers and data; the header 0x00–0x33 is not covered |
| 0x0C | 2 (header format) |
| 0x10 | number of sections |
| 0x14 | M4 entry address, Thumb bit set, in local SRAM bank 1 |
| 0x18 | an address in local SRAM bank 2 (meaning UNVERIFIED; a writer of a new image should copy the value of a known-good image until it is settled) |
| 0x1C | 0x20 |
| 0x20–0x33 | zero |
| 0x34 | first section header |

A section header is three words: `size`, `load address`, `file offset of the next section
header`; the section's `size` bytes follow the header. The chain ends at the section whose
next-offset equals the image length.

Sections may load into local SRAM bank 1 and 2, AHB SRAM (the M0 image at 0x20000000, §5) and
SDRAM (from 0x28000000). The resident loader enters the image at the header entry address (0x14),
not through a vector table: an image must not rely on its vector table for the reset entry or the
initial stack pointer (§4.3).

### 4.2 What must happen before the image runs

Nothing in the package sets up the clocks, the SDRAM controller or the eMMC boot; the image needs
all three done. A loader that is resident on the unit and is not part of the update package must
do them.

Where the loader can live follows from the part:

- The LPC4350 has no internal flash.
- The boot ROM can start code from USART0, USART3, SPIFI quad flash (P3_3–P3_8), parallel NOR on
  EMC CS0, USB0, USB1 or SPI flash on SSP0. The source is set by OTP or by the levels of P2_9,
  P2_8, P1_2 and P1_1 at reset (UM10503 Tables 14, 20, 21). **eMMC/SD is not a boot source**, so
  the first code to run cannot be on the eMMC.
- The EMC CS0 control pins are used as GPIOs on this board: P1_4 (BLS0) as GPIO0[11] output
  (§8.7), P1_3 (OE) and P1_5 (CS0) as inputs (SCU 0x40, GPIO0[10] and GPIO1[8]). So CS0 NOR is
  excluded as the boot source.
- Of the SPIFI pins the board reuses only P3_4 and P3_5 (MIDI, §2); the SPIFI clock, data 0/1 and
  chip-select pins are free for a serial flash.

The loader is therefore most likely on a serial NOR flash on the SPIFI pins, booted through the
ROM's SPIFI mode and clocked at 102 MHz (UNVERIFIED: location, strap levels and part). The loader
must:

1. Set PLL1 to 204 MHz and the base clocks of §3.
2. Configure the EMC for the SDRAM on CS0 at 0x28000000 (timings UNVERIFIED).
3. Initialise the eMMC (spec 09 §1), read the host-firmware partition (record 0; record 1 is a
   second copy, spec 09 §2), check it, copy each section to its load address, including the M0
   image to 0x20000000.
4. Jump to the entry address with the M0 held in reset.

The update package never contains this loader, and the update service (spec 08 §7) writes only
the 16 eMMC partitions of spec 09 §2.1. An update therefore never rewrites the loader
(UNVERIFIED). If so, recovery after a failed or interrupted update is possible. A
replacement firmware must never issue program or erase commands on the SPIFI flash.

How the loader chooses between record 0 and record 1, and whether it checks the image CRC
(§4.1), is UNVERIFIED. This is the main open safety question (spec 08 §7.8).

### 4.3 Requirements on an image

1. The entry address is Thumb code in local SRAM; it must set VTOR to its vector table, enable the
   FPU (CPACR bits 20–23) if it uses it, and set its own stack pointer.
2. It must clear its own zero-initialised data: the loader copies sections only.
3. It must not assume the M0 is running: the M0 is held in reset until the M4 releases it (§5).
4. To stay compatible with the update scheme, at start it must check the headers of all 16
   firmware partitions (spec 09 §2) and offer update over USB (spec 08 §7) when any header is
   invalid or the versions differ.

## 5. Second core (M0APP)

- The M0 image is at 0x20000000 (CREG M0APPMEMMAP at its reset value 0x20000000; leave it there).
- Start: hold M0APP in reset (RGU RESET_CTRL1 bit 24 = 1), initialise the mailbox (§6), release
  the reset (bit 24 = 0).
- Either core can serve USB0 and I2S0. These specs assume the M0 runs the USB device (spec 08),
  USB audio over I2S0 (spec 05 §3) and USB MIDI, and the M4 everything else.

## 6. M4↔M0 signalling

- Either core signals the other with `DMB; SEV`; the receiver gets the inter-core event interrupt
  and clears its CREG event flag (M4TXEVENT at 0x40043130 on the M0 side, M0TXEVENT at 0x40043400
  on the M4 side) by writing 0 to bit 0 (TXEVCLR); writing 1 has no effect (UM10503 Tables 102,
  106).
- Shared data goes in AHB SRAM above the M0 image. The layout is the firmware's choice.
- The USB serial string needs the unit serial number (spec 11): the core that serves USB must
  have it before it enumerates (spec 08 §2).

## 7. Peripherals

| peripheral | base | use | spec |
|---|---|---|---|
| SSP0 | 0x40083000 | DSP 1 link | 03 |
| SSP1 | 0x400C5000 | DSP 2 link | 03 |
| GPDMA | 0x40002000 | SSP0/SSP1 transfers on any free channels. Peripheral request numbers (channel CONFIG SrcPeripheral/DestPeripheral, CREG DMAMUX left at 0): SSP0 RX 9, SSP0 TX 10, SSP1 RX 11, SSP1 TX 12 (UM10503 Table 97) | 03 |
| USART0 | 0x40081000 | panel controller, 250 000 baud 8N1 (57 600 for its ROM loader) | 06 |
| UART1 | 0x40082000 | MIDI DIN, 31 250 baud 8N1 | 10 |
| USART2 | 0x400C1000 | debug console, 115 200 baud | — |
| USART3 | 0x400C2000 | L6 LINK control, 230 400 baud | 10 |
| I2S0 | 0x400A2000 | USB audio to the DSPs, clock slave (M0) | 05 |
| SD/MMC | 0x40004000 | eMMC, 8-bit, high speed | 09 |
| LCD | 0x40008000 | 800×480 display | 07 |
| USB0 | 0x40006000 | USB device, high speed (M0) | 08 |
| ADC0 | 0x400E3000 | expression pedals, channels 2, 5, 7 | 10 |
| SCT | 0x40000000 | timer outputs, possibly wired (use UNVERIFIED) | — |
| I2C0/I2C1 | — | not used | — |

### 7.1 UART divisors

All UARTs run from a 204 MHz base clock. LCR = 0x03 (8N1); set DLAB (LCR bit 7) while writing
DLL/DLM. Values satisfy the UM10503 fractional-divider rules (1 ≤ MULVAL ≤ 15, DIVADDVAL < MULVAL,
DLL ≥ 3 when DIVADDVAL > 0). Each row is one valid choice. A port's peer sees only the baud rate,
so any setting within tolerance works.

| port | baud | DLM | DLL | FDR (MULVAL << 4 \| DIVADDVAL) | achieved | error |
|---|---|---|---|---|---|---|
| USART0 | 250 000 | 0 | 51 | 0x10 | 250 000 | 0 |
| USART0 | 57 600 (panel ROM loader) | 0 | 161 | 0x83 | 57 594.6 | −0.009 % |
| UART1 | 31 250 (MIDI) | 1 | 152 | 0x10 | 31 250 | 0 |
| USART2 | 115 200 | 0 | 83 | 0x31 | 115 210.8 | +0.009 % |
| USART2 (alternative) | 115 200 | 0 | 59 | 0x87 | 115 254.2 | +0.047 % |
| USART3 | 230 400 | 0 | 31 | 0xEB | 230 322.6 | −0.034 % |

## 8. Pin map

SCU values are the full SFS register value (UM10503 Table 188): bits 2–0 function; bit 3 EPD
(1 = pull-down enabled); bit 4 EPUN (1 = pull-up disabled; the pull-up is on at reset); bit 5 EHS
(1 = fast slew); bit 6 EZI (1 = input buffer enabled, required on every input); bit 7 ZIF (1 =
input glitch filter off). "In" means the input buffer is enabled (bit 6). Pins P1_17, P2_3–P2_5,
P8_0–P8_2 and PA_1–PA_3 are high-drive pins whose SFS has EHD (bits 9–8) in place of EHS.

### 8.1 DSP links and control (spec 03)

| pin | SCU | signal |
|---|---|---|
| P3_0 | 0x24 | SSP0 SCK → DSP 1 |
| P9_1 | 0xE7 | SSP0 MISO ← DSP 1 |
| P9_2 | 0x27 | SSP0 MOSI → DSP 1 |
| P9_0 | 0x00 | GPIO4[12] out: DSP 1 chip select (low for the whole session) |
| PF_4 | 0x20 | SSP1 SCK → DSP 2 |
| PF_6 | 0xE2 | SSP1 MISO ← DSP 2 |
| PF_7 | 0x22 | SSP1 MOSI → DSP 2 |
| PF_5 | 0x04 | GPIO7[19] out: DSP 2 chip select |
| PE_1 | 0x04 | GPIO7[1] out: DSP 1 reset, active low |
| PD_16 | 0x04 | GPIO6[30] out: DSP 2 reset, active low |
| PE_0 | 0x44 | GPIO7[0] in: DSP 1 ready |
| P6_1 | 0x40 | GPIO3[0] in: DSP 2 ready |

GPIO4[13] and GPIO4[14] (DSP 1 side) and GPIO7[20] and GPIO7[21] (DSP 2 side) share pins with
the SSP data lines; configure the first of each pair as input and the second as output if they
are used as GPIOs (UNVERIFIED purpose).

### 8.2 USB audio serial port (spec 05 §3)

| pin | SCU | function |
|---|---|---|
| P6_0 | 0x54 | function 4 (I2S0_RX_SCK) |
| P3_1 | 0x51 | function 1 (I2S0_RX_WS) |
| P3_2 | 0x10 | function 0 (I2S0_TX_SDA) |
| P6_2 | 0x53 | function 3 (I2S0_RX_SDA) |

Signal names are from the LPC4350 data sheet pin table. The receiver uses its own bit clock and
word select (RXMODE = 0); the transmitter shares them in 4-pin mode (TXMODE = 6, spec 05 §3.2).

### 8.3 Panel controller (spec 06)

| pin | SCU | signal |
|---|---|---|
| PF_10 | 0x01 | USART0 TXD → panel |
| PF_11 | 0xC1 | USART0 RXD ← panel |
| PE_15 | 0x04 | GPIO7[15] out: host ready / panel ROM-loader entry |
| PF_1 | 0x04 | GPIO7[16] out: panel reset, active low |
| PD_10 | 0x44 | GPIO6[24] in: panel ready |

### 8.4 MIDI (spec 10)

| pin | SCU | signal |
|---|---|---|
| P3_4 | 0x04 | UART1 TXD (function 4) → MIDI OUT |
| P3_5 | 0xC4 | UART1 RXD (function 4) ← MIDI IN |
| — | — | GPIO7[14] out, associated with the MIDI port (UNVERIFIED purpose, spec 10 §2.1) |

### 8.5 LCD (spec 07)

| pins | SCU |
|---|---|
| P4_1–P4_6, P4_8–P4_10 | 0x32 (function 2) |
| P4_7 | 0x30 (function 0) |
| P7_0–P7_7, P8_3–P8_7 | 0x33 (function 3) |
| PB_0–PB_6 | 0x32 (function 2) |
| PF_0 | 0x31: function 1 = GP_CLKIN (CGU general-purpose clock input) with the input buffer off; not an LCD signal and not used by the LCD (POL.CLKSEL = 0, BASE_LCD_CLK = PLL1). Purpose UNVERIFIED |
| P6_7 | 0x04: GPIO5[15] out, display power: 0 = on, 1 = off |

The signal on each of the other pins is the LPC4350's LCD function for that pin and function
number; together they carry LCD_VD0–LCD_VD23, LCD_DCLK (P4_7), LCD_FP (P4_5), LCD_ENAB/LCDM (P4_6),
LCD_LE (P7_0), LCD_LP (P7_6) and LCD_PWR (P7_7).

### 8.6 Host-read switches (spec 10)

| signal | use |
|---|---|
| GPIO7[23], GPIO2[0], GPIO7[22] out | 3-bit multiplexer select, bits 0–2 |
| GPIO4[0] in, active low | switch *i* for select value *i* (0–5) |
| GPIO6[0] in, active low | switch *i* + 6 for select value *i* |
| GPIO6[2] in, active low | switch 12 |

Allow at least 1 µs after changing the select lines before reading (settling time UNVERIFIED).

### 8.7 General outputs (spec 10)

| GPIO | use |
|---|---|
| GPIO4[10] | EXT AMP tip |
| GPIO4[1] | EXT AMP ring |
| GPIO0[11] | output, driven high in normal operation (UNVERIFIED purpose) |
| GPIO6[15], GPIO6[7], GPIO4[15], GPIO5[17], GPIO0[3], GPIO6[25], GPIO7[3], GPIO4[2], GPIO0[5], GPIO4[11] | outputs, purposes UNVERIFIED |
| GPIO7[17], GPIO0[1] | associated with the debug UART (UNVERIFIED) |

### 8.8 GPIO pins and pins not yet mapped

GPIOs of §8.4, §8.6, §8.7 (pin, SCU function): GPIO7[14] PE_14 f4; GPIO7[23] PF_9 f4; GPIO2[0]
P4_0 f0; GPIO7[22] PF_8 f4; GPIO4[0] P8_0 f0; GPIO6[0] PC_1 f4; GPIO6[2] PC_3 f4; GPIO4[10] PA_3 f0;
GPIO4[1] P8_1 f0; GPIO0[11] P1_4 f0; GPIO6[15] PD_1 f4; GPIO6[7] PC_8 f4; GPIO4[15] P9_3 f0;
GPIO5[17] P9_4 f4; GPIO0[3] P1_16 f0; GPIO6[25] PD_11 f4; GPIO7[3] PE_3 f4; GPIO4[2] P8_2 f0;
GPIO0[5] P6_6 f0; GPIO4[11] P9_6 f0; GPIO7[17] PF_2 f4; GPIO0[1] P0_1 f0. P8_0–P8_2 and PA_3 are
high-drive pins (SFS EHD field). SCU values for these pins are UNVERIFIED; use the function,
EPUN = 0, and EZI = 1 for the inputs.

ADC0 channels 2, 5 and 7 use the dedicated ADC0_2, ADC0_5 and ADC0_7 pins. ENAIO0 bits 2 and 5 must
stay 0: their alternative digital pins PF_8 and PF_10 carry GPIO7[22] and U0_TXD.

Still unmapped (UNVERIFIED): eMMC pins (SD_CLK, SD_CMD, SD_DAT0–7), USART2/USART3 pins, SDRAM pins
(configured before image entry; EMC_A15/A16/A18/A19 are not available because P6_7, PD_16, PE_0 and
PE_1 are GPIOs), USB0 (dedicated pins).
