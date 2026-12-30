# Continuous integration

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-GOVERNANCE -->

Two workflows run on every push to `main` and on pull requests, with `permissions: contents: read`:

| workflow | job | what |
|---|---|---|
| `.github/workflows/model.yml` | `model` | checks out the five repositories that carry engineering models (`open-helix-sim`, `open-sharc-toolchain`, `open-helixlt-sdk`, `open-sharc-sounds`, `open-helixlt-firmware`) beside this one, installs the engineering-model-go tools at the commit the siblings pin, writes the model workspace (`scripts/workspace.sh`) and validates and renders the family model (`scripts/check-model.sh`; engdoc composes the five models and is the gate); runs `enghealth scan` at tier product and `enghealth check` of the change (this repository has no source code the scan scores, so the model's `health` block is empty); the rendered documentation is uploaded as an artifact |
| `.github/workflows/docs.yml` | `markdown` | markdownlint over every Markdown file (`.markdownlint-cli2.yaml`) and `scripts/check-links.py` over every relative link and heading anchor |
| `.github/workflows/docs.yml` | `lint` | `scripts/lint.sh`: typos, shellcheck, ruff and actionlint ([static analysis](static-analysis.md)) |

## Sibling repositories

The `model` job checks the five composed repositories out beside this one, at their newest main. They are public, so it
needs no key and no token, and no job uses a secret, because anyone can open a pull request here. For the same
reason every action of others is named by its commit, with the version beside it, and each tool has a fixed version. The
system of the runners is named with its version too, `ubuntu-24.04`: the C compiler and the C checkers come with it.
