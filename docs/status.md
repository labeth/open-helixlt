# Status

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-GOVERNANCE -->
<!-- TRLC-LINKS: REQ-FAM-004 -->

**Nothing here counts as tested on a real unit.** Our records name no firmware or sound of this project that was loaded
onto one. For one command to a real unit they do not say which program sent it. The firmware, the sounds and the studio have been
tested in a simulator only; the update tool is not proven on real units. No figure for loudness, time or load is
from a real unit. Nobody has judged the sounds by ear yet.

**Do not load the firmware onto a unit.** Two outputs that work against each other can damage it. The pins that the host
and the DSPs drive are compared with lists in the simulator, and pins that we only guessed stay inputs. But for most pins
on these lists it is not recorded where the knowledge comes from, and none has been measured. What has to be settled first
is in [safety](safety.md#before-anything-of-ours-is-loaded).

| Part | What works in the simulator | What is missing |
|---|---|---|
| Specifications (`specs`) | Checked against the files of an update package of version 3.80.0, and implemented from their text alone | Every fact about the hardware is unverified, except what [spec 08](../specs/08-usb.md) marks as recorded, and for many the origin is not recorded (`specs/README.md`). The first question for safety: which copy of the host's firmware the loader starts |
| `open-helix-sim` | Both Helix LT (two DSPs) and HX Stomp (one DSP): Cortex-M cores, DSPs, panel controller, storage, display, sound, USB | A comparison with either real unit |
| `open-sharc-toolchain` | Assembler, linker, C compiler and run-time; builds the engine and every sound | See its own release notes |
| `open-helixlt-sdk` | Register access, drivers, templates, building and checking of update packages, the update tool with power cuts at every step | A proof on real units. What was seen on one unit stands in [spec 08 §7](../specs/08-usb.md#7-update-service) |
| `open-helixlt-firmware` | Both DSPs with up to a full chain of sounds; sounds loaded over USB and changed while it plays; presets, footswitches, MIDI, USB drive, update mode | The panel controller keeps the maker's firmware. Headphones, S/PDIF and USB sound stay off until their pins are measured. The guard that turns down, cuts or switches off what is too loud is shown in the simulator only: how loud a unit is at its jacks is not known |
| `open-sharc-sounds` | 234 sounds. Each is built as a module, and its load and size are measured on the simulated DSP. How it sounds is tested on the PC | Every sound is also played on the simulated DSP and compared with the PC. Of the 189 effects, amplifiers and cabinets, 184 are the same within the limits that were set before. Five are not: Lofi Reverb (52 dB below its sound, allowed 60), Buzz Distortion and Lamp Phaser (77 and 76 dB below, allowed 80), Stage Phaser and Chord Shifter (within the limit, but the difference grows). Built on the PC with other rounding, each of them also differs from itself. That is enough to explain the difference; a fault of the compiler is not excluded. The difference of Chord Shifter goes on growing: the phase of its tones drifts, while their level stays the same over 5 minutes on the PC. Guitar to MIDI is experimental: it does not reach all of its targets. A string that is stopped 12 ms after a hammer-on can still give a short wrong note, in 2 of 36 pairs of string and fret (it was 6 before the mend of 1 January 2027); a hammer-on that rings on can lose its note, in 1 of 20 simulated strings. The Filter Pluck clicks a little when a soft note takes the voice of a loud one: 7.0 dB in one of 16 moments, where 6 dB is allowed. Funk Strings clicks softly when one of its highest keys is let go: 54 dB below its stroke at key 93, 43 at 96, 35 at 100 and 33 at 108, measured on the PC as the largest jump in the slope of the signal |
| `open-sound-studio` | Browse, change and make sounds in Faust or C, manage the unit's library, presets and update with a simulated unit, and build a temporary HX Stomp RAM run | No real unit is known to have been connected to it (nor any real HX Stomp). The programs for Windows and macOS have not been built yet |

## Known limits of the firmware

**Our image is not installed on any unit until two things are known: which of the two host copies the loader starts,
also when one of them is damaged, and that the way back to the maker's firmware works, shown on that unit.** An update
writes both copies before the new image has started once. If that image does not start, there may be no way back over USB.

What matters most on real hardware stands in [safety](safety.md#before-anything-of-ours-is-loaded), point 6. Besides:

- The checker that looks for accesses outside a sound's memory has more than twenty known faults. Its verdict is no proof,
  and for the present engine it comes to none at all: it stops at its limit of steps. In the link code of the DSP
  (`ohl.c` of the SDK) it cannot follow 12 new places. Two readers went through them by hand and found every access inside;
  that is not proven. What stands in for it, on the PC and on the firmware commit below: the engine's fuzzer, with sanitizers for memory and undefined behaviour, ran 500 s over the loader, the resource store, the graph, the
  message queue and the host link, without a find; put back on purpose, an old fault was found from each of three seeds. The 23
  tests with hostile messages and sounds passed. The short form of all engine tests, 256, ran under the same sanitizers,
  without a find.
  None of them covers the converter, link and SPI drivers, the assembly and the kernels of the neural amplifier.
- How the converters expect the first bit of each word is not known. The engine sends and takes it one bit clock after the
  frame sync. If the real converters expect that, the level is right. If they expect it with the frame sync, every sound comes
  out 6 dB too soft, the guitar comes in 6 dB too loud, and a guitar signal above half of full scale is wrong and sounds
  broken. For the outputs this errs on the soft side: with the other choice, a wrong guess would double what is sent, and turn
  loud passages into noise at full scale. The question "Which clock edge, frame polarity and frame delay" below decides it.
- A DSP can be nearly full. When a snapshot switches the trails of all its eight sounds while 40 controls of each sound
  move, the longest block, the longest wait and the margin add up to 291,128 cycles; a block has 300,000. In 24 runs of these
  scenes in the simulator no block was late. A sound waited up to 16 blocks for its work between the blocks, which is the
  limit, and a DSP sent no report for up to 35 ms (limit 40). Measured on 27 December 2026 on the engine of the commits below.
- When a new preset is loaded, the simulated unit can miss two blocks of sound (about 1.3 ms) at the moment of changing over.
  It falls where the sound is faded out, so probably nothing is heard; not measured. Seen with 4 of the 36 presets
  of the library: Two Guitars, Modern Low Tuning, Octave Fuzz and Slide Lead.
- The reverb with a response of your own (`irverb`) is 244 cycles under its limit of 66,000. Every change of the compiler, the
  engine or this sound has to be measured with it first.
- A DSP plays at most five impulse responses, and each counts with 13,300 cycles. The filter unit and the processor share
  memory, and the processor waits when both want the same block. The simulator counts this wait; how long it is on a real
  DSP is not known.
- A storage card that hangs can make the sound fade out for a moment. The host then waits 1.1 s for the card, and the DSPs fade to
  silence when the host stands still for 1 s: a gap of about 0.1 s, at worst 1.4 s, and at most once in 5 s while something waits
  to be saved. This is worked out from the code and one measured wait; no scene with sound has shown it. With one or
  two blocks that the card leaves out the host waits 0.33 or 0.66 s, and the sound plays on by the same rule.
- Open for the update mode of the normal firmware: `read_data` in `host/fw/m4/src/update.rs` reads each block only once. When the
  content of a data record is checked, one block that the card leaves out ends in a refusal, and the update has to be tried
  again. By the code nothing wrong is written. The rescue image does not have this: its service and the SDK's
  `finish_partition` read up to three times. The proof that the card is addressed as expected reads each header once in both;
  three good ones are enough there, so that matters only when few are good.
- An effect that became louder by itself and then stays at one level is not taken out, because by its level alone it looks
  like an amplifier that is meant to be loud. The guard holds the outputs at 95 % of full scale for as long as it goes on.
  What protects today is that full level is locked in the code: the outputs are 42 dB lower. The lock stays until a rule
  against this is built and measured (ADR-FW-LOUD-AFTER-PLAYING of the firmware, proposed).
- When the host hangs while its memory is set up, the watchdog starts it again, after about 5.5 s, but this is not counted.
  If it hangs there each time, it starts again and again and never reaches the update mode by itself.
- No mute of the outputs is known that the firmware could close. When a DSP stops, the silence rests on its reset alone.
  What the outputs of a real unit do then has to be measured with nothing connected to them.
- The send outputs and the digital outputs are silent. The computer hears only the dry guitar over USB, and the guard of
  the outputs does not cover it.

- A watchdog that the loader leaves on can keep the normal firmware from starting (read in the code, not run). The entry in
  `host/fw/m4/src/start.rs` feeds at once and `Wwdt::start` (SDK) feeds again, but neither opens WINDOW: a feed above the
  loader's window resets the chip, and so at each start. `Wwdt::start` also writes the time without looking at WDPROTECT,
  although `docs/failed-starts.md` says that a protected watchdog is only fed; that write can reset the chip too (UM10503
  §37.7.2). The rescue image leaves such a watchdog alone. No loader is known to do either; the entry block of
  `ohfw-diag` shows it on a unit (`wwdt_mod`, `wwdt_tc`, `wwdt_window`).

## What only the unit can answer

Each question stands with the place in the code that changes with the answer. H, W and S are the numbers in
`docs/unknown-on-a-unit.md` of `open-helixlt-sdk`, where it says what goes wrong and how to find out. Files without another
name are in `open-helixlt-firmware`. Until there is an answer, the code does what the last column says.

| Question | Where the answer goes | Until then |
|---|---|---|
| Which host copy does the loader start, also when one is damaged (W1)? | the order of writing: `write_order` in `hxupdate/src/client.rs` (SDK), `host/crates/ohfw-update/src/service.rs` | nothing of ours is installed |
| Does the way back to the maker's firmware work (W3 to W6, W11)? | the same two, and `host/fw/m4/src/rescue.rs` | the same |
| Does the loader leave a watchdog on, with a window, a protected time or its reset? | `leaves_watchdog` in `host/crates/ohfw-rescue/src/policy.rs` (rescue image); `host/fw/m4/src/start.rs` and `Wwdt::start` (SDK) | the rescue image leaves it alone; the normal firmware feeds it |
| Is each pin that we drive an output of that chip (H3, H5, H10)? | `docs/driven-pins.txt` and `crates/helixlt-bsp/src/pins.rs` (SDK), `host/pins.txt`, `dsp/board/pins.txt` | driven as the lists say; for most the origin is not recorded |
| Are the guessed pins of the DSPs free (H4, S4)? | from `dsp/board/pins-guess.txt` to `dsp/board/pins.txt`; then `DRIVEN` in `host/crates/ohfw-app/src/engine/pins.rs` | they are inputs: no headphones, S/PDIF or USB sound |
| What is P1_4 of the host, high from the start (H6)? | `BOOT_HIGH_OUT` in `pins.rs` (SDK) | driven high |
| Which clock edge, frame polarity and frame delay do the converters use (H1, H2)? | the port set-up in `dsp/engine/hw_main.c` (`SPCTL1`, `SPMCTL1`), `AUDIO_MFD_TX` and `AUDIO_MFD_RX` in `dsp/engine/board_dsp.h` | assumed, one bit late: right, or every sound 6 dB too soft and the guitar input 6 dB too loud, wrong above half of full scale. The outputs are 42 dB lower |
| How loud are the jacks at full scale, and does a constant level reach them (H8)? | `FULL_LEVEL_IS_LOCKED` in `host/crates/ohfw-app/src/engine/mod.rs`, which also needs the rule against effects that stay loud | full level is locked |
| Can the outputs be muted, and what do they do while a DSP is in reset (H7)? | no place yet: a pin for it would be new in `pins.rs` (SDK) and be set where `host/fw/m4/src/dsp.rs` holds and starts the DSPs | the reset of the DSP alone |
| Which slot is which jack (S1, S7, S8)? | the slots in `docs/dsp-io.md`, the pins `AUDIO_PIN_*` in `dsp/engine/board_dsp.h` | assumed; the sends and digital outputs are silent |
| Is the DSPs' crystal 25 MHz (H11), and the sample rate 48 kHz (S5)? | `BOARD_CLKIN_HZ` and `BOARD_PLLM` in `dsp/engine/board_dsp.h` | assumed |
| Which DDR2 memory do the DSPs have, and how much (H12)? | `dsp/board/ddr2.ext`, the arenas in `dsp/engine/board_dsp.h` | values of a test, at least 32 MiB |
| Which link ports join the DSPs (S2)? | `LINK_TX_*` and `LINK_RX_*` in `dsp/engine/board_dsp.h` | port 1 to port 0 |
| Does a reset of the core stop the watchdog (W13), and do the backup registers outlast a reset, unused by others (W12)? | `host/fw/m4/src/start.rs` (`REGISTERS`, the times), `host/crates/ohfw-update/src/starts.rs`, `chip_reset` in `lpc43xx-hal` (SDK) | taken from the chip's manual |
| How does the display get its power (H13)? | `LCD_POWER_OFF` in `pins.rs` (SDK), `host/fw/m4/src/display.rs` | on when the pin is low |
| Do the contacts of the EXT AMP jack close when their pins are high (H9)? | `host/fw/m4/src/pass.rs` | assumed |
| Which input is the pedal and which the volume knob (S3)? | nothing to change: the player shows it to the unit | no input moves anything |

## Known faults of Sound Studio

- A sound that is imported while the library is still loading is missing from the list until the page is loaded
  again. It is stored.
- Text in Create that is not saved is lost when the page is loaded again and the library takes longer than about half
  a second. Save before you reload.
- When the page starts slowly, the player's own sounds and presets are missing in the first moments, and the practice
  unit can take the place of a unit that is still being connected.
- With two windows open, one can overwrite what was typed or named in the other.

## The records

`approved` on a requirement means ready to be built. For most it was an AI agent that approved it; its notes say who
([contributing](contributing.md#what-the-state-of-a-requirement-says)). On 28 December 2026 the project owner approved nineteen
that were still open: nine of the sounds and ten of the SDK. One of them is not met yet: that every preset sounds the same on
the simulated unit as on the computer (REQ-SND-143).

## Which commits belong together

These commits of the main branches fit together (historical baseline from 27 December 2026, before `open-helixlt-sim`
was renamed `open-helix-sim` and before `open-helixlt-sounds` became private and was replaced by `open-sharc-sounds` and
`open-sound-studio`):

| Repository | Commit |
|---|---|
| `open-helixlt-sdk` | the first public commit |
| `open-helixlt-sim` (now `open-helix-sim`) | the first public commit |
| `open-helixlt-firmware` | the first public commit |
| `open-helixlt-sounds` (now private; replaced by `open-sharc-sounds` and `open-sound-studio`) | the first public commit |

What the SDK and the simulator got on their main branches after these commits is not in this state and was not run with it.

In the firmware, the SDK and the simulator, most of all in the newer programs for the update, the first load and the rescue, 299
places miss our own limits for the quality of code. The project owner accepted on 28 December 2026 that they are listed openly as
debt; `docs/ci.md` of each has the figures. None may be added.

## Tests

The runs below used the commits above or, where the table says so, earlier ones of the firmware. Between those and the
commit above only tests, test programs and records changed: the images of the host and the DSPs are the same, byte for byte.

| Test | Firmware | Result |
|---|---|---|
| fast tests of the host's firmware: 1,058 | an earlier state | all passed |
| 55 starts that hang at one place each | an earlier state | all passed: the unit starts again, or waits in its update mode |
| restoring, backing up and the update, also with the power cut in between: 13 runs | an earlier state | all passed |
| 68 scenes on the simulated unit | 66 on an earlier state, two on the first public commit | all passed. The 66 ran with 20 sounds and presets on the unit's drive, the two with 24. The scene `panel` was left out: it needs a firmware for the panel, which does not exist yet |
| all 24 test files of the DSP engine | the first public commit | all passed |
| an effect that grows louder by itself, with the switch that says it holds a sound and without | an earlier state, with a test sound added | the one without was taken out about 17.5 s after it began to play, the one with it stayed |

What the last test does not show: the four sounds of the library that have this switch played in it, but they stay too quiet for
the guard to count them, so they would have stayed without the switch, too. That the switch is what counts was shown with
a sound made for the test. The level of each sound inside the chain was not recorded, only the output.

In the sounds and Sound Studio (on an earlier state, or another commit where it says so). The library and the crates are the
same there as in the commit above; what differs are Sound Studio and records:

| Test | Result |
|---|---|
| every sound of the library, in eight parts, on an earlier state | red: what was mended since (the clicks of five instruments, tests that took their own fixtures for sounds, two stale checks of a text), and what stands below |
| the seven instruments changed since, kits, pianos and guitar to MIDI again | passed but for the two sounds below |
| each effect on the simulated DSP against the PC | 184 of 189 passed |
| the page: 592 browser tests in Chromium, on the commit above | all passed |
| the page: 2,261 unit tests, on an earlier state | 2,258 passed. The other three, on amplifier models, did not reckon with the one bit of the converters; mended, they pass on the commit above |
| the native program on Linux, on an earlier state; one text of it changed since | builds, its 9 tests passed. In its window a sound was made, built, put on the simulated unit and heard; the update of the simulated unit went through, also with the power cut in the middle |
| the fuzzer of the crates, five targets | no find |

All results of the DSPs above come from the simulator at the commit above, the first of its repository, which the firmware
pins. Its model of the DSPs lacks 23 corrections; the `docs/open-questions.md` of that first commit lists them by kind. That simulator
was compared with itself plus these corrections: the 256 tests of the engine have the same results, the measuring programs of the engine
give the same 188 recordings, and ten scenes with both DSPs give the same recordings too, byte for byte. The other scenes were not
compared in this way.

The second commit of the simulator has the corrections, and other changes. Its own 1300 tests pass, and two runs of the firmware on it:
the smoke test, and the scenes `dsp-cut` and `dsp-cut-reboot`, in which the power fails while the unit plays. Their recordings are not
the same byte for byte as on the first commit: they are some milliseconds longer or shorter, and the sound has the same level.

Red at this state, by name:

- `test_on_dsp`: the five effects named in the table on top.
- `filterpluck`: a click of 7.0 dB where 6 is allowed.
- The 36 presets of the library, played on both simulated DSPs: 28 sound as on the computer. Four miss two blocks when they are
  loaded, and in six a snapshot is louder, softer or of another tone than allowed; a large part of that is what sounded before it.
- `test_a_ringing_note_is_no_gap_before_a_stopped_hammer_on` allows two of its 36 pairs: the short wrong note of guitar to MIDI.
- `module_check` and `guard_check` of the firmware and four of five parts of `times_check`: they do not reckon with the one bit of
  the converters. At the right level they pass.
- The fifth part of `times_check`: once in 437 blocks a piece of idle work waited for the next block, though by the test's reckoning
  it would have fitted, by 174 of 300,000 cycles.
- `switch_check`: a change of sounds is silent for at most 14.1 ms (20 allowed), and no block was late. But in the two largest
  scenes only 2 and 3 of 24 blocks were to spare when the new sounds were ready; our own margin is 6. Whether a preset exists
  that is heavier than these scenes is not known.
- `det_check`: the sound must not depend on how long the DSPs work. With an engine that is slowed down on purpose it is the same, bit for
  bit. The second engine of this check, built with another setting of the compiler, does not fit into its memory and did not run.
- The host's fuzz target `reports`: it does not know that the list of the allowed sounds is written, too. With that added, it ran 600 s without a find.
- The memory checker, as said above, and the places in the code named above.

Besides:

- All 36 rigs load and play in the unit's code. 35 of them use at most 71 % of a DSP; `organ` may use up to 90 %.
- The page has not been tested in Firefox and WebKit on this commit.

On GitHub the same tests are new: until the first complete green run there, a red one can be a fault of the workflow.

Two things those complete tests do not cover:

- The native app of Sound Studio on Windows and macOS, and its installers on any system: none of them has been tried.
- Before a complete run a program checks that each step of the workflows is done by it or named with a reason. It does
  not compare the settings that a step gives its script with ours.

## Next

1. The points above, and practising songs and building sounds from blocks in Sound Studio.
2. What has to be settled [before anything of ours is loaded](safety.md#before-anything-of-ours-is-loaded), and the
   [stages of a first load](safety.md#the-staged-first-load): a backup and a way back that needs no firmware,
   and then the facts about the hardware that only a unit settles.

Whether anything is ever loaded onto a unit is its owner's decision.
