# Contributing

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-PROVENANCE -->
<!-- TRLC-LINKS: REQ-FAM-002, REQ-FAM-003, REQ-FAM-006 -->
<!-- ENGMODEL-LINKS: IF-FAM-PROVENANCE-RULES, FLOW-FAM-CHANGE, DO-FAM-RULE -->

These rules hold for every repository of the project. Each repository's `CONTRIBUTING.md`
repeats the part that concerns it and adds its own conventions.

## Provenance

The project is written from public documentation and from its own specifications; many facts in these were learnt from
the maker's firmware and update package ([specs/README.md](../specs/README.md)). That rule
protects every repository.

**Sources that may be used**

- Arm: ARMv7-M Architecture Reference Manual, Cortex-M4 and Cortex-M0 technical reference manuals.
- NXP: UM10503 (LPC43xx), UM10562 / UM10470 (LPC40xx / LPC178x), the data sheets, the public SVD
  files.
- Analog Devices: SHARC Processor Programming Reference, ADSP-214xx Hardware Reference, the
  ADSP-21467/21469 data sheet, the loader manual.
- Standards: JEDEC eMMC, USB 2.0, USB Audio 2.0, USB MIDI, USB/IP, ELF, DWARF, ISO C11, MIDI 1.0.
- The specifications in [`specs/`](../specs/README.md), the public owner's manual of the unit,
  papers and public descriptions of algorithms (cite them), and the public documentation of open
  file formats (for example the NAM model format), read for interoperability.

**Never in any repository**

- vendor code, vendor firmware or any part of it (code, data, tables, strings), and vendor tools
  or their output (object files, libraries, headers, linker scripts, run-time sources);
- vendor files, verbatim or transcribed;
- vendor symbol, function and source-file names, internal codenames, and addresses that only the
  vendor firmware defines;
- descriptions of how the code of the vendor firmware is built inside: its loops, polls, threads and caches;
- vendor content: models, impulse responses, presets, parameters, names, artwork; and
  third-party captures or impulse responses;
- test data derived from vendor images.

**What may be published, and how**

- **Facts learnt from the maker's firmware, update package or program** may stand in every repository where the
  text says so. They are given in our own words, as far as our programs need them, and are not verified on a unit
  unless the text says so. The owner decided this on 28 December 2026; until then the rule was public sources only,
  and it was not always kept.
- **Hardware facts** are hardware description, in our own words: register maps, initialisation
  values and sequences, timings, pin maps, key and LED numbering, also when they were learned from
  the vendor firmware. Each is stated as what the hardware needs, with its origin, and marked **UNVERIFIED** until it
  is measured on a unit.
- **Interoperation literals** stay verbatim, kept to what a firmware or a computer must use: the
  update-package format, file and record names, USB IDs and descriptors, the update service and
  message-pipe framing, the panel controller's link, the public MIDI implementation. They are kept
  in reviewed tables (the specs, `open-helixlt-sdk/docs/interop-literals.md`).
- **Every fact on the hardware or a protocol names the kind of its origin** (ADR-FAM-FACT-ORIGINS), beside the
  fact, its table or its section: *public manual* (with the section), *measured on a unit*, *seen in the maker's
  firmware, package or program*, *own choice*, or *origin not known any more*. The last one is allowed, and it
  must be said; nobody guesses an origin. To cite a specification says where a fact is written down, not where it was
  learnt, and the cited section has to hold it. Private files, addresses and copied code are not named or quoted.
- The **simulator models hardware**. It runs whatever firmware the user supplies (an update package
  they own, or their own build), the way QEMU or MAME do; it never ships or requires vendor files.
  Checks that run vendor firmware live outside every repository, so others cannot repeat them; a fact
  learnt there names that origin.
- Every encoding or behaviour in code cites its manual and section in a comment
  (`// PGR 10-12`, `// UM10503 §20.6.4`). Unknown behaviour is reported loudly (`unimpl!`), never
  guessed; ambiguities go to the repository's `docs/open-questions.md` with the page.
- Specifications describe the hardware and its interfaces in our own words. Code is written from
  the specifications. A contribution states that it was written from them.

**Before every push**, the repository is scanned for vendor names, vendor strings, vendor
source-file names and vendor code addresses; a hit blocks the push until it is removed. A
provenance review of the whole tree and its history belongs before a repository becomes public (REQ-FAM-006). What was
done so far is less: an AI agent that had not worked on these repositories read their documents, and searched the rest
for patterns, on 28 December 2026. It did not read all the code. No person has reviewed them.

## Licences

Every repository of the family is GPL-3.0-or-later (ADR-FAM-ONE-LICENCE). They may use anything
GPL-3-compatible: GPL-3.0, GPL-2.0-or-later, LGPL, MIT, BSD, Apache-2.0 (with or without LLVM
exception), MPL-2.0, ISC, zlib, Unicode, CC0; AGPL-3.0 only by decision.

- Two own parts are MIT: the run-time parts of `open-sharc-toolchain` that are linked into every
  program it builds, and the crate `sim-core` of `open-sharc-sim`. They take only permissive code.
- Not usable anywhere: GPL-2.0-only code, non-free licences, "free for personal use" content.
- Every dependency or imported piece is recorded in the repository's `docs/third-party.md` (name,
  version, licence, origin, files, why), with its copyright notices kept. `cargo deny` checks the
  licences in CI.
- Content formats and sound modules carry the licence of what they hold; no repository bundles
  third-party content.

## Conventions

- Rust stable, `cargo fmt`, `cargo clippy -D warnings`, `cargo test` green at every step.
- No `unsafe` outside clearly marked hot paths with a safety comment.
- Every architectural choice with a reasonable alternative is a decision in the repository's
  `model/decisions.yml`. Requirements, architecture and risks are in its engineering model; code
  carries `ENGMODEL-OWNER-UNIT` and `TRLC-LINKS` markers.
- Comments and documentation hold durable reasons, not progress notes or dates.
- Behaviour changes are deliberate and tested; moves between repositories change no behaviour.
- A test is written from the requirement and proven once by a fault: [writing tests](writing-tests.md) says what ours
  tend to miss.

## What the state of a requirement says

- `approved`: ready to be built. For most an AI agent approved it, and its notes say so with "AI approved". Where
  the project owner approved it, the notes say that, with the date.
- `implemented`: built, but no test shows all that it says.
- `verified`: a test shows it, in the simulator or on a computer. Never: on a real unit.

A decision, a risk or a threat that the owner accepted names the owner in its record.

## Where a change goes

- How a chip behaves → the simulator crate for that chip, citing its manual.
- How the board is wired → the specs first, then the simulator's `board` and the SDK's
  `helixlt-bsp`, which must agree.
- An instruction encoding → `open-sharc-toolchain/sharc-isa`, which the simulator shares.
- A spec change → this repository, after its own provenance check, with every repository that
  implements the changed section told.

## Branches and merging

- Work on a branch of your own, in a checkout beside those of the sibling repositories: the path
  dependencies are `../open-…` ([getting started](getting-started.md)).
- Bring your branch up to date with `main` often. A conflict in a part you do not own means that
  you touched what you do not own: undo it and tell the owner of that part.
- Shared files (a workspace `Cargo.toml`, `sim-core`, `docs/open-questions.md`): keep changes small
  and merge them at once.
- `main` takes only what is merged with the present `main` and has passed the repository's complete
  checks in that state. Nothing is ever forced into `main`.
