#!/usr/bin/env bash
# Validates the family model and renders its documentation into OUT (default model/generated,
# which is not committed: it depends on the composed repositories' current models).
#
# Needs the engineering-model-go tools (engdoc, engview, engtrace; the version is EMG_COMMIT in
# .github/workflows/model.yml) on PATH or in ~/.local/bin, and a workspace file naming the composed checkouts:
# ENGMOD_WORK, or one found above this repository (scripts/workspace.sh writes one). engdoc exits non-zero on any
# error; warnings pass.
set -euo pipefail
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PATH="$PATH:$HOME/.local/bin"   # CLIs already on PATH (CI: go install) come first
out="${1:-$repo/model/generated}"
mkdir -p "$out"; out="$(cd "$out" && pwd)"
cd "$repo/model"
# The code root is the repository: its documents carry the ENGMODEL-OWNER-UNIT, TRLC-LINKS and ENGMODEL-LINKS markers
# that implement the family requirements and name its interfaces.
engdoc --model engmod.yml --code-root "$repo" --out "$out/ARCHITECTURE.adoc" --decisions-out "$out/DECISIONS.adoc"
engtrace --model engmod.yml --code-root "$repo" --format csv --out "$out/TRACE-MATRIX.csv"
rm -rf "$out/views"
engview --model engmod.yml --out-dir "$out/views"
echo "model OK; generated into $out"
