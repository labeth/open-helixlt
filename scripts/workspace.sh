#!/usr/bin/env bash
# Writes the model workspace file the family model composes in, mapping each composed
# repository's model module to its checkout beside this repository (or in DIR).
#
#   scripts/workspace.sh [DIR]      DIR defaults to this repository's parent
#
# Every checkout must exist (CI checks the siblings out first). The file is DIR/open-helixlt.work.yml; point the engine at it with the printed
# line:  export ENGMOD_WORK=DIR/open-helixlt.work.yml
set -euo pipefail
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
dir="$(cd "${1:-$repo/..}" && pwd)"
repos=(open-sharc-toolchain open-helixlt-sim open-helixlt-sdk open-helixlt-sounds open-helixlt-firmware)
for r in "${repos[@]}"; do
  if [[ ! -f "$dir/$r/model/engmod.yml" ]]; then
    echo "workspace: $dir/$r/model/engmod.yml is missing; check $r out beside open-helixlt" >&2
    exit 1
  fi
done
{
  echo 'schemaVersion: 3'
  echo 'replacements:'
  for r in "${repos[@]}"; do
    echo "- module: github.com/labeth/$r/model@v0"
    echo "  path: ./$r/model"
  done
  echo '- module: github.com/labeth/open-helixlt/model@v0'
  echo "  path: ./$(basename "$repo")/model"
} > "$dir/open-helixlt.work.yml"
echo "export ENGMOD_WORK=$dir/open-helixlt.work.yml"
