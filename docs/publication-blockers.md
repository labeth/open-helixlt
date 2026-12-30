# Publication blockers

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-PROVENANCE -->

This repository is public since 28 December 2026. Here stands what had to be settled before, and what comes up later. An
entry closes only by the owner's ruling, which is noted here with its date.

## Before anything is installed

**Our image is not installed on any unit until two things are known: which of the two host copies the loader starts,
also when one of them is damaged, and that the way back to the maker's firmware works, shown on that unit.** An update
writes both copies before the new image has started once. If that image does not start, there may be no way back over USB.

## Open

None. Whether a repository is public is the owner's decision (REQ-FAM-006); it is under "Publication" below.

## Closed

- **Publication.** The owner's answer (28 December 2026, in conversation; an AI agent wrote it down): `open-helixlt`,
  `open-helixlt-sim` (renamed `open-helix-sim` on 30 December 2026), `open-helixlt-sdk`, `open-helixlt-sounds` and
  `open-helixlt-firmware` become public. On 30 December 2026 the owner decided that `open-helix-sim` supports both
  Helix LT and HX Stomp, and that `open-sharc-sounds` and `open-sound-studio` become public and take the place of
  `open-helixlt-sounds`, which becomes private. What was reviewed before that stands in
  [contributing](contributing.md#provenance): AI agents read the documents and searched the rest for patterns. No person
  has gone through the whole trees, and nothing here says that the owner did.
- **Origins.** The specifications hold facts that were learnt from the maker's own firmware and update
  package, and tables that are taken over whole because a computer or the unit must find exactly these values
  ([specs/README.md](../specs/README.md)). The owner's answer (28 December 2026, in conversation; an AI agent wrote it down):
  the facts may be public where they say where they came from; where that is not known any more, the text says so.
  Before December 2026 some places here named no origin; they were corrected as far as the origins are known, and an
  earlier private history of this repository exists.
- **Names.** The maker's and the product's name, and the USB texts, stand in the places that
  [owner-review.md](owner-review.md) lists. The owner's answer (28 December 2026, in conversation; an AI agent wrote it down): the names may be used, with the notice that this
  project is not affiliated with the maker nor approved by it.
- **Name and address.** The owner's answer (28 December 2026, in conversation; an AI agent wrote it down): the commits and the copyright notices carry the name "labeth".
- **Real units.** The owner's answer (28 December 2026, in conversation; an AI agent wrote it down): none of our own firmware has ever run on a real unit.
