# Architecture

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-GOVERNANCE -->
<!-- TRLC-LINKS: REQ-FAM-002, REQ-FAM-003, REQ-FAM-005, REQ-FAM-012 -->

## The unit

| chip | role | manual the project works from | spec |
|---|---|---|---|
| NXP LPC4350 (Cortex-M4F 204 MHz + Cortex-M0) | host controller: user interface, presets, controls, MIDI, DSP boot and control; the M0 serves USB | UM10503, data sheet, Arm ARMv7-M / ARMv6-M | 02 |
| 2 × ADI ADSP-21469 SHARC (450 MHz) | audio: DSP 1 owns the inputs, DSP 2 the outputs, a link port between them | SHARC Programming Reference, ADSP-214xx Hardware Reference, loader manual | 03, 05 |
| NXP LPC177x/407x Cortex-M | panel controller: touch, knobs, joystick, switches, footswitch LED rings | UM10562 / UM10470 | 06 |
| eMMC | firmware partitions, user presets, settings and impulse responses | JEDEC eMMC | 09 |
| 800 × 480 LCD | display, on the host's LCD controller | UM10503 | 07 |
| USB device port | audio (UAC2, 8 × 8), MIDI, HID, the message pipe and the update service | USB 2.0, UAC2, USB-MIDI | 08 |

A resident boot loader that is not part of any update package starts the host image from the
eMMC. Everything else is loaded from the eMMC partitions that an update package fills
([spec 01](../specs/01-update-package.md), [spec 09](../specs/09-presets-and-storage.md)).

## The repositories and how they depend on each other

```text
 specs (open-helixlt) ─────────────┬───────────────┬────────────────┬──────────────┐
                                   ▼               ▼                ▼              ▼
                         open-helix-sim  ◀── open-sharc-toolchain  open-helixlt-sdk   │
                          (chips + board)     (sharc-isa shared)    (PACs, HALs, BSP,  │
                                ▲  ▲                 │              hxpkg, hxupdate)   │
                                │  └─────────────────┼───────────────────┤             │
                                │                    ▼                   ▼             ▼
                                │            open-sharc-sounds ──▶ open-helixlt-firmware
                                │            (library, soundc,      (host: Rust on the SDK;
                                │             soundconv)             DSP: C/asm on the toolchain)
                                │                    │
                                │                    ▼
                                │            open-sound-studio (web page & native app)
                                └────────── everything is tested in the simulator ─────────┘
```

| repository | uses | used by |
|---|---|---|
| `open-helixlt` | — | all: the specifications and the shared rules |
| `open-sharc-toolchain` | the simulator's SHARC core to test its output | simulator (`sharc-isa`: one instruction-set table for both), SDK, sounds, studio, firmware |
| `open-helix-sim` | the toolchain's `sharc-isa` | SDK (templates and `hxupdate` run against it), sounds (`sound-bench`), studio (`ohep-bridge`), firmware |
| `open-helixlt-sdk` | simulator, toolchain | sounds (USB drive mode on the host), studio (native app), firmware |
| `open-sharc-sounds` | toolchain, simulator, SDK | studio, firmware |
| `open-sound-studio` | sounds, toolchain, simulator, firmware, SDK (native app) | the owner (browser or desktop) |
| `open-helixlt-firmware` | all of the above (except studio) | the owner, through `hxpkg` and `hxupdate` |

During development each repository finds its siblings as checkouts next to it (Cargo path
dependencies `../open-…`); CI checks the siblings out in the same layout.

## Specifications

[`specs/`](../specs/README.md) describes the hardware and its interfaces in our own words: what
the board needs (pins, clocks, initialisation, timing) and what a firmware or a computer must use
(the update package, the USB descriptors, the update service, the panel link, the user-data
formats). The records of an update package that hold the manufacturer's own DSP code, models and
artwork are treated as opaque. Every hardware fact is UNVERIFIED until it is measured on a unit.

## Simulator (`open-helix-sim`)

A deterministic, cycle-approximate model of the Helix LT and HX Stomp units, one crate per chip: `armv7m`
(Cortex-M4F and M0 interpreters), `sharc` (SHARC core), `adsp2146x` (SHARC peripherals),
`lpc43xx` and `lpc40xx` (the two NXP chips' peripherals), `devices` (eMMC, SDRAM, LCD,
converters, touch, encoders, pedals), `board` (the wiring of the specs and the co-simulation
loop), `usbip` (the device on a PC through USB/IP) and the `helixlt-sim` command line.

- Time is global, in picoseconds; each chip runs from its own clock, and the board advances all
  chips in fixed quanta and a fixed order, so runs are bit-reproducible.
- Cores are instruction-exact, peripherals register-exact to their manuals; timing is
  cycle-approximate with stated bounds.
- Anything not modelled is reported, never guessed. Every core has a GDB stub.
- It runs whatever firmware it is given: an update package the owner supplies, or images built
  with the SDK and the toolchain. It never ships or needs vendor files.

## Toolchains

- **Arm (host and panel):** Rust stable with the targets `thumbv7em-none-eabihf` (host M4F),
  `thumbv6m-none-eabi` (host M0) and `thumbv7m-none-eabi` / `thumbv7em-none-eabi` (panel,
  LPC177x / LPC407x).
- **SHARC (DSPs):** `open-sharc-toolchain`, an own compiler infrastructure in Rust, because the
  SHARC has no byte addressing and no open compiler exists: `sharc-isa` (the instruction set as
  data), `sharc-as`, `sharc-ld`, `sharc-ldr` (ADI loader streams for SPI slave boot), the binary
  utilities, `sir` (a DSP-aware SSA IR with a bit-exact interpreter), `sharc-cc` (C11 with 32-bit
  `char`, later a dataflow language for sound blocks) and `libsharc-rt`. Each tool is tested by
  running its output in the simulator and comparing with the `sir` interpreter.

## SDK (`open-helixlt-sdk`)

- `lpc43xx-pac`, `lpc40xx-pac`: register access generated from NXP's public SVD files.
- `lpc43xx-hal`, `lpc40xx-hal`: small drivers (clocks, pins, UART, SSP, GPDMA, SD/MMC, LCD, I2S,
  USB device, timers, the inter-core mailbox).
- `helixlt-bsp`: the board from the specs (pin map, DSP and panel links, eMMC map, LCD timing,
  LED and switch numbering) with a start state of our own choice, not checked on a
  unit: DSP resets held, USB sound muted.
- `adsp2146x-defs`: SHARC register definitions for C and assembly.
- `templates/`: host (M4 + M0), panel and DSP firmware that build and run in the simulator.
- `hxpkg`: builds and reads update packages (spec 01), byte-identical on rebuild.
- `hxupdate`: the update and recovery client (spec 08 §6–7): simulator first. This version reads
  a real unit and writes nothing to it.
- `xtask`: one command builds every image, packages them and runs the package in the simulator.

## Sounds (`open-sharc-sounds`) and Sound Studio (`open-sound-studio`)

`open-sharc-sounds` holds the sound library, module format, compiler and converter: `sound-ref` holds reference
implementations of every block (neural amp models of the WaveNet and LSTM kinds, partitioned convolution for cabinet
impulse responses, filters, reverbs, oscillators, drum voices); `sound-dsp` the same blocks for the SHARC,
bit-compared with the reference in the simulator; `sound-bench` measures their cycles and memory there. `soundpack`
and `soundconv` turn the user's own content (model files, impulse-response WAVs) into compact DSP formats that carry
the content's licence.

A sound is a module: one file with the DSP code, the parameters, the description of its screen, its presets and its
source. `soundc` compiles it from Faust or C, measures it in the simulator and refuses one over its limits. `library/`
holds the project's own sounds. The contract with the firmware is `docs/sound-modules.md` in `open-sharc-sounds`.

`open-sound-studio` holds Sound Studio, a web page that also runs as a native program: it edits, previews and builds
sounds, shares them as files, adds and removes them on the unit over USB, updates the unit, and can build a temporary
RAM run for an HX Stomp. There is no server. No third-party recordings, impulse responses or models are bundled.

## Firmware (`open-helixlt-firmware`)

| part | runs on | language |
|---|---|---|
| `host/` | LPC4350 M4 (UI, panel link, presets in the project's own eMMC area, MIDI, DSP boot and control, sequencer clock) and M0 (USB audio, MIDI and the editor pipe) | Rust, `no_std`, on the SDK |
| `dsp/` | both SHARCs: the audio engine, a block graph split across the two DSPs, I/O, the loader for sound modules | C and assembly with the toolchain |
| panel | the unit's own panel firmware stays at first; changing it is the riskiest step ([safety](safety.md)) | — |

The firmware is a base without sounds: it loads the modules a preset names, and its screen draws
each sound from the description in the module ([decision](../model/decisions.yml),
ADR-FAM-BASE-AND-LIBRARY). The change from compiled-in blocks is in progress.

Modes: guitar, bass, synth (MIDI keyboard over DIN or USB), drums (synthesised kits, a step
sequencer on the footswitches), and any layering of them; always a tuner, metronome, looper, MIDI
clock and routing, USB audio and the editor protocol. The host↔DSP protocol, the preset format and
the editor protocol are the project's own designs, documented in that repository.

## Engineering models

Five of the code repositories (`open-helix-sim`, `open-sharc-toolchain`, `open-helixlt-sdk`,
`open-sharc-sounds`, `open-helixlt-firmware`) carry an engineering model (requirements in EARS form,
architecture, decisions, verification and risks) for
[engineering-model-go](https://github.com/labeth/engineering-model-go), held to the product
life-cycle tier and validated in CI; code traces to it through `ENGMODEL-OWNER-UNIT` and
`TRLC-LINKS` comments. The family model in this repository ([`model/`](../model)) composes those
five repositories' models as subsystems and links the family requirements (provenance, safety,
simulator first, the repository family) to the capabilities they publish.
