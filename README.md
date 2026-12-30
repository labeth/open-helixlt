# Open firmware for the Helix LT

**[Visit the project page](https://labeth.github.io/open-helixlt/)**: the studio in pictures, the sounds, and how it is built.

> **WARNING: NOT TESTED ON REAL HARDWARE.** The firmware, the sounds and the studio have been tested in a
> simulator only; the update tool is not proven on real units. Our records name no firmware or sound of this
> project that was loaded onto a real unit, and nothing here counts as tested on one. For one command to a
> real unit they do not say which program sent it. The specifications are not verified. Loading it can make
> your unit unusable for good, and may damage it or what is connected to it; very loud sound can harm speakers
> and hearing. There may be no way back to the original firmware. Do not load it onto a unit you cannot afford
> to lose. You use it at your own risk.
>
> This is an independent, unofficial project for the Line 6 Helix LT. It is not affiliated with,
> endorsed by or approved by Line 6 or Yamaha Guitar Group. Line 6 and Helix are trademarks of their
> owners and are used here only to say which unit this is for. Everything here is delivered as is,
> without any warranty; see the LICENSE file. None of this firmware has ever run on a real unit. It may
> damage a unit, and sound can suddenly be very loud.

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-GOVERNANCE -->
<!-- TRLC-LINKS: REQ-FAM-001, REQ-FAM-004, REQ-FAM-008 -->
<!-- ENGMODEL-LINKS: IF-FAM-MODEL, DO-FAM-DECISION -->

An open, independent firmware for the Line 6 Helix LT hardware: a multi-instrument audio
workstation for guitar, bass, MIDI-keyboard synths and drums, with the tools to build it, a
simulator of the whole unit to test it in, and specifications, in our own words, of the hardware it runs on.

This repository holds no code. It holds the specifications, explains how the project is built,
and points to the repositories that are.

## The idea in one line

**Everything is developed in a simulator of the whole unit, written from public manuals and our
own specifications; nothing reaches a real unit until it has passed there and its owner decides.**

The Helix LT has two Analog Devices SHARC DSPs, an NXP LPC4350 host controller (Cortex-M4F and
Cortex-M0), an NXP Cortex-M panel controller, eMMC storage, an LCD and a USB device port. For
every one of them there is a public manual, and for none of them did an open toolchain or
simulator exist. The project therefore builds, in this order: the specifications of the board
(this repository), a simulator of every chip and the board, an open SHARC toolchain, an SDK for
the Arm chips, a sound layer, and the firmware.

## Repositories

| Repository | What it is | Licence |
|---|---|---|
| [open-helixlt](https://github.com/labeth/open-helixlt) (this one) | Specifications, documentation, the family engineering model | GPL-3.0-or-later |
| [open-helix-sim](https://github.com/labeth/open-helix-sim) | Whole-unit simulator for Helix LT and HX Stomp: Cortex-M4F/M0, SHARC DSPs, panel MCU, eMMC, LCD, converters, controls, USB/IP; GDB stubs, audio in and out | GPL-3.0-or-later |
| [open-sharc-toolchain](https://github.com/labeth/open-sharc-toolchain) | SHARC assembler, linker, boot-stream builder, C compiler and run-time, in Rust from the public manuals | GPL-3.0-or-later (run-time MIT) |
| [open-helixlt-sdk](https://github.com/labeth/open-helixlt-sdk) | Register access (PACs), drivers (HALs), board support (BSP), firmware templates, the update-package builder `hxpkg` and the update and recovery client `hxupdate` | GPL-3.0-or-later |
| [open-sharc-sounds](https://github.com/labeth/open-sharc-sounds) | The sound library (234 effects, amplifiers, cabinets, instruments and drum kits), loadable sound modules, their compiler `soundc` and the converter `soundconv` | GPL-3.0-or-later |
| [open-sound-studio](https://github.com/labeth/open-sound-studio) | Sound Studio: static web page and native app to browse, make, preview and load sounds, and try sounds on HX Stomp from RAM | GPL-3.0-or-later |
| [open-helixlt-firmware](https://github.com/labeth/open-helixlt-firmware) | The firmware: guitar, bass, synth, drums, layering; host (Rust) and DSP (C and assembly with our toolchain) | GPL-3.0-or-later |

Every repository is GPL-3.0-or-later, so that the whole project stays open under one licence. The
only own parts under another licence are the MIT run-time parts of the compiler, which end up in
every program it builds, with the firmware's start-up file derived from them, and the crate
`sim-core` of `open-sharc-sim`.

No repository holds vendor code, vendor files or vendor content, and none needs them: the simulator
runs whatever firmware it is given, and the update tools read the owner's own update package.
An earlier history of this repository exists and is kept private.
[open-sharc-sim](https://github.com/labeth/open-sharc-sim) is the SHARC simulator that the toolchain
is tested with.

## Safety

The Helix LT is someone's instrument. The project treats a real unit accordingly:

- **Nothing is loaded onto a real unit without its owner's explicit decision.** The tools
  of this version write nothing to a unit. `hxupdate` built with writing switched on asks for an explicit
  risk flag, a log file, and a typed confirmation of the package's checksum.
- **Firmware is validated in the simulator first.** A package is installed in the simulator, with
  a power cut injected before every request and inside every chunk of the update, before
  such an `hxupdate` sends it to a unit. The simulator reports every hardware access it does not
  model; a clean run is part of validating a firmware.
- **The first load is staged**, with the smallest risk first: back up everything and confirm a recovery
  path that does not depend on any firmware; then the manufacturer's own package through the
  manufacturer's updater; then a rebuilt package; then a one-record change; and only then our own
  host firmware, with the DSPs held in reset and the outputs into a dummy load.
- **Recovery comes first.** Our firmware is designed to keep the unit's update mode reachable (shown in the
  simulator only), never writes the
  resident boot loader, one-time-programmable memory or the owner's presets, and leaves the panel
  controller's firmware alone at first.

The whole story, with the risks: [safety](docs/safety.md). The device's guarantees during an
update: [spec 08 §7.8](specs/08-usb.md#78-device-contract-during-an-update).

## Try it

Today: the simulator on a Linux PC, with your own firmware or the SDK templates.

```sh
# the simulator needs the toolchain beside it, in a folder of this name
git clone https://github.com/labeth/open-sharc-toolchain.git
git clone https://github.com/labeth/open-helix-sim.git
cd open-helix-sim
cargo build --release
# an update package you own: list its records, or make a factory eMMC image from it
cargo run --release -p helixlt-sim -- info Helix_LT_v3.80.0_0x….hxf
cargo run --release -p helixlt-sim -- mkemmc Helix_LT_v3.80.0_0x….hxf -o emmc.img
# run a board: your own host image and DSP boot stream, two seconds of simulated time,
# a screenshot of the LCD and the main outputs recorded
cargo run --release -p helixlt-sim -- run --emmc emmc.img --host host.elf --dsp both.ldr \
    --time 2s --lcd-png shot.png --audio-in guitar=di.wav --audio-out main=out.wav
```

The SDK builds its templates and runs them in the simulator with one command, `cargo xtask run`.
Setup for every repository: [getting started](docs/getting-started.md).

Next: Sound Studio ([open-sound-studio](https://github.com/labeth/open-sound-studio)), a web page and native program in which you make
sounds in Faust or C, hear them, and add them to or remove them from the unit over USB (or try them on an HX Stomp from RAM).

## Read next

- [Specifications](specs/README.md): the hardware and its interfaces, in our own words.
- [Architecture](docs/architecture.md): chips, toolchains, simulator, SDK, sounds, firmware, and
  how they fit together.
- [Getting started](docs/getting-started.md): Rust targets, building each repository, running the
  simulator.
- [Safety](docs/safety.md): update, recovery, the staged first load, the risks.
- [Contributing](docs/contributing.md): provenance and licence rules, branches and merges.
- [Status](docs/status.md): where each repository stands.
- [The family model](#the-family-model).

## The family model

[`model/`](model) is the project's engineering model for
[engineering-model-go](https://github.com/labeth/engineering-model-go): the project as
a system of systems, held to the product life-cycle tier with the foundation and security bundles.
It is a CUE module, `github.com/labeth/open-helixlt/model@v0`, with
[`model/engmod.yml`](model/engmod.yml) as its manifest.

- **Subsystems:** the published models of the five repositories that carry engineering models (`sim`, `tc`, `sdk`, `snd`,
  `fw`), each at the product tier.
- **Units:** `FU-FAM-GOVERNANCE` (this README, status, the model), `FU-FAM-SPECS` (the
  specifications), `FU-FAM-PROVENANCE` (provenance and licence rules), `FU-FAM-SAFETY` (update,
  recovery and the staged first load) and `FU-FAM-REPOSITORIES` (architecture and set-up), each
  depending on the units of the repositories that carry out its rules.
- **Requirements:** `REQ-FAM-001`–`012`, implemented by the documents of this repository (their
  `TRLC-LINKS` markers); controls and risks for the two boundaries that matter: vendor material
  into a repository, and a package onto a unit.

Validate and render it with the composed repositories checked out beside this one:

```sh
eval "$(scripts/workspace.sh ..)"   # writes ../open-helixlt.work.yml
scripts/check-model.sh              # model/generated/: ARCHITECTURE.adoc, DECISIONS.adoc, trace, views
```

## Licence

GPL-3.0-or-later, the documentation and specifications included, see [LICENSE](LICENSE). No code, text or picture of others is in
this repository, so it has no list of third-party parts. Where the facts in the specifications come from:
[specs](specs/README.md#where-the-facts-come-from).
