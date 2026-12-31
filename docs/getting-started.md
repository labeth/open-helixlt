# Getting started

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-REPOSITORIES -->
<!-- TRLC-LINKS: REQ-FAM-001, REQ-FAM-004 -->

Developer set-up for every repository of the project, on a Linux PC. Nothing here touches a unit.

## 1. Tools

| tool | for | how |
|---|---|---|
| Rust stable (CI pins 1.94.0) | everything | `rustup` |
| Arm targets | host M4F, host M0, panel | `rustup target add thumbv7em-none-eabihf thumbv6m-none-eabi thumbv7m-none-eabi thumbv7em-none-eabi` |
| WebAssembly target | the lint of the screens, which the studio also shows | `rustup target add wasm32-unknown-unknown` |
| `rustfmt`, `clippy` | the checks CI runs | `rustup component add rustfmt clippy` |
| `cargo-deny` | licence checks | `cargo install cargo-deny` |
| `cmake`, `make`, a C++ compiler | building Faust, which the sounds need (§2) | your distribution |
| Node.js ≥ 22.13 | Sound Studio | your distribution |
| Go ≥ 1.25 | the engineering-model tools (optional) | your distribution |
| `gdb-multiarch` | debugging firmware in the simulator (optional) | your distribution |
| `usbip` tools | the simulated unit on your PC's USB stack (optional) | your distribution; `vhci-hcd` kernel module |

The SHARC DSPs need no external compiler: `open-sharc-toolchain` is the toolchain.

| core | Rust target |
|---|---|
| host Cortex-M4F (LPC4350) | `thumbv7em-none-eabihf` |
| host Cortex-M0 (LPC4350 M0APP) | `thumbv6m-none-eabi` |
| panel, LPC177x/8x (Cortex-M3) | `thumbv7m-none-eabi` |
| panel, LPC407x/8x (Cortex-M4) | `thumbv7em-none-eabi` |

## 2. Check out the repositories side by side

The repositories depend on each other through relative paths (`../open-…`), so check them out in
one directory:

```sh
mkdir -p ~/ws && cd ~/ws
for r in open-helixlt open-helix-sim open-sharc-toolchain open-sharc-sim open-helixlt-sdk \
         open-sharc-sounds open-sound-studio open-helixlt-firmware; do
  git clone https://github.com/labeth/$r.git
done
# the states of the others with which the firmware was tested; leave this out to work on the newest ones
while read -r pin repo; do
  git -C "$repo" checkout -q "$(cat "open-helixlt-firmware/$pin")"
done <<'E'
host/SDK_PIN open-helixlt-sdk
dsp/SIM_PIN open-helix-sim
dsp/TOOLCHAIN_PIN open-sharc-toolchain
dsp/SHARC_SIM_PIN open-sharc-sim
E
```

Then make the processor's register code once, in the SDK. It is made from the chip maker's files, which the script fetches
and checks; the repository does not distribute it:

```sh
open-helixlt-sdk/scripts/registers.sh
```

The sounds are written in Faust and C, and the tests of `open-sharc-sounds` need the Faust compiler with this project's back end.
This script fetches its source and builds it into the toolchain's `target/`, where the tests find it:

```sh
open-sharc-toolchain/tools/faust-sir/build.sh
```

## 3. Build and test each repository

Each code repository except `open-helixlt-firmware` and `open-sound-studio` has a Cargo workspace in its root, and in each of
them these are the checks that CI runs. `open-helixlt-firmware` has no workspace in its root: there they run in `policy/`,
`host/` and `dsp/`, in `dsp/` with `--release`. `open-sound-studio` is a Node/Vite repository (`npm run check`) with Cargo
crates in `bridge/`, `screen/`, `convert/`, `builder/`, `unit/` and `src-tauri/`.

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

| repository | build | notes |
|---|---|---|
| `open-sharc-toolchain` | `cargo build --release` | `sharc-as`, `sharc-ld`, `sharc-ldr`, `sharc-cc` and the binary utilities |
| `open-helix-sim` | `cargo build --release` | the `helixlt-sim` command line (§4), simulating both Helix LT and HX Stomp |
| `open-helixlt-sdk` | `cargo xtask build` | builds the host, panel and DSP templates; `cargo xtask run` runs them in the simulator |
| `open-sharc-sounds` | `cargo build --release` | `soundc`, `soundconv`; `sound-bench` runs blocks in the simulated DSP |
| `open-sound-studio` | `./start.sh` | builds the WebAssembly helpers and serves Sound Studio on loopback (`./start.sh native` for the desktop app) |
| `open-helixlt-firmware` | `cd host && cargo run -p ohfw-xtask -- build` | `package` builds a simulator package, `run` runs it, `simtest` runs the scripted scenarios |

Keep builds of different repositories apart with `CARGO_TARGET_DIR` if you work in worktrees
([contributing](contributing.md#branches-and-merging)).

## 4. Run the simulator

`helixlt-sim` (`cargo run --release -p helixlt-sim -- …` in `open-helix-sim`):

```sh
helixlt-sim info PACKAGE.hxf                  # list the records of an update package
helixlt-sim mkemmc PACKAGE.hxf -o emmc.img    # factory eMMC image from a package (spec 09)
helixlt-sim run [--package X.hxf | --emmc emmc.img] [--host host.elf] [--m0 m0.elf] \
                [--panel panel.bin] [--dsp both.ldr | --dsp1 a.ldr --dsp2 b.ldr] \
                [--time 2s | --forever] [--inputs script.txt] [-v]
```

| you have | use |
|---|---|
| an update package you own | `--package X.hxf`, or `mkemmc` once and then `--emmc` (copy-on-write: the image file is never modified) |
| your own host image | `--host host.elf` (or a spec 02 image), `--m0 m0.elf` |
| your own DSP code | `--dsp both.ldr`, or one stream per DSP; the host boots them over SPI, as on the unit |
| your own panel firmware | `--panel panel.bin` |

Inputs and outputs:

- `--inputs script.txt` drives footswitches, pedals, panel switches, encoders and touch at
  simulated times; `--lcd-png shot.png` writes the screen.
- `--audio-in guitar=in.wav` feeds an input; `--audio-out main=out.wav` records an output.
- `--usbip 127.0.0.1:3240` exposes the simulated USB device; on the PC,
  `usbip attach -r localhost -b 1-1` binds it to your own drivers (audio, MIDI, the editor).
- `--gdb m4=3333,m0=3334` starts GDB stubs; `gdb-multiarch`, `target remote :3333`. When one core
  stops, the whole board stops.
- `-v` prints every hardware access the simulator does not model. A run with none is part of
  validating a firmware ([safety](safety.md)).

The full guide is `open-helix-sim/docs/user-guide.md` (and `open-helix-sim/docs/stomp-sim.md` for HX Stomp).

## 5. The engineering models (optional)

Each repository validates its model with `model/generate.sh`; the family model here with
`scripts/check-model.sh`. Both need the engineering-model-go tools at the commit CI pins:

```sh
for c in engdoc engview engtrace enghealth; do
  go install github.com/labeth/engineering-model-go/cmd/$c@00d3f0ed0e1ac890475ecf0a38b512ed662c35fb
done
```

and a workspace file next to the checkouts that maps each model to its checkout
(`open-helixlt.work.yml`; `scripts/workspace.sh` in this repository writes one).
