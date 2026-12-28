# Static analysis

Every repository of the project runs the same static checks in CI and locally through one
command, `scripts/lint.sh`; each code repository explains its own set in its
`docs/static-analysis.md`.

| Check | Tool | Where |
|---|---|---|
| Rust lints | clippy `-D warnings` with a shared `[workspace.lints]` set, for the host and the embedded targets | code repositories |
| Lint ratchet | lints main is not yet clean for, counted per crate (`lint-ratchet.toml`); counts may only fall | code repositories |
| Dependencies | cargo-deny (advisories, licences, bans, sources), cargo-machete (unused) | code repositories |
| Undefined behaviour | Miri on the unsafe code it can run (nightly) | simulator, SDK |
| Fuzzing | cargo-fuzz targets for every parser of outside input, 60 s per target in CI | code repositories |
| C | host build with `-Wall -Wextra -Wconversion -Werror`, clang-tidy, cppcheck, ASan/UBSan test runs (`scripts/c-check.sh`) | SDK, firmware, sounds |
| Coverage | cargo-llvm-cov report per crate (not a gate) | code repositories |
| Spelling | typos (`typos.toml`) | all |
| Scripts | shellcheck, ruff (`ruff.toml`) | all |
| Workflows | actionlint | all |
| Markdown | markdownlint, relative links and anchors (`scripts/check-links.py`) | this repository |

Suppress a finding only at the smallest scope and always with a reason (for Rust,
`#[expect(lint, reason = "...")]`); never silence a whole crate or file to get CI green.
