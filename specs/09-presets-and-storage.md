# 09 — Presets and storage

The on-board storage (an eMMC device), its sector map, the slot file system used for user data,
and the formats of presets, snapshots, setlists, global settings and the IR table. The factory
records 10–14 of the update package (spec 01) are images of these stores. Nothing here has been
checked on a unit: every fact is **UNVERIFIED** unless it is a property of the 3.80.0 package files
themselves (marked *file*).

---

## 1. Storage medium

| property | value |
|---|---|
| Device | eMMC on the host MCU's SD/MMC controller (registers at `0x40004000`), 8-bit data bus |
| Sector | 512 bytes; all addresses below are sector numbers (LBA) |
| Capacity | at least `0x3B7607` sectors (≈ 1.86 GiB) are used; actual size UNVERIFIED (≥ 2 GiB by the addressing rule of step 4) |
| Partition table | none: sector 0 is the first image header (§2). The map of §2 is fixed |

Card bring-up (JEDEC MMC):

1. Identification clock 400 kHz (SD/MMC CLKDIV = 255; card clock = BASE_SDIO_CLK / (2 × CLKDIV)
   = 204 MHz / 510); CMD0; CMD1 until the card is no longer busy.
2. CMD2, CMD3 (relative address 1), CMD9 (CSD), CMD7 (select).
3. CMD8 reads the 512-byte EXT_CSD; if EXT_CSD_REV ≥ 2, capacity = EXT_CSD `SEC_COUNT`.
   Addressing: the map below is in sectors. A sector-addressed card takes the LBA as the argument
   of CMD17/18/24/25; a byte-addressed card (≤ 2 GiB) takes LBA × 512. An implementation must
   follow the card (OCR access-mode bits, JEDEC).
4. CMD6 `0x03B90100` (HS_TIMING = 1), CMD6 `0x03B70200` (BUS_WIDTH = 8 bit), then set the
   controller to 8-bit mode and raise the clock to 51 MHz (CLKDIV = 2: 204 MHz / 4; only above
   26 MHz is HS timing needed).
5. Block length 512.

Requirement on the medium (also for a replacement or emulated eMMC that must work with the stock
host firmware): sector-addressed, with at least 2 GiB, and `SEC_COUNT` modulo 2²³ at least 2²²
(UNVERIFIED). Cards from 2 GiB up to just under 4 GiB meet it; a card of exactly 4 or 8 GiB
does not. An open firmware must follow the card's
OCR instead.

## 2. Sector map

### 2.1 Firmware image partitions

Each package record (spec 01 §5) has a fixed partition: one header sector followed by a data area.

| record | header | data | capacity (sectors) |
|---|---|---|---|
| 0 | `0x000000` | `0x000001` | `0x4001` |
| 1 | `0x004003` | `0x004004` | `0x4001` |
| 2 | `0x008006` | `0x008007` | `0x0400` |
| 3 | `0x008809` | `0x00880A` | `0x0080` |
| 4 | `0x00890C` | `0x00890D` | `0x0800` |
| 5 | `0x00910F` | `0x009110` | `0x7BF8` |
| 8 | `0x0130E8` | `0x0130E9` | `0x0080` |
| 9 | `0x01327B` | `0x01327C` | `0x6000` |
| 6 | `0x01CFBC` | `0x01CFBD` | `0x0020` |
| 7 | `0x01CFFD` | `0x01CFFE` | `0x0040` |
| 10 | `0x11F5C8` | `0x11F5C9` | `0x1202` |
| 13 | `0x1207CB` | `0x1207CC` | `0x00A0` |
| 12 | `0x12086C` | `0x12086D` | `0x00A0` |
| 11 | `0x12090C` | `0x12090D` | `0x80400` |
| 14 | `0x1A134D` | `0x1A134E` | `0x80400` |
| 15 | `0x2A3C06` | `0x2A3C07` | `0x113A00` |

(Two listed capacities reach into the next area: the data area of record 12 reaches sector
`0x12090C`, the header of record 11, and the data area of record 14 reaches `0x22174D`, four
sectors into auxiliary volume A at `0x22174A`. The records themselves are 55 and 0x2ACD sectors
long, so nothing collides. An implementation should keep the map as given and must not write an
image longer than the space before the next area.)

Sectors `0x01927C–0x01B27B`, in the unused gap after record 9's capacity, must hold nothing
else: a unit may read up to 0x8000 sectors (16 MiB) from record 9's data sector (UNVERIFIED).

Header sector, first 16 bytes, little-endian u32 (the same four values as package record header
offsets `0x24..0x33`, spec 01 §4):

| offset | field |
|---|---|
| 0x0 | magic `0x56112603` |
| 0x4 | firmware version (e.g. `0x03800000` for 3.80.0) |
| 0x8 | image CRC-32 (spec 01 §6) |
| 0xC | image size in bytes |

The data area holds the image in its little-endian (word-swapped) form, starting at the data
sector. A partition is valid when the magic matches, `size != 0` and `size <= capacity × 512`.
At start-up a firmware must check all 16 partitions; if any is invalid or the version fields
differ from partition 0's, it must not run the system and must enter update mode (accept a new
package over USB, spec 08 §7). The stock host firmware behaves this way, and an open firmware
must too, so that the unit should stay recoverable over USB. The check uses the header fields only: neither the start-up check
nor the update service checks the image CRC. There is no staging area: an update rewrites each
partition in place, header last. What the unit guarantees after an interruption at any point is
in spec 08 §7.8.

### 2.2 User-data volumes

| volume | first sector | sectors | sectors per slot | slots | content |
|---|---|---|---|---|---|
| IR table | `0x01DA80` | `0x1202` | 36 | 128 | impulse responses (§8) |
| global settings | `0x01EC82` | `0x00A0` | 20 | 8 | §6 |
| setlists | `0x01ED24` | `0x00A0` | 20 | 8 | §5 |
| presets | `0x01EDC6` | `0x80400` | 512 | 1026 | presets, derived form (§4.3) |
| preset sources | `0x09F1C8` | `0x80400` | 512 | 1026 | presets, editable form (§4.2) |
| auxiliary A | `0x22174A` | `0x00A0` | 40 | 4 | global model-parameter data (format UNVERIFIED) |
| auxiliary B | `0x2A367C` | `0x0100` | 256 | 1 | 128 records of 336 bytes + u32 + u8 (user model defaults / favourites; format UNVERIFIED) |

Factory copies are the record partitions of §2.1, read as plain images (not slot volumes):
record 10 = empty IR table, 11 = factory preset sources, 12 = factory setlists, 13 = factory
global settings, 14 = factory presets. A factory reset copies them into the user volumes.

An open firmware keeps its own data outside all of these volumes and partitions, and never
writes them, so that the owner's presets and settings should survive a return to the stock firmware.

## 3. Slot file system

A volume of `N` sectors with `k` sectors per slot holds `N / k` slots; slot `i` starts at
`first + i × k`. Each slot holds one file in two alternating copies.

| offset in slot | size | content |
|---|---|---|
| `0x00` | 12 | header of copy 0 |
| `0x0C` | 12 | header of copy 1 |
| `0x18` | `C` | data of copy 0 |
| `0x18 + C` | `C` | data of copy 1 |

`C = (k × 512 − 0x18) / 2` (so the maximum file size is `C`: 131 060 bytes for preset slots,
5 108 for setlists and globals, 9 204 for IRs).

Copy header, little-endian u32:

| offset | field |
|---|---|
| 0x0 | file length in bytes (0 = empty slot) |
| 0x4 | sequence number; bits 27–0 count, bits 31–28 reserved (0) |
| 0x8 | CRC-32 (zlib) of bytes 0x0–0x7 of this header |

Read: a copy is valid if its CRC matches. If both are valid, use the one with the larger sequence
(bits 27–0). If only one is valid, use it and rewrite the other copy (data and header) from it. If
neither is valid or the length is 0, the slot is empty.

Write: write the data into the copy that is *not* current, then write that copy's header with
`sequence = current sequence + 1` and the new CRC. A power loss before the header write leaves the
old copy current.

## 4. Presets

### 4.1 Common encoding

All preset, setlist and settings files are MessagePack (big-endian, standard type bytes). Maps use
small unsigned integers as keys; the tables below give the key numbers. A `str16` (`0xDA`) is also
used as an opaque byte container: its bytes are either nested MessagePack or a packed
little-endian struct. Readers must ignore unknown keys and must accept keys in any order.

Preset slot numbering (both preset volumes, records 11 and 14): `slot = setlist × 128 + index`,
setlist 0–7, index 0–127; slots 1024 and 1025 exist but are unused in the factory data (purpose
UNVERIFIED). The factory records are a MessagePack `array16` of 1026 entries, each `nil` (empty) or
a `str16` holding one preset file (*file*); 299 are present: slots 0–255, 896–937 and 1023.

Preset file (*file*):

| offset | size | content |
|---|---|---|
| `0x00` | 10 | `A9 6C 36 2D 68 65 6C 69 78 00` (fixstr 9: `l6-helix` + NUL), file magic |
| `0x0A` | 51 | `DA 00 30` + 12 × u32 LE offset table (below) |
| `0x3D` | … | one fixmap: the preset (§4.2 or §4.3) |

Offset table entries are byte offsets from the start of the file to a key byte of the map:
`[0]` the map header, `[1]` key 0 (editable) or 8 (derived), `[2]` key 1 / 9, `[3]` key 3,
`[4]` key 4, `[5]` key 2, `[6]` key 5, `[7]` key 6, `[8]` key 7, `[9]` key 10, `[10]` key 12,
`[11]` key 11 (never present). Writers emit the map keys in the order 7, 0 (derived: 9), 1
(derived: 8), 3, 4, 2, 5, 6, 10, 12. For an absent key the entry is the offset at which that key
would have been written: the offset of the next present key in that order, or the end of the
file. Hence `[11]` always equals `[10]`. Writers must fill the table; readers may ignore it and
parse the map.

Every text string (names, labels, tags, IR identifiers) is stored with a terminating NUL byte
included in the MessagePack length; an empty string is the single byte `00`.

### 4.2 Editable preset (preset sources volume, record 11)

| key | type | content |
|---|---|---|
| 7 | map | file info: 35 = u32 firmware version code of the writer (format UNVERIFIED), 36 = 3-char tag + NUL (factory files: `P32`), 37 = build tag str (7 hex chars or one NUL byte) |
| 0 | map | signal flow of DSP 1 (§4.4) |
| 1 | map | signal flow of DSP 2 |
| 3 | map | footswitch assignments (§4.5) |
| 4 | array(20) | controller assignments (§4.6) |
| 2 | map | 0 = array(24) of int; 1 = array(24) of array(7) int (command assignments, UNVERIFIED) |
| 5 | map | preset-level values of numbered settings, using the global-setting numbers of §6 |
| 6 | map | further numbered values (seen: 98, 26; meaning UNVERIFIED) |
| 10 | map | snapshots (§4.7) |
| 12 | array(128) | IR references: entry `n` = 32 lowercase hex characters + NUL (33-byte str16) identifying the IR used as IR `n`, or a one-byte NUL string; optional key |

The preset name is not in the file: it is in the setlist file (§5).

### 4.3 Derived preset (presets volume, record 14)

The presets volume holds a form of each preset derived from its editable source (§4.2) for the
stock firmware's own use: a preset file (§4.1) whose map has keys 8, 9, 3, 4, 2, 5 and 10, most of
them packed binaries. Its layout is not specified here. Requirements:

1. A tool that backs up or restores presets treats the derived form as opaque and keeps it
   together with its source.
2. A tool that changes an editable preset must not write a derived form; the stock firmware
   rebuilds it from the source (UNVERIFIED when; after an update or factory reset at least).
3. An open firmware reads presets, if at all, from the editable form only.

### 4.4 Signal flow (keys 0 and 1)

`{21: int, 22: array(20) of slot}` — key 21: 0–4 (path layout, UNVERIFIED). Slot =
`{19: slot type, 20: body}`. The 20 positions are fixed:

| position | slot type | meaning |
|---|---|---|
| 0 | 0 | path A input: `{5: input source, 7: params}` |
| 1–8 | 6, 7 or 8 | path A blocks 1–8 |
| 9 | 1 | path A output: `{6: output destination, 7: params}` |
| 10 | 2 | path B input and split: `{14: input {5, 7}, 15: split block, 18: bool}` |
| 11–18 | 6, 7 or 8 | path B blocks 1–8 |
| 19 | 3 | path B output and merge: `{16: output {6, 7}, 17: merge block, 18: bool}` |

Slot type 8 = empty (body nil). Slot type 6 = processing block:

| key | content |
|---|---|
| 24 | `{23: bool two-model block, 25: model number, 26: second model number or −1}` |
| 9 | block category (small int; values 1, 8–10, 15–18, 23, 31–33 seen; table UNVERIFIED) |
| 10 | bool: block enabled |
| 11 | parameter set of the model |
| 12 | parameter set of the second model (`{2:0, 3:0, 4:[]}` if none) |

Slot type 7 = routing block (positions 7, 8, 18 only): `{8: model, 9: category, 10: enabled, 7:
parameter set}`. Split and merge blocks: `{8: model, 13: kind, 10: enabled, 7: parameter set}`.

Parameter set: `{2: n, 3: m, 4: array(n) of values}`; values are bool, int or float.

- `m` is the number of model parameter values, in the model's own parameter order.
- `n = m + 1` when the block type has one block-level parameter, which is appended last;
  otherwise `n = m`.
- `m` can be smaller than the model's parameter count in presets written by older firmware. The
  missing parameters then take their defaults (UNVERIFIED how).
- A single block's second-model set is `{2: 0, 3: 0, 4: []}`. Input slots carry `{2: 3, 3: 3}`
  (3 values) or `{2: 0, 3: 0}`; output slots `{2: 2, 3: 2}` or `{2: 0, 3: 0}`.

Model numbers (slot keys 25 and 26, routing/split/merge key 8) form one numbering of the
manufacturer's models (0–832 in the 3.80.0 factory presets); the mono and stereo forms of a
model have different numbers. Which model a number stands for, and the meaning of its parameter
values, are not specified here: they belong to the manufacturer's models, which an open firmware
does not have. A tool that copies or reorders presets keeps the numbers and parameter sets as
they are; an open firmware that imports a preset must map numbers to its own blocks with its own
table and must treat an unknown number as an empty slot.

### 4.5 Footswitch assignments (key 3, editable)

`{7: 1 or 2, 8: array(13)}`; entry `f` (footswitch number, spec 06) is nil or an array of
assignment maps: `{10: order, 11: {0: kind (1, 2 or 3), 2: 0 (kinds 1, 2), 5: label str, 6: u32
colour, 7: bool, 8: int (kinds 1, 2), 9: (kind 2 only, UNVERIFIED)}, 12: bool, 13: bool, 14: str,
15: bool, 16: int}`. Label is the switch's scribble-strip text; key 6 is
`0x00RRGGBB`-like (UNVERIFIED). The other fields are UNVERIFIED.

### 4.6 Controller assignments (key 4, editable)

array(20) indexed by controller number (1 = EXP 1, 2 = EXP 2, …; full table UNVERIFIED); entry nil
or an array of `{0: index, 1: {0: int, 1: int, 2: min, 3: max, 4: int, 5: int, 6: {28, 29, 41}
(optional), 7: int (optional), 13: bool (optional)}}`; min and max have the type of the target
parameter (float, bool or nil); other keys (9–12) occur and must be preserved (field meanings
UNVERIFIED; key 0 is the assigned target).

### 4.7 Snapshots (key 10)

`{6: int, 7: int, 8: int, 9: count, 10: array(8) of snapshot, 13: array of bool}`; key 9 is 40 in
every derived factory file and 32 in editable files except two (40), which are also the two whose
snapshot key 1 has 19 entries; key 13 has 40 entries. Snapshot:

| key | content |
|---|---|
| 0 | bool: snapshot defined |
| 1 | 23 (in two factory files 19) × `[int, bool, array(7) int]` (per-controller state, UNVERIFIED) |
| 2 | 64 × `[bool assigned, int, nil or value]`: the 64 snapshot-controlled parameter values |
| 3 | 40 × `[nil, bool]`: block bypass state per snapshot |
| 4 | name str |
| 5 | tempo, BPM (float or int; 120 default) |
| 11, 12 | int (UNVERIFIED) |
| 14 | bool, optional (absent = false) |

## 5. Setlist file

One per setlist slot (8 slots; record 12 is a `fixarray(8)` of `str16` files, *file*). A setlist
file is `array16(128)` of single-entry maps `{slot number (u16, = setlist × 128 + i): entry}`;
entry is either a name str or `{109: name str, 123: bool, 124: bool, 125: int}` (writers should use
the map form; the factory data has `{109: name, 123: false, 124: false, 125: 0}` with 125 encoded
as uint32, and setlist 0 uses the str form, 1–7 the map form). Setlist-name keys in global-settings
slot 3 are uint16. This is the preset name directory: a preset slot is empty when its preset-volume slot
is empty; the name of an unused entry is a default name.

## 6. Global settings file

Record 13 (*file*) is a `fixarray(8)`; element `k` is nil (empty slot) or a `str16` container
holding the MessagePack file of global-settings slot `k`:

| slot | content |
|---|---|
| 1 | `{2: array of {id: value}}`, ids 0–136 (137 settings) |
| 3 | `array(8)` of `{setlist index: name str}`: the setlist names |
| 5 | `{4: array of {id: value}}`, ids 250–381 (roles UNVERIFIED) |
| 0, 2, 4, 6, 7 | nil |

Settings of slot 1 are numbered values (bool, int, float32 or nil). Their roles are not
specified here, except the ones the other specs need:

| ids | type | role |
|---|---|---|
| 57–62 | int | expression-pedal calibration minimum/maximum for pedals 1–3, raw 10-bit counts (spec 11 §3) |
| 75 | int | EXP 2 jack used as EXT AMP output when non-zero (spec 10 §4) |

Requirements on a writer: keep every id it does not change, with its type; keep ids 57–62 (the
unit's pedal calibration) unless the user recalibrates; never drop an id. Preset key 5 (§4.2)
overrides settings with these numbers per preset.

## 7. MessagePack subset needed

nil, bool, positive/negative fixint, uint8/16/32, int8/16/32, float32 (`0xCA`), fixstr, str16
(`0xDA`), fixarray, array16, fixmap, map16 (`0xDE`). Factory writers use:

- the smallest integer encoding, except fixed widths for preset key 2.0 (int16), preset key 2.1
  (uint8), setlist slot keys and setlist-name keys (uint16) and setlist entry key 125 (uint32);
- float32 for every float;
- fixstr below 32 bytes and str16 otherwise (str8 is never used);
- `str16` for every nested file and for the preset offset table;
- the smallest array/map header.

Output following these rules is byte-identical to the factory records (whether a unit
requires it is UNVERIFIED). Readers must accept every standard format.

## 8. IR table

128 slots of the IR volume; record 10 is `array16(128)` of nil (*file*), i.e. no factory IRs. The
IR file format is UNVERIFIED. Presets refer to IRs through their 32-hex-character identifier
(§4.2 key 12), not by slot number.

Records 10–14 are the MessagePack object followed by 0–3 padding bytes to a multiple of 4 (zero in
records 11–14; `0x30` in record 10); readers must stop at the end of the object.

## 9. Backup

Before any experiment that may write storage, read the whole eMMC (at least sectors `0` to
`0x3B7606` inclusive), or at minimum sectors `0x01DA80–0x11F5C7` (all user volumes) and
`0x22174A–0x2217E9`, `0x2A367C–0x2A377B` (auxiliary volumes), all inclusive. See spec 11 for
per-unit data.
