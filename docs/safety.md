# Safety: updates, recovery and the first load

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-SAFETY -->
<!-- TRLC-LINKS: REQ-FAM-007, REQ-FAM-008, REQ-FAM-009, REQ-FAM-010, REQ-FAM-011 -->
<!-- ENGMODEL-LINKS: IF-FAM-SAFETY-RULES, FLOW-FAM-FIRST-LOAD, DO-FAM-UPDATE-PACKAGE -->

How firmware gets onto a Helix LT, what protects the unit while it does, how a unit is recovered,
and the order in which the project will first load anything onto one. The technical ground is
[spec 08 §7](../specs/08-usb.md#7-update-service) (the update service) and its device contract
(§7.8), [spec 09 §2](../specs/09-presets-and-storage.md#2-sector-map) (the firmware partitions and
the start-up check) and [spec 02 §4](../specs/02-host-controller.md#4-firmware-image-and-start)
(how the host image starts). Like the specs, everything here is **UNVERIFIED** until it has been
checked on a unit, but for what spec 08 marks as *recorded*.

## The rules

1. Nothing is loaded onto a real unit without its owner's explicit decision, for that package
   and that unit.
2. Every package is first installed in the simulator, with a power cut at every step of the
   update, and must recover from each.
3. Our firmware is designed to keep the unit recoverable over USB at all times (below). That is shown in the simulator
   only.
4. Our tools never write what cannot be restored: the resident boot loader, one-time-programmable
   memory, the eMMC's permanent write-protect or one-time configuration fields, the owner's
   presets and settings.

## How an update works

The unit stores its firmware in 16 fixed partitions on its eMMC, one per record of an update
package: the host firmware twice (partitions 0 and 1), the DSP boot stream, the panel firmware,
and data. Each partition has a small header with a magic word, the firmware version, a CRC and the
size. A resident boot loader starts the host firmware. No update package contains it, and as far as is known no update writes
it.

At every start the firmware checks all 16 headers. If one is invalid, or the versions differ, it
does not start the instrument: it enters **update mode** and waits for a package over USB. Update
mode can also be forced by holding footswitches 6 and 12 at power-on.

A computer writes a package through the **update service** on the USB message pipe, one partition
at a time: select the partition, open it, send it in checksummed chunks, finish. The unit writes
the header last, only after it has verified the whole partition against the checksum it was
given. So:

| when the power fails | the partition being written | what the next start does |
|---|---|---|
| before it is opened | unchanged | starts as before |
| while it is written | header zeroed: invalid | update mode, run the update again |
| after it is finished, before the rest | valid, new version | versions differ: update mode, run the update again |
| after all 16 and the final reset | all valid, one version | normal start |

The two host copies are protected by a twin rule: the unit refuses to select one host copy while
the other is invalid, so a host copy with a valid header exists at every instant, provided the
computer follows the ordering rules of spec 08 §7.6 (writes them one after the other, checks each,
and opens only directly after an accepted select). The stock firmware checks the rule at select
only, so a computer that breaks the order can invalidate both copies; `hxupdate` follows the
rules, and the open firmware's own update service will enforce them itself.

## Recovery

| path | what it needs | what it restores |
|---|---|---|
| Update mode (footswitches 6 + 12, or automatic after a failed check) | one host copy that starts, and a panel controller that answers | every partition, from a package |
| The resident loader's choice of host copy | unknown: which copy it starts when one is invalid, and whether it checks the image CRC, is the main open question | — |
| Debug port of the host controller (SWD/JTAG) | access to the debug pads on the board; debug not disabled in the chip's one-time memory | runs code from RAM: read everything, rewrite the eMMC |
| The host controller's USB boot ROM | the boot-strap pins set at power-on; boot source not fixed in one-time memory | runs code from RAM over USB; whether it writes anything by itself has to be looked up in the manual first |
| eMMC in circuit or off the board | soldering, the host held in reset | everything on the eMMC |
| The panel controller's ROM loader | the panel image must never enable code read protection (spec 06 §2.1) | the panel firmware |

Before anything of ours runs on a unit, at least one recovery path that does not depend on any
firmware (the debug port or the USB boot ROM) must have been tried on that unit.

## Risks

| risk | why it matters | what the project does |
|---|---|---|
| The loader's choice between the two host copies is unknown | an own host image that hangs before it offers update mode could leave no software recovery | read the loader first, with a firmware-independent path; an own image offers update mode before anything else can hang; recovery path tested before stage 3 |
| Irreversible writes | one-time memory, the loader's flash, eMMC permanent write-protect or one-time fields cannot be undone | our firmware and tools contain no code that writes them; the simulator flags any such access |
| Panel reprogramming loop | a panel image whose reported version differs from its header is reprogrammed at every start, before update mode is reachable | the panel record is never changed in the first stages; tools check the version equality (spec 06 §2.1) |
| Panel controller locked for good | a panel image with code read protection disables its ROM loader | tools refuse such images (spec 06 §2.1) |
| eMMC addressing mistake | writes could land over the firmware partitions | our code refuses addresses outside the areas meant for it, which is shown in the simulator only. The firmware claims and formats the area of its USB drive at its first start, so the addressing has to be checked on the real card before that start, and the firmware has no read-only mode for it yet |
| Loud or DC output | wrong DSP code can put full-scale noise on the outputs; the volume knob may be digital | first loads with the DSPs held in reset, then into a dummy load or an interface at low gain, no headphones; the simulator checks that output samples stay bounded, which says nothing about the level at the jacks |
| Loss of per-unit data | the serial number, pedal calibration and the owner's presets live on the unit | everything is backed up first (spec 11 §4); our firmware keeps its own data outside the owner's volumes and never writes per-unit data |
| Unknown outputs | some host pins of unknown role may drive mutes, relays or supplies | pins of unknown role must stay inputs (spec 10 §4). In the simulator no pin outside our lists is driven, by the host or by a DSP. The program of the panel is not compared: we have none of our own. Most pins on the lists have no recorded source yet (point 2 below) |
| Another model's package | the unit does not check which product a package is for | `hxpkg` and `hxupdate` check the package against the unit |

## Before anything of ours is loaded

In this order. Each point is closed by the test or the record that it names, not by a flag of a tool, and simulator tests
that pass do not replace it.

1. **No pin is driven by guess.** Our software drives a pin only if a source says that it is an output of that chip on this
   board: a public manual together with evidence from the board, something seen in the maker's firmware, or a measurement.
   A pin without such a source stays an input. Closed when the simulator compares every driven pin with the list and
   finds none by guess and none that the board drives.
2. **Every driven pin has a recorded source.** For most pins of the host and the panel, and for some of the DSPs, a
   specification says "output", but where that came from is not recorded. Each is confirmed, pin by pin, by one of the
   sources above. The owner decides which way is taken.
3. **A way back that needs no firmware** has been tried on that very unit (stage 0 below).
4. **The addressing of the storage** is checked on the real card, before our firmware claims the area of its USB drive.
5. **The outputs** go into a dummy load or an interface at low gain. No headphones and no loudspeaker, until the levels
   are measured.

6. **The faults of the firmware that matter on real hardware are mended.** They were found by reading the program.
   Still open:
   - The edge of the converters' clock and the polarity of their frame signal are assumed. If one is wrong, noise at full
     scale comes out, and none of our protections can see it.
   - A guard that was given up can open again after another report of a loud sound.
   - Nothing notices when the outputs of a DSP get out of step by a word. The simulator showed that after a restart, and the
     cause was a fault of the simulator. The check that would notice it on a unit is not in yet, so the unit cannot be set
     to full level.

   Mended, and shown in the simulator only: a DSP is put into reset when it or the host stops; the guard takes a steady
   level (DC) away; there is a master volume, which starts at -30 dB, and the outputs stay 42 dB lower until the format of
   the converters is measured; no pedal or volume knob does anything until the player has shown which input it is; a
   refused sound leaves no buzz; an interrupt gives back every bit of the registers that it uses.
   By reading only: a DSP sets its clock and interrupt registers itself at the start, whatever the chip's boot program left
   there.
7. **What only a unit settles is measured.** The list of what is not known on a real unit is gone through with a meter.

Until all seven are closed, nothing of ours is called ready for a real unit.

Then the stages below, and with our own firmware the list in `docs/first-trials.md` of `open-helixlt-firmware`: first what can go
wrong before there is sound, then inputs and outputs, then the links. USB audio, headphones and S/PDIF stay switched off
until their pins are measured.

## The staged first load

Each stage starts only when the previous one has passed, and only with the owner's decision.

0. **Back up and learn, writing nothing.** Back up all presets, setlists, impulse responses and
   settings with the manufacturer's editor; record the serial number and the panel version; read
   the whole eMMC and the loader through a firmware-independent path, with code that runs from RAM
   only. Pass: two reads match, and the recovery path works on this unit. Without such a path,
   stage 3 does not happen.
1. **The manufacturer's package with the manufacturer's updater**, captured on the USB bus. This
   confirms the update service of spec 08 §7 against the real unit. What recordings of one unit showed is marked
   *recorded* there; one run on one unit proves nothing for others.
2. **The same package rebuilt by `hxpkg`** (byte-identical archive) through the same updater:
   proves the package path. The content is the same, but every partition is written again.
3. **A one-record change** on a record whose content the unit does not need to start (an image or a preset
   name; its header is needed all the same), then a minimal change to the host image: proves the
   checksums end to end. Each is run in the simulator first.
4. **Our own host firmware**, only with the recovery path of stage 0 tested on the unit: first a
   minimal image that shows a screen, talks to the panel, enumerates on USB and offers the update
   service so that the manufacturer's firmware can be restored; DSPs held in reset; eMMC
   read-only; update mode on any error. Before it is loaded, it runs in the simulator with a power
   cut at every update chunk and a full restore through its own update service. Then the DSPs,
   with the outputs into a dummy load.

Fail criteria for stage 4: no screen within 2 s or no USB within 5 s → power off and recover
through the tested path.

## What the tools enforce

`hxupdate` (in `open-helixlt-sdk`) is simulator-first:

- `inspect` reads the unit's partition table and writes nothing.
- `update --simulator --sweep` installs the package in the simulator with a power cut before every
  request and inside every chunk, restarts, and checks that the unit recovers each time.
- `update --device` is refused: this public version writes nothing to a real unit (`WRITES_TO_A_UNIT` in the SDK's
  `crates/hxupdate/src/usb.rs`). The switch is there because this tool is not proven on real units, and a failed
  update can make one unusable. Whoever changes the source can build it back; then the risk is theirs. A version
  built with writing switched on writes only with an explicit risk flag, a log of every request and reply, a clean lint of the package for that unit (panel version equal, panel record unchanged
  unless forced, sizes, kinds, both host copies, checksums), a recorded clean simulator sweep for
  that exact package, exactly one unit attached, and the user typing `WRITE` with the package's
  checksum prefix.

Until points 1 and 2 above are closed, a version with writing switched on also refuses every package that is not wholly the
maker's own.

`hxpkg` refuses panel images with code read protection or a version mismatch, and marks
placeholder records (used for simulator-only packages) as errors for a device.
`open-helixlt-firmware` builds simulator packages only, and takes the panel record from the
owner's own package at build time, never storing it.
