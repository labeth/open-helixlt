# Helix LT specifications

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-SPECS -->
<!-- TRLC-LINKS: REQ-FAM-002, REQ-FAM-005 -->
<!-- ENGMODEL-LINKS: IF-FAM-SPECS, DO-FAM-SPEC-SECTION -->

Implementable descriptions in our own words of the Line 6 Helix LT hardware and its interfaces,
written so that an independent firmware, and the tools around it, can be built from them. Start
with [`00-overview.md`](00-overview.md) (device, block diagram, scope, glossary).

## Rules

Concise, complete, implementable. State what *is* and what an implementation *must do*, in our
own words. Each spec or section names the kind of origin of its facts (below). Register addresses, value formats, ordering and
timing are given explicitly; a fixed constant is given as the constant.

- **Hardware facts** (registers, initialisation values and sequences, timings, pin maps) are
  hardware description, stated as what the hardware needs.
- **Interoperation literals** stay verbatim, kept to what a firmware or a computer must use: file
  and record formats of the update package, USB IDs and descriptors, the update service and the
  message-pipe framing a computer speaks, the panel controller's link, the public MIDI
  implementation.
- **Never here:** vendor code, vendor strings beyond those interoperation literals, symbol or
  source-file names, internal codenames, descriptions of how the manufacturer's firmware works
  inside, and the content of the manufacturer's records (its DSP code, models, artwork and
  factory data). Those records are named and treated as opaque (specs 04, 07).
- Anything not measured on a unit is **UNVERIFIED**.

The rules are those of the project's [contributing guide](../docs/contributing.md).

## Index

| # | Spec | Covers |
|---|---|---|
| 00 | [`00-overview.md`](00-overview.md) | Device, block diagram, scope, glossary |
| 01 | [`01-update-package.md`](01-update-package.md) | Update package container, archive, records, checksums |
| 02 | [`02-host-controller.md`](02-host-controller.md) | Host MCU part, memory, clocks, image format and start, second core, pin map |
| 03 | [`03-dsp-subsystem.md`](03-dsp-subsystem.md) | DSP wiring, boot over SPI, what the link offers after boot, audio between the DSPs |
| 04 | [`04-dsp-resources.md`](04-dsp-resources.md) | The DSP code and data records (5, 7, 15) as opaque images; record 10 |
| 05 | [`05-audio-io.md`](05-audio-io.md) | Converter ownership, ports, USB audio over I2S0 |
| 06 | [`06-panel-controller.md`](06-panel-controller.md) | Panel MCU, its programming, host link protocol, inputs, LED rings |
| 07 | [`07-display-and-assets.md`](07-display-and-assets.md) | LCD set-up and frame buffers; the asset records (4, 6, 8, 9) as opaque images |
| 08 | [`08-usb.md`](08-usb.md) | USB descriptors, audio, MIDI, HID; message-pipe framing; the update service and its device contract (§7) |
| 09 | [`09-presets-and-storage.md`](09-presets-and-storage.md) | eMMC map, firmware partitions, slot file system; presets, setlists, settings files |
| 10 | [`10-control-io.md`](10-control-io.md) | MIDI DIN and its public CC map, pedals, host-read switches, EXT AMP, L6 LINK |
| 11 | [`11-calibration-and-identity.md`](11-calibration-and-identity.md) | Serial number, model identity, pedal calibration, what to back up |

## Where the facts come from

Until 2026-12-24 the rule was to state hardware facts without their origin, so many places do not name one. They are
being marked piece by piece. Where nothing is said, the origin is **not known any more**: do not take it for a public
source. A comment or document that cites a spec says where the fact is written down, not where it was learnt; and in a
sample of 96 such citations 14 were wrong, so look the section up.

| Spec | Origin, as far as it is known |
|---|---|
| 01 | The maker's update package 3.80.0. The unit's rules for accepting one: not known any more |
| 02 | Memory use: worked out from the image in the maker's package. Pin table: the maker's firmware. Chip facts with a section number: public manuals. The rest: not known any more |
| 03, 04 | What is called a property of the image files: the maker's package. The clock at CLKIN: worked out from the clock setting. The rest: not known any more |
| 05 | Clock frequencies: worked out, not measured. The rest: not known any more |
| 06 | What the stock host or panel firmware does: the maker's firmware. The rest: not known any more |
| 07 | Records: the maker's package. The display's values: not known any more |
| 08 | Descriptors and texts: what the maker's unit shows a computer; except what is marked *recorded*, how they were read is not known any more. Message pipe and update service (§6, §7): reading the maker's firmware. What is marked *recorded* there: USB recordings of the maker's own program updating one unit |
| 09 | What is marked *file*: the maker's package. What the stock firmware does: the maker's firmware. The rest: not known any more |
| 10 | MIDI table (§2.2): the public owner's manual. The rest: not known any more |
| 11 | Not known any more |

All specs are drafts checked against the files of update package 3.80.0. No fact in the specs is named as measured on
a unit; spec 08 marks what USB recordings of one unit showed. How the simulator, SDK and firmware use them: [architecture](../docs/architecture.md).
The update and recovery story in plain terms: [safety](../docs/safety.md).
