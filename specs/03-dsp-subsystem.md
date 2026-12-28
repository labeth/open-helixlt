# 03 — DSP subsystem

The two SHARC DSPs as the host controller sees them: wiring, booting, what the SPI link offers
after boot, and how the two DSPs share audio. Converters and audio I/O are in `05-audio-io.md`;
the host's own pins and clocks are in `02-host-controller.md`. Nothing here has been measured on a
unit: every fact is **UNVERIFIED** unless it is a property of the image files.

Words: all multi-byte values are 32-bit. "Record word" means a 32-bit word of an image as it is
used in memory, i.e. after the word swap of spec 01 §4 (read little-endian from the swapped
image). "Stream word" means the same word with its four bytes reversed (equivalently: the record
word read little-endian from the stored, unswapped image).

---

## 1. Devices

| property | value |
|---|---|
| Part | 2 × Analog Devices ADSP-21469 SHARC |
| DSP 1 | signal paths 1A/1B; owns the input converters (UNVERIFIED, §5) |
| DSP 2 | signal paths 2A/2B; owns the output converters (UNVERIFIED, §5) |
| Boot mode | SPI slave, booted by the host (BOOT_CFG pins strapped on the board, not driven by the host; strap value for SPI slave boot per the ADSP-2146x data sheet, UNVERIFIED) |
| Host link | one SPI port per DSP, host is master (§2) |
| Boot image | a loader stream per DSP; both DSPs may get the same stream (§3) |
| CLKIN | 25 MHz (UNVERIFIED, inferred: the PLL setting × 18 ÷ 2 reaches the part's 450 MHz maximum core clock only with 25 MHz) |
| DSP-side host-link pins | the ADSP-21469 SPI slave pins on the DPI: MOSI DPI P01, MISO DPI P02 (driven by the DSP), SCK DPI P03, SPIDS DPI P04 (data sheet, SPI slave boot) |
| Audio pins | DAI pins, spec 05 §1.1 |

## 2. Wiring to the host

| signal | DSP 1 | DSP 2 | host direction |
|---|---|---|---|
| SPI controller | SSP0 | SSP1 | — |
| SCK | P3_0, function 4, SCU value `0x24` | PF_4, function 0, SCU value `0x20` | out |
| MISO (DSP → host) | P9_1, function 7, SCU value `0xE7` | PF_6, function 2, SCU value `0xE2` | in |
| MOSI (host → DSP) | P9_2, function 7, SCU value `0x27` | PF_7, function 2, SCU value `0x22` | out |
| chip select (DSP SPIDS) | GPIO4[12] on P9_0, SCU value `0x00` | GPIO7[19] on PF_5, SCU value `0x04` | out, GPIO |
| reset (active low) | GPIO7[1] on PE_1, SCU value `0x04` | GPIO6[30] on PD_16, SCU value `0x04` | out, GPIO |
| ready (active low after boot) | GPIO7[0] on PE_0, SCU value `0x44` | GPIO3[0] on P6_1, SCU value `0x40` | in, GPIO |

- The chip select is a plain GPIO, not the SSP's own SSEL. Hold it high (inactive) until boot,
  drive it low before the kernel, and keep it low as long as the DSP's SPI port is in slave mode
  with SPIDS as its select. Run-time traffic is then framed by its content, not by chip select.
- The ready line is an input to the host that DSP code can drive. FLAG2 or FLAG3 is the likely
  source (UNVERIFIED); its level before boot is UNVERIFIED. These specs use it as "boot complete"
  (§3.3): the DSP code drives it low once it runs.

### 2.1 SPI settings

| property | boot (§3) | run time (§4) |
|---|---|---|
| frame size | 16 bits | 16 bits |
| mode | CPOL 1, CPHA 1 (SPI mode 3) | same |
| bit rate | 17 MHz is a working choice (SSP clock 204 MHz / (2 × 6)) | up to 20.4 MHz (204 MHz / 10) is a working choice; the DSP's SPI slave limit is in the ADSP-21469 data sheet |
| transfer | one 16-bit frame at a time is enough; received frames carry nothing | full duplex, GPDMA (request numbers in spec 02 §7) |

The SHARC boots in SPI slave mode with 32-bit words received **LSB first**, active-low clock,
data toggled at the start of the first bit (CLKPL = 1, CPHASE = 1, ADI loader manual, SPI slave
boot). Mode 3 on the host side matches that clocking.

## 3. Boot

### 3.1 Boot stream

A DSP boots from an ADI SHARC loader stream for the ADSP-2146x in 32-bit SPI format, sent by the
host. In an update package the stream is record 2 (spec 01 §5), stored in the record 2 partition
(spec 09); an open firmware builds its own with `open-sharc-toolchain`. The format:

| part | stream words | content |
|---|---|---|
| kernel | 384 (0x180) | 256 48-bit instructions of the boot kernel, loaded by the DSP's SPI boot DMA at reset into the start of internal block 0 |
| blocks | — | a sequence of blocks, each a 3-word header {tag, count, address} and a payload (table below) |
| final | 3 + 384 | a block with tag 0, then 384 words of the interrupt vector table |

All header and payload words are stream words. The tag is the low byte of the first header word
(the other bytes are zero); the count is the number of logical words, not counting padding.

| tag | name | count unit | address | payload (stream words) |
|---|---|---|---|---|
| 0x0 | final init | — (header words 1–2 hold the 48-bit instruction displaced by the kernel's RTI; low 16 bits in word 1 bits 31..16, high 32 bits in word 2) | — | 384 |
| 0x1 | zero, 16/32/64-bit | words | logical address | none |
| 0x2 | zero, 48-bit | words | logical normal-word address | none |
| 0x3 | init, 16-bit | 16-bit words | logical short-word address | ⌈count/2⌉ |
| 0x4 | init, 32-bit | words | logical normal-word address | count |
| 0x5 | init, 48-bit | 48-bit words | logical normal-word address | 3 × ⌈count/2⌉ (two instructions per three words; odd count padded with a zero instruction) |
| 0x6 | init, 64-bit | 64-bit words | logical long-word address | 2 × count |
| 0x7 | zero, external, 8-bit packing | 32-bit words | physical external address | none |
| 0x8 | zero, external, 16-bit packing | 32-bit words | physical external address | none |
| 0x9 | init, external, 8-bit packing | 32-bit words | physical external address | count |
| 0xA | init, external, 16-bit packing | 32-bit words | physical external address | count |
| > 0xA | invalid | | | the host must abort the boot |

The final block ends exactly at the end of the stream. A host loader does not need to understand
addresses: it only needs the tag → payload length rule above to know how many words to send.

### 3.2 Word transmission during boot

Each stream word S is sent as two 16-bit SPI frames, frame 1 then frame 2, MSB first, such that
the 32 bits appear on MOSI in the order S bit 0, S bit 1, …, S bit 31 (LSB first). That is:
frame 1 = `rev16(S & 0xFFFF)`, frame 2 = `rev16(S >> 16)`, where `rev16` reverses the order of
16 bits. A host holding record words R computes S = byteswap(R) first.

Exception: in the payload of a tag 0x3 block (16-bit init), each word is rotated by 16 bits
(its two 16-bit halves exchanged) before the rule above is applied. Header words of the same
block are sent unchanged.

The two frames received on MISO for each word are read and discarded.

### 3.3 Boot sequence (per board)

All times are minimums that are known to work; the hard limits are those of the ADSP-21469 data
sheet (reset, PLL lock) and of the kernel (time to clear memory).

1. For each DSP: configure the SSP (§2.1, boot column) and pins (§2), drive chip select high,
   wait 500 µs; wait ≥ 2 µs; make reset an output and ready an input.
2. Drive **both** resets low. Wait 10 ms; on a cold start hold them low for ≥ 100 ms after the
   DSP supplies and CLKIN are stable (ADSP-21469 data sheet, PLL lock time).
3. For DSP 1, then DSP 2:
   1. Drive its reset high. Wait 10 ms.
   2. Drive its chip select low. Wait ≥ 2 µs.
   3. Send the 384 kernel words (§3.2). Wait 10 ms.
   4. Repeat: read the 3-word block header and send it; then send the payload words for the tag
      (§3.1). After a header with tag 0x1, 0x2, 0x7 or 0x8 (zero fill, no payload) wait
      count / 10 µs (rounded down) so the kernel can finish clearing memory before the next
      header arrives. Stop after the tag 0x0 block and its 384 words.
   5. Wait 50 µs. Chip select stays low.
4. Wait for DSP 1's ready line to read low, at most about 1 s; then the same for DSP 2. A
   timeout is a boot failure.
5. Switch each SSP to the run-time settings (§2.1) and start the run-time protocol (§4).

To stop a DSP, stop its run-time traffic and drive its reset low. A DSP that has failed is
recovered by resetting it and booting it again.

## 4. After boot

What runs over the SPI link after boot is defined by the DSP code, not by the hardware: the
firmware that boots the DSPs chooses the protocol. The hardware offers, per DSP:

- a full-duplex SPI link, host master, 16-bit frames, mode 3 (§2.1), driven continuously by
  GPDMA if needed; the chip select stays low, so frames must carry their own framing and
  integrity checks;
- the ready line (§2), which DSP code may also use at run time (for example to signal a fault);
- the reset line, which the host is expected to be able to use to recover a DSP at any time (UNVERIFIED).

Requirements on an open firmware's host↔DSP protocol (the open firmware's own design is
documented in `open-helixlt-firmware`):

1. It must detect a lost or corrupted frame (the link has no hardware framing or CRC).
2. It must have flow control in both directions: the host clocks both directions at once and
   cannot tell from the hardware whether the DSP has room.
3. A DSP that stops answering or reports a fault must be recoverable by the host without a power
   cycle (reset and boot again, §3.3).
4. A host built only from these specs must not depend on the protocol of the DSP code in an
   update package; it boots its own DSP code.

## 5. Audio between the DSPs

The host does not configure audio routing on the DSPs: serial ports, DAI pin routing and link
ports are set up by DSP code. The board connects:

- DSP 1 to the input converters, DSP 2 to the output converters (UNVERIFIED, spec 05 §1);
- DSP 1 to DSP 2 through a link port, which carries at least 12 audio channels at 48 kHz. Most
  likely link port 1 of DSP 1 drives link port 0 of DSP 2 and, if fitted, link port 1 of DSP 2
  drives link port 0 of DSP 1 (UNVERIFIED which ports are connected). ADSP-21469 link ports are
  8 bits wide, with a transmit clock of up to CCLK / 3 (150 MHz at 450 MHz).

How signal paths are split between the two DSPs is a choice of the DSP code.
