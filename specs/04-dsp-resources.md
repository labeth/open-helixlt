# 04 — DSP resources

The update-package records that hold DSP code and data loaded after boot (records 5, 7 and 15),
as far as a package tool or a firmware needs them. The boot stream (record 2) is in
`03-dsp-subsystem.md` §3.

These records are the manufacturer's own DSP code and sound data. Their internal formats are not
specified here. An open firmware does not use them: it boots its own DSP code (spec 03) and loads
its own sounds (`open-helixlt-sounds`). Every fact is **UNVERIFIED** unless it is a property of the
package files.

---

## 1. Records 5, 7 and 15

| record | content | partition (spec 09 §2.1) |
|---|---|---|
| 5 | DSP code library loaded after boot | data at sector `0x9110`, capacity `0x7BF8` sectors |
| 7 | small DSP code library for the audio I/O | data at sector `0x1CFFE`, capacity `0x40` sectors |
| 15 | DSP sound data | data at sector `0x2A3C07`, capacity `0x113A00` sectors |

Requirements:

1. A package tool treats each of these records as an opaque image: it copies it byte for byte,
   and its integrity is the record CRC and the Fletcher pair (spec 01 §6). Nothing inside the
   records needs to be read to build, verify or install a package.
2. A firmware built from these specs must not depend on the content of records 5, 7 or 15. A
   package that carries an open firmware still has to fill all 16 partitions for the start-up
   check (spec 09 §2.1); it may carry these records unchanged from the owner's package, or any
   image of the right size and a valid header, provided its own firmware never reads them.
3. A tool must never publish or redistribute these records; it reads them from a package the
   owner supplies.

## 2. Record 10

132 bytes; in memory order (after the word swap): `DC 00 80`, 128 × `C0`, `30`. This is a
MessagePack array of 128 nil values plus one trailing byte (meaning UNVERIFIED): an empty table of
128 user impulse-response slots, not DSP data (spec 09 §8).
