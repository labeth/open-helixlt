# 01 — Update package

The format of the update package a user downloads, so that a tool can unpack and verify one, and a
firmware can accept one. All multi-byte header fields are **big-endian**. Verified against the
3.80.0 package; the unit's acceptance rules are **UNVERIFIED**.

---

## 1. Outer container

The package is an IFF file: a `FORM` chunk of form type `L6FF` holding three chunks in this order.
Each chunk is a 4-byte id, a 4-byte big-endian length, then the body. An odd-length body is
followed by one pad byte, except after the last chunk: in 3.80.0 the `data` chunk has odd length
and the file ends right after it, and the FORM length (file length − 8) includes no pad. A reader
must accept the missing final pad byte; a writer reproducing 3.80.0 omits it.

| offset | chunk | length | body |
|---|---|---|---|
| 0x0c | `HEAD` | 52 | package header (§2) |
| 0x48 | `dinf` | 16 | `00000000 02010100 00000000` then the inflated archive size (u32) |
| 0x60 | `data` | rest | the archive (§3), zlib-compressed (RFC 1950 stream) |

Any valid RFC 1950 stream is accepted; a writer's compressed bytes need not match those of a
given package.

## 2. `HEAD`

| offset | size | value |
|---|---|---|
| 0x00 | 4 | `00010000` |
| 0x04 | 4 | `02010100` |
| 0x08 | 4 | `00210004` (product/format code, UNVERIFIED) |
| 0x0c | 4 | `00000001` |
| 0x10 | 4 | inflated archive size in bytes |
| 0x14 | 16 | MD5 of the inflated archive |
| 0x24 | 16 | zero |

A reader must check that the `data` chunk inflates to exactly the stated size and that its MD5
matches. The package carries no signature.

## 3. Archive

| offset | size | value |
|---|---|---|
| 0x00 | 4 | magic `L6IA` |
| 0x04 | 4 | 2 (archive format version) |
| 0x08 | 4 | 1 |
| 0x0c | 4 | 1 |
| 0x10 | 4 | 0x40 |
| 0x14 | 4 | 0x10 |
| 0x18 | … | records, back to back, to the end of the archive |

The archive holds no record count: records are read until the end. The last record must end
exactly at the end of the archive.

## 4. Record

Each record is a 0x224-byte header followed by `size` bytes of image.

| offset | size | field |
|---|---|---|
| 0x000 | 4 | index (0, 1, 2 … in order) |
| 0x004 | 4 | firmware version: `MMmmpp00` as hex digits, 3.80.0 = `03800000` |
| 0x008 | 4 | kind (§5) |
| 0x00c | 4 | 4 |
| 0x010 | 4 | (size + 0x200) / 4 |
| 0x014 | 4 | Fletcher sum A of the record (§6) |
| 0x018 | 4 | Fletcher sum B of the record (§6) |
| 0x01c | 8 | zero |
| 0x024 | 4 | storage header magic `56112603` |
| 0x028 | 4 | firmware version again |
| 0x02c | 4 | image CRC (§6) |
| 0x030 | 4 | size: image length in bytes, a multiple of 4 |
| 0x034 | 0x1f0 | zero |
| 0x224 | size | image |

The 16 bytes at 0x024–0x033 (magic, version, CRC, size) are exactly the header the unit stores in
front of the image in its storage partition (spec 09 §2).

### Byte order of images

Images are stored as a sequence of 32-bit words, each written big-endian, of data that the
processors use little-endian. Swapping the four bytes of every word gives the image as it is used
in memory. Every image in 3.80.0 is a multiple of 4 bytes long. Records 10–14 are MessagePack
byte streams in their in-memory (swapped) form; the stored form is not valid MessagePack.

## 5. Records in 3.80.0

| index | kind | size | content |
|---|---|---|---|
| 0 | 2 | 0x178008 | host controller firmware (spec 02) |
| 1 | 3 | 0x178008 | identical to record 0: the recovery copy of the host firmware |
| 2 | 6 | 0x7bd98 | DSP boot stream (spec 03 §3) |
| 3 | 6 | 0x2fec | panel controller firmware, with a 16-byte header of its own (spec 06 §2) |
| 4 | 6 | 0xcc3bc | processing-block descriptions (opaque, spec 07 §2) |
| 5 | 6 | 0xc24b48 | DSP code library (opaque, spec 04) |
| 6 | 6 | 0x36ac | audio I/O block description (opaque, spec 07 §2) |
| 7 | 6 | 0x5cd8 | DSP code library for the audio I/O (opaque, spec 04) |
| 8 | 6 | 0xeac8 | graphics index (opaque, spec 07 §2) |
| 9 | 6 | 0xa30d3c | bitmaps and glyphs (opaque, spec 07 §2) |
| 10 | 6 | 0x84 | empty impulse-response table (spec 09) |
| 11 | 6 | 0x24c8d4 | factory presets, editable form (spec 09) |
| 12 | 6 | 0x6d54 | factory setlists: preset names, 8 setlists of 128 (spec 09) |
| 13 | 6 | 0x5b4 | factory global settings and setlist names (spec 09) |
| 14 | 6 | 0x559a10 | factory presets, processed form (spec 09) |
| 15 | 6 | 0x33c0200 | DSP sound data (opaque, spec 04) |

Kind codes: 1 boot code, 2 main code, 3 recovery code, 4 test code, 5 other code, 6 data,
7 user data (UNVERIFIED; 3.80.0 uses 2, 3 and 6). Whether an update ever rewrites a kind 3 record
is UNVERIFIED (spec 08 §7.6).

An implementation must identify records by index and kind, not by position in the file, and must
reject a package whose version fields differ between records.

## 6. Checksums

- Record: CRC-32 (IEEE 802.3, reflected, polynomial 0xEDB88320, initial value and final XOR
  0xFFFFFFFF; the zlib `crc32`) over the image **after** the word swap of §4.
- Records 0 and 1 begin with a 12-byte sub-header: `230b0c5e`, the image length again (u32), and a
  CRC-32 (same algorithm as the record CRC) of image bytes 0x34 to the end, in the in-memory form
  (spec 02 §4.1). Bytes 0x00–0x33 are not covered.
- Record Fletcher pair (header 0x014 and 0x018): take the `(size + 0x200) / 4` words (the count
  at 0x010) starting at record offset 0x024, each read as a big-endian u32. These are the storage
  header, the 0x1F0 zero bytes and the image, i.e. exactly what the unit stores in the partition
  (header sector and data, spec 09 §2.1) as little-endian words in memory form. With A and B
  starting at 0, for each word w in order: A = (A + w) mod 2³², then B = (B + A) mod 2³². Store
  A at 0x014 and B at 0x018. Records with identical images have identical pairs. The unit
  checks this pair during an update against the partition it has written (spec 08 §7).
- Archive: MD5 in `HEAD` (§2).

## 7. File name

Packages are named `<Product>_v<major>.<minor>.<patch>_0x<hex>.hxf`, e.g.
`Helix_LT_v3.80.0_….hxf`. The meaning of the hex suffix is UNVERIFIED; it is not the file
size, the archive size or a CRC of either.
