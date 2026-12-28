# 08 — USB device

What the unit presents on its USB-B port, so that a new firmware enumerates the same way and works
with the same host drivers and software. Descriptors are interoperation literals and are given
verbatim: they are what a computer sees.

What is marked *recorded* was seen in USB recordings of the maker's own program updating one unit with firmware
3.80. One run on one unit proves nothing for others. Where nothing is said, a fact is **UNVERIFIED**. The descriptors in
§1, §3 and §4, except what is marked UNVERIFIED, and PID 0x424A, in normal operation and in update mode, are *recorded*.

The USB port is the host controller's high-speed USB0 (ULPI or on-chip PHY: spec 02). These specs
assume the M0 core runs the USB device (spec 02 §5).

---

## 1. Device

| field | value |
|---|---|
| bcdUSB | 0x0200 |
| class / subclass / protocol | 0xEF / 0x02 / 0x01 (composite with interface association) |
| EP0 max packet | 64 |
| idVendor | 0x0E41 |
| idProduct | 0x424A, fixed |
| bcdDevice | 0x0200 |
| strings | manufacturer 1, product 2, serial 3 |
| configurations | 1 |

Bytes: `12 01 00 02 ef 02 01 40 41 0e 4a 42 00 02 01 02 03 01`

A computer binds to the unit by VID 0x0E41 / PID 0x424A; no OS-specific descriptors are in the
descriptor set. Units with firmware before 2.82 present PID 0x4244 (public sources of the Linux kernel), with a
different driver model;
host software should treat 0x4244 and 0x424A as the same unit, so that it can follow a unit
across the re-enumeration of an update. A firmware that wants to work with existing host software
must present PID 0x424A (UNVERIFIED that any other PID is refused).

Device qualifier: `0a 06 00 02 00 00 00 40 01 00`

GET_DESCRIPTOR for the other-speed configuration (type 7) is answered with STALL. A host must not
rely on it. GET_STATUS (device) returns `01 00` (self-powered, no remote wake-up), consistent with
bmAttributes 0xC0.

## 2. Strings

| index | string |
|---|---|
| 0 | language list: 0x0409 (`04 03 09 04`) |
| 1 | `LINE 6` |
| 2 | `HELIX   ` (three trailing spaces) |
| 3 | serial number: the unit's 32-bit serial in decimal, right-aligned in 10 characters, left-padded with spaces. In update mode by held footswitches it is `1`; in update mode after a failed start it is the unit's own (*recorded*). The device does not enumerate until the serial is known (spec 11) |
| 4 | `Msg Pipe` (interface 0) |
| 5 | `Audio` |
| 6 | `HELIX Audio` (audio control interface) |
| 7 | `HELIX MIDI` (MIDI streaming interface) |
| 8 | `Empty` |

Index n returns string n of this table; indices 9 and above are answered with STALL. String 3 is
always 10 characters (a 22-byte descriptor), e.g. `   1234567` for serial 1234567, but for the update mode by footswitches
(above).

## 3. Full-speed configuration

When the device is connected at full speed it offers only the message pipe.

| descriptor | bytes |
|---|---|
| configuration: 1 interface, self-powered, 100 mA | `09 02 20 00 01 01 00 c0 32` |
| interface 0: vendor class, 2 endpoints, string 4 | `09 04 00 00 02 ff 00 00 04` |
| EP 0x81 bulk IN, 64 B | `07 05 81 02 40 00 00` |
| EP 0x01 bulk OUT, 64 B | `07 05 01 02 40 00 00` |

## 4. High-speed configuration

Total length 0x130 (304) bytes, 6 interfaces, configuration value 1, self-powered, 100 mA.

| descriptor | bytes |
|---|---|
| configuration | `09 02 30 01 06 01 00 c0 32` |
| interface 0: vendor class, 2 endpoints, string 4 | `09 04 00 00 02 ff 00 00 04` |
| EP 0x81 bulk IN, 512 B | `07 05 81 02 00 02 00` |
| EP 0x01 bulk OUT, 512 B | `07 05 01 02 00 02 00` |

These are followed by the interface association below and then §4.1–4.4 in order, 304 bytes in
all.

| # | interface | alt | endpoints | purpose |
|---|---|---|---|---|
| 0 | vendor 0xFF/0x00/0x00 | 0 | 0x81 bulk IN 512, 0x01 bulk OUT 512 | message pipe (editor and updater, §5–7) |
| 1 | audio control (UAC2) | 0 | — | audio function control, string 6 |
| 2 | audio streaming | 0 = idle, 1 = 8 ch | 0x03 iso OUT | host → unit audio |
| 3 | audio streaming | 0 = idle, 1 = 8 ch | 0x83 iso IN | unit → host audio |
| 4 | MIDI streaming | 0 | 0x04 bulk OUT 512, 0x84 bulk IN 512 | USB MIDI, string 7 |
| 5 | HID | 0 | 0x85 interrupt IN 8 | keyboard (§4.4) |

An interface association `08 0b 01 04 01 00 20 00` groups interfaces 1–4 as one UAC2 function.

### 4.1 Audio control (interface 1)

| descriptor | bytes | meaning |
|---|---|---|
| interface | `09 04 01 00 00 01 01 20 06` | audio control, protocol UAC2, string 6 |
| header | `09 24 01 00 02 0a 2e 00 00` | ADC 2.00, category pro audio, total 46 |
| clock source | `08 24 0a 10 01 00 00 00` | ID 0x10, internal fixed clock, no controls |
| input terminal | `11 24 02 20 01 02 40 10 08 00 00 00 00 00 00 00 00` | ID 0x20, type 0x0201, associated 0x40, clock 0x10, 8 channels |
| output terminal | `0c 24 03 40 01 03 20 20 10 00 00 00` | ID 0x40, type 0x0301, associated 0x20, source 0x20, clock 0x10 |

The clock has no frequency control, so the sample rate is fixed at 48 kHz. The descriptors do not
state the rate, but the device answers UAC2 requests to clock 0x10 (interface 1) all the same:
GET CUR SAM_FREQ returns the u32 LE value 0x0000BB80 (48 000), GET RANGE SAM_FREQ returns one subrange
48 000–48 000 with step 0, and GET CUR CLOCK_VALID returns 1 (UNVERIFIED on a unit). The packet
size in §4.2 allows at most 56 kHz.

### 4.2 Audio streaming (interfaces 2 and 3)

Both interfaces have the same shape. Interface 2 (OUT) links to terminal 0x20; interface 3 (IN)
links to terminal 0x40.

| descriptor | interface 2 bytes | interface 3 bytes |
|---|---|---|
| alt 0 | `09 04 02 00 00 01 02 20 00` | `09 04 03 00 00 01 02 20 00` |
| alt 1 | `09 04 02 01 01 01 02 20 00` | `09 04 03 01 01 01 02 20 00` |
| AS general | `10 24 01 20 00 01 01 00 00 00 08 00 00 00 00 00` | `10 24 01 40 00 01 01 00 00 00 08 00 00 00 00 00` |
| format type I | `06 24 02 01 04 18` | `06 24 02 01 04 18` |
| endpoint | `07 05 03 05 e0 00 01` | `07 05 83 25 e0 00 01` |
| CS endpoint | `08 25 01 00 00 00 00 00` | `08 25 01 00 00 00 00 00` |

- Format: PCM, 8 channels, 4-byte subslots holding 24-bit samples, little-endian, interleaved.
- EP 0x03: isochronous, asynchronous, 224 B max, every microframe.
- EP 0x83: isochronous, asynchronous, **implicit feedback** data endpoint, 224 B max, every
  microframe. There is no explicit feedback endpoint: the host paces EP 0x03 from the rate of
  EP 0x83, so the unit must keep the IN stream running whenever the OUT stream runs.
- The device streams EP 0x83 only while interface 2 is also at alt setting 1. With only
  interface 3 at alt 1, every IN transaction is zero-length (UNVERIFIED on a unit). A host that
  wants capture alone must also select interface 2 alt 1.
- At 48 kHz a microframe carries 6 frames (192 B), with an occasional 5 or 7 to follow the unit's
  clock.
- Channel meaning (which DSP inputs and outputs the 8 channels connect to) is in spec 05.

### 4.3 MIDI streaming (interface 4)

| descriptor | bytes |
|---|---|
| interface | `09 04 04 00 02 01 03 00 07` |
| MS header (MSC 1.00, total 61) | `07 24 01 00 01 3d 00` |
| IN jack, embedded, ID 1 | `06 24 02 01 01 00` |
| IN jack, external, ID 2 | `06 24 02 02 02 00` |
| OUT jack, embedded, ID 3, from jack 2 pin 1 | `09 24 03 01 03 01 02 01 00` |
| OUT jack, external, ID 4, from jack 1 pin 1 | `09 24 03 02 04 01 01 01 00` |
| EP 0x04 bulk OUT 512 | `09 05 04 02 00 02 00 00 00` |
| CS endpoint: embedded IN jack 1 | `05 25 01 01 01` |
| EP 0x84 bulk IN 512 | `09 05 84 02 00 02 00 00 00` |
| CS endpoint: embedded OUT jack 3 | `05 25 01 01 03` |

One virtual cable each way (cable number 0). USB-MIDI events use the standard 4-byte packets. How
USB MIDI relates to the DIN ports is in spec 10.

### 4.4 HID keyboard (interface 5)

| descriptor | bytes |
|---|---|
| interface: HID, no boot subclass | `09 04 05 00 01 03 00 00 00` |
| HID 1.11, one report descriptor of 37 B | `09 21 11 01 00 01 22 25 00` |
| EP 0x85 interrupt IN, 8 B, interval 8 (2^7 microframes = 16 ms) | `07 05 85 03 08 00 08` |

Report descriptor (37 B):

```text
05 01 09 06 a1 01 05 07 19 e0 29 e7 15 00 25 01 75 01 95 08 81 02
19 00 29 66 15 00 25 66 75 08 95 01 81 00 c0
```

The report is 2 bytes: a modifier bitmap (left/right Ctrl, Shift, Alt, GUI) and one key usage
0x00–0x66 (0 = no key). No report ID, no output report. It carries keystroke commands assigned
to footswitches in a preset (spec 09): a press is one report with the key, then one with byte 1 = 0.
After SET_CONFIGURATION an idle report (both bytes 0) is ready on EP 0x85.

## 5. Message pipe

Interface 0 carries the protocol the editor and the updater use (§6, §7). A firmware that wants to stay
compatible with existing host software must enumerate interface 0 as above and implement §6.

## 6. Message pipe protocol

Learnt by static analysis of the maker's firmware. *Recorded*: the framing of §6.1 and §6.2, the opening of a stream, the flags
for data and acknowledgement, the sequence numbers, and the selection of a service (§6.3). The rest of §6 is UNVERIFIED.

### 6.1 Transfer layer

Each bulk transfer (≤ 512 B at high speed) carries one or more **messages** back to back. Each
message is an 8-byte header, `length` bytes of body, then 0–3 zero bytes so the next message starts
on a 4-byte boundary (message size on the wire = `(length + 11) & ~3`). A receiver must stop when
fewer than 8 bytes remain and must reject a message whose padded size exceeds the remainder.

Header, two little-endian 32-bit words:

| word | bits | field |
|---|---|---|
| 0 | 31–28 | `type` (4 bits) |
| 0 | 27–26 | `ver`, 2 bits; the device sends 2 |
| 0 | 25–16 | 0 |
| 0 | 15–0 | `length`: body bytes after the 8-byte header |
| 1 | 15–0 | source port |
| 1 | 31–16 | destination port |

No checksum: integrity is left to USB. Messages are addressed by destination port. Port numbers:
a 16-bit id whose low byte is the port number and whose high byte is the node: 0x10 for the computer, 0x03 for the unit
(*recorded*). A port is either bound to a fixed number or given
a free number on demand. On-demand numbers come from `0x80..0xEF`, lowest free first. A fixed
number may also lie in that range and is then never handed out on demand. The device's fixed
stream ports `0xED`, `0xEF` (inside the range) and `0xF0` (§6.2) exist from start-up. A port
number therefore says nothing about whether the port is fixed.

### 6.2 Stream (reliable, connection-oriented) messages

Two message types form a sliding-window byte stream between two ports (like a minimal TCP):

| type | name | body |
|---|---|---|
| 2 | open | `W` (4 bytes), then `S` (8 bytes), then data |
| 1 | segment | `S` (8 bytes), then data |

`W` (u32 LE): bits 31–16 = the sender's receive window in bytes; bits 15–8 = 0; bits 7–0 = a
relay count, not a sequence number: the opener sends 0, and an open that reaches its end through
a relay arrives with a higher count and possibly a smaller window. The receiver uses only the
window. The stream's sequence number is in `S` (below); for example, an open with
`W = 0x03F40000` carries sequence 1 in `S`.
`S` (two u32 LE):

| word | bits | field |
|---|---|---|
| 0 | 31–24 | flags |
| 0 | 15–8 | sequence number, +1 (mod 256) on every message the sender sends on this stream |
| 0 | 7–0, 23–16 | 0 |
| 1 | 31–0 | acknowledgement: 0x100 plus the stream bytes received from the peer so far (0x100 in an open; 0x104 after 4 data bytes). Whether 0x100 is a fixed base or a value each opener chooses is UNVERIFIED |

Flags: bit 0 = open (start of stream), bit 1 = close, bit 2 = data present, bit 3 =
acknowledgement present (an acknowledgement-only segment carries flags 0x08),
bit 5 = keep-alive timing requested (with 1000 ms and 4000 ms intervals; semantics UNVERIFIED, but see §7.7). A segment
whose sequence number is not exactly previous + 1 is a protocol error: the device aborts the
stream. Data length = header `length` − 8 (type 1) or − 12 (type 2). The device holds data until the
peer's window allows it and retransmission is not used (USB is lossless).

The opener's first message (type 2) carries sequence 1; each later message on the stream carries
the next number. The side that opens is the client; the other answers with a message that has
the open flag set. On USB the device only listens: it has the stream ports with the numbers `0xED`, `0xEF` and
`0xF0` (as ids with the unit's node: `0x03ED`, `0x03EF`, `0x03F0`), and the computer opens streams to them. Each advertises a 0x100-byte window. Ports 0xED
and 0xEF apply keep-alive timing of 1000 and 4000 ms; port 0xF0 none.

Closing: in update mode the unit answers it. In normal operation it did not, but for one exception (the first start after an
update), and the port stays taken until the unit is switched off (*recorded*).

UNVERIFIED in detail: the host port numbers existing software uses, and the meaning of the remaining flag bits.

### 6.3 Service layer on a stream

On a stream, each request and each response is an 8-byte frame header, then a body of the
stated length:

| bytes | field |
|---|---|
| 0–1 | u16 LE frame type: 0 = data; 2 = echo (the device returns the body unchanged in a type 2 frame); 3 = close (the device answers with a type 3 frame holding one byte `FF`) |
| 2–3 | u16 LE service number: in device frames, the stream's service; in host frames the device does not use it after the selection (value UNVERIFIED, *host choice*) |
| 4–7 | u32 LE length of the body |

The first frame on a new stream selects the service: body byte 0 = service number. There is no
reply on success. If the service is not allowed on that port, the device answers with a type 3
frame holding `FF`. After the selection every frame of type 0 goes to the service. Frames of type
2 and 3 are handled as above on every stream.

| service | role | largest request body accepted |
|---|---|---|
| 0 | small fixed request (role UNVERIFIED) | 8 B |
| 1 | binary sub-command protocol, operation byte < 0x41 (bulk file streaming, UNVERIFIED) | 0x400 B |
| 2 | MessagePack RPC, session 1 (editor) | 0x400 B |
| 3 | update service (§7) | 0x40 B |
| 4 | device → computer notifications; allowed on port 0xF0 only | 0x40 B |
| 5 | looks like a query of identity and version (not proven) | 0x40 B |
| 6 | MessagePack RPC, session 2 (same commands as service 2; a second client) | 0x200 B |

Which service is allowed on which of the ports 0xED, 0xEF and 0xF0 (§6.2) is UNVERIFIED, except
for service 4 and for service 3 on 0xEF (*recorded*).

**MessagePack RPC (services 2 and 6).** A request body is one fixmap of exactly 3 entries (first
byte `0x83`), in any key order:

| key | type | content |
|---|---|---|
| 100 (`0x64`) | uint8 | command number: `0x01–0x7B`, `0xFF` = open session, `0xFE` = close session |
| 102 (`0x66`) | uint16 | transaction id, returned in the reply |
| 101 (`0x65`) | any | arguments (often a map with integer keys) |

Any other key is an error (−10). A reply is a fixmap of 3 entries in this key order: `{102: txid,
103: status, 104: result}`. Status 0 = done, 1 = accepted and continuing (long operations reply
again later), `0xFF` (encoded `cc ff`) = error, with result `{111: int error code}`. Error codes
seen: −10 bad request, −32 busy, −45 unknown command.

- Open session (`0xFF`) on service 2 claims session 1, on service 6 session 2. If the other session
  holds the unit, the reply is error −32. The reply to a successful open is `{102: id, 103: 0,
  104: nil}`.
- Close session (`0xFE`) releases the claim.

**Notifications (service 4).** Device-initiated bodies are a fixmap of 2 entries: `{105: kind,
106: {102, 103, 104 …}}`. Kind is 1 or 20 (which one depends on a protocol level the client
states; how is UNVERIFIED). The meanings of the kinds are UNVERIFIED.

The integer keys of the RPC belong to the same numbering as the keys of the preset and setlist
files (spec 09; e.g. 109 = name). Bulk file data
(presets, IRs, setlists) is sent after the body as a MessagePack string header (`0xA0|n`, `0xDA n16`
or `0xDB n32`, big-endian length as MessagePack requires) followed by the raw file bytes.

Requests carry a command number `0x01..0x7B`. The meanings of the commands are not specified
here (UNVERIFIED). A firmware must answer a number it does not implement with error −45, never
ignore it, so that a client does not wait for a reply.

### 6.4 Update RPC

The update service (service 3) does not use the MessagePack RPC. After its selection the stream
carries raw little-endian words; the whole protocol is §7.

## 7. Update service

The protocol a computer uses to write a new update package (spec 01) into the firmware partitions
(spec 09 §2.1), as seen on interface 0.

The update protocol was learnt by static analysis and in the simulator, and compared with USB recordings of the maker's
own program updating one unit. hxupdate has read from that unit and has once written the maker's own, unchanged data
records to it. It has never written a host firmware to a unit, and no firmware of this project has run on one. One run on
one unit proves nothing for others.

*Recorded*: the opening of a session with service 3 (§7.2), hello, the info with 16 partitions, commands 2, 4, 5, 6 and 9, the
12 zero bytes as the answer to command 10 (§7.4), and the twin copies as records 0 and 1. Command 10 was recorded in
normal operation, and in an update mode that the unit had entered by itself after a failed start, not in one that was
chosen with the footswitches. The unit accepted the checksums
made as §7.5 says; not each rule there is proven. The rest is **UNVERIFIED**. Values that a computer chooses and the device does
not check are marked *host choice*.

### 7.1 Availability

The update service is offered in normal operation and in update mode. The unit is in update mode
after a start in which:

- the start-up check of spec 09 §2.1 fails (a header invalid, or the versions differ); or
- footswitches 6 and 12 are held at power-on (spec 10 §3.4).

In update mode the unit shows an update screen and serves the message pipe, with the same product ID and
descriptors as in normal operation (*recorded*), but for the serial number (§2). Update mode is
provided by the host firmware (records 0/1); see §7.8 for what that implies.

### 7.2 Opening a session

1. Open a stream (§6.2, type 2) from a host port to device port `0x03EF` (*recorded*; whether other
   stream ports accept the update service is UNVERIFIED). Use a host port
   number not used since the unit started, so that nothing left from an earlier session is
   delivered.
2. Send a frame (§6.3) with body byte 0 = 3 (update service). There is no reply.
3. Send a second frame of type 0 (any type except 2 and 3) with a body of at least 2 bytes (*host
   choice*; e.g. `01 00 00 00`). The device answers with one frame of type 0, service 3, length 2,
   whose body is the first 2 bytes of that body.
4. From now on the stream carries the update protocol as **raw bytes**, with no frame headers and
   no length prefix. Requests and replies are sequences of 32-bit little-endian words.

A session ends when the stream closes. It also ends when the device meets an error that the table
of §7.4 marks "ends". The device then stops answering on the stream, and the host must close it
and open a new session (UNVERIFIED whether the device closes the stream itself). In normal operation the unit
did not answer the closing of a session (§6.2): then only switching it off and on frees the port.

### 7.3 Encoding

- Every field is a u32 LE. The field width is announced by command 1 (`01 04 04 04` = protocol
  version 1, three field widths of 4 bytes). A host must stop unless it receives exactly these
  bytes.
- A request starts with a command word. Bits 31–24 are the command number; the device ignores bits
  23–0 (*host choice*; `0xAA` in bits 7–0 is a reasonable value). The request fields of §7.4
  follow directly.
- A reply has no header: its length follows from the command (§7.4). Statuses are signed 32-bit
  values. A host must read exactly the reply length before sending the next request. Commands
  without a reply must not be followed by a read.

States: **idle** (at start-up, and after commands 8 and 10) and **active** (after command 2).
Within active, a partition is **open** from command 6 until command 8, 9 or 10. The state belongs
to the unit, not to the session: a new session can find the unit already active.

### 7.4 Commands

| cmd | name | states | request fields | reply |
|---|---|---|---|---|
| 1 | hello | any | — | 4 bytes `01 04 04 04` |
| 2 | begin | any | — | u32 0. Idle → active: the unit stops audio processing and shows its update screen. If already active: only the reply |
| 3 | info | any | — | 9 words: partition count (16), then `3, 1, 0, 2, 0, 3, 1, 0` (meaning UNVERIFIED; most likely a count with a list of three two-word entries, then an empty key/value list) |
| 4 | partition info | any | u32 index | 7 words (below). An index with no partition ends the session without a reply |
| 5 | select | active | 7-word descriptor (below) | accepted: u32 1, then 14 words (below); refused: u32 0, u32 `0xFFFFFFFF`. An index with no partition gets no reply and the session continues; a host must never send one |
| 6 | open | active | — | u32 0. Fails: ends, no reply |
| 7 | chunk | open | u32 k (chunk number), u32 A, u32 B (Fletcher pair of this chunk's words, §7.5), u32 n, then n words | u32 status, u32 0. Not open: ends, no reply |
| 8 | abort | active | — | **none** |
| 9 | finish | open | — | u32 status: 0 or `0xFFFFFFFB`. Not open, or a storage read error: ends, no reply |
| 10 | end | active | u32 f; one more u32 if f ≠ 0 (meaning UNVERIFIED; *host choice*; the maker's program sends f = 1 and one more word 0, *recorded*) | 12 zero bytes, then the unit resets |
| 11, 12 | — | — | — | ends, no reply (not supported) |
| 13 | progress | active | 3 × u32 (ignored; *host choice* 0), u32 n, then n words; word 0 = total bytes the update will send | 8 zero bytes |
| others | — | — | — | ends, no reply |

In the idle state only commands 1–4 are accepted. The maker's program sends command 4 after command 2 (*recorded*). It
is answered without command 2 too: seen on one unit in normal operation, in a session of `hxupdate` that only asked. The answer
for partition 0 took 11 s. In update mode this was seen in the simulator only. Any other command, command 10 included, ends
the session without a reply: to reset the unit after an abort, send command 2 first.

**Command 4 reply** (index i):

| word | content |
|---|---|
| 0 | header status of partition i: 1 valid; 4 magic wrong or size 0; 5 size > capacity × 512 (spec 09 §2.1, header fields only, no CRC) |
| 1 | version word of its header |
| 2 | the partition's kind, fixed by the unit (not read from the header): 2 for partition 0, 3 for partition 1, 6 for all others (spec 01 §5) |
| 3, 4 | 4, 0 (meaning UNVERIFIED) |
| 5 | 1 if command 5 for this index would be refused now (§7.6 twin rule), else 0 |
| 6 | 0 for every partition (meaning UNVERIFIED; ignore) |

**Command 5 descriptor** (7 words):

| word | content |
|---|---|
| 0 | partition index = record index (spec 01 §4) |
| 1 | ignored by the device (*host choice*; flags) |
| 2 | N = total words that will be sent for this partition = record header 0x010 = (size + 0x200) / 4; a real record always has N ≥ 0x80 (see below for N < 4) |
| 3, 4 | Fletcher A, B of all N words = record header 0x014 and 0x018 (spec 01 §6) |
| 5, 6 | ignored by the device (*host choice*; 0, 0 expected) |

The device does not check N at select or open, nor against the number of words sent. N matters
only at finish, which verifies N − 4 stored words. With N < 4 that count wraps around modulo 2³²:
the finish ends in a storage read error, or does not end at all (UNVERIFIED which). The session
ends without a reply and the partition stays invalid (header zero). A host must never send N < 4.
With N = 4 only the 4 header words (16 bytes) are checked and written.

**Command 5 accepted reply**, the 14 words after the 1: `0x1000`; then a key/value list, which is
the count 4 followed by 4 entries `{key, type, value}`: `{1, 1, 10000}`, `{2, 1, 10000}`,
`{3, 1, 5000}`, `{4, 2, 1}` (1 + 1 + 12 = 14 words; in order `0x1000, 4, 1, 1, 10000, 2, 1, 10000,
3, 1, 5000, 4, 2, 1`). The meanings are UNVERIFIED. `0x1000` is most likely the largest chunk in words: the maker's
program sends chunks of 4096 words, 16 KiB, and the unit takes them (*recorded*). The values 10000, 10000 and 5000 may be
time limits in milliseconds.

**Effects:**

- **5 select** stores the descriptor if accepted. A refused select leaves the stored descriptor
  unchanged. It is refused when the index is a host-firmware partition (0 or 1) whose header is
  currently valid while the header of the other one is invalid (§7.6).
- **6 open** acts on the stored descriptor: that of the last accepted select since the unit
  started. With none, it acts on partition 0. Before it replies, the unit overwrites the first 16
  bytes of the partition's header sector with zeros, so the partition is invalid from this point.
  The chunk counter is set to 0. Open does not re-check the twin rule.
- **7 chunk**: status values:

  | status | meaning | what follows |
  |---|---|---|
  | 0 | written | the expected chunk number becomes k + 1 |
  | `0xFFFFFFFE` | k is not the expected number | the device has read only the command word, k, A and B. n and the words are still in the stream and will be taken as the next requests. The host must end the session (close the stream) and start again from command 5 |
  | `0xFFFFFFFD` | the Fletcher pair of the n words differs from A, B | the chunk is discarded and the expected number is unchanged; the host may send chunk k again |
  | `0xFFFFFFFC` | storage write error | the partition content is undefined; the host must abort (command 8) and redo the partition |

  The concatenated chunk words are the partition content, the N words of the descriptor: the
  record bytes from offset 0x024 to the end as big-endian u32s (spec 01 §6), i.e. the 16-byte
  storage header, 0x1F0 zero bytes, then the image in memory form. The first 4 words (the storage
  header) reach storage only at a successful finish; every later word is stored as it arrives,
  from byte 0x10 of the header sector onward, continuing into the data area.
- **8 abort** closes the open partition (if any) without writing its header. It stays invalid. The
  unit returns to idle; the next select needs command 2 again.
- **9 finish** verifies what is stored: the Fletcher pair of the 4 header words followed by the
  N − 4 stored words (read back from header-sector byte 0x10 onward) must equal descriptor words
  3 and 4.
  - Unequal: status `0xFFFFFFFB`, and the header stays zero.
  - Equal: the unit writes the 4 kept words as the header, so the partition is valid if they form
    a valid header (spec 09 §2.1).
  - For partitions 0 and 1 it then also checks the host image (spec 02 §4.1: magic `0x230B0C5E`,
    header format 2, CRC-32 of bytes 0x34 to the end, length ≤ 4 MiB). Image header words
    0x24–0x2C must be zero: non-zero values request a further check that is UNVERIFIED. If the
    image check fails, the status is `0xFFFFFFFB` but **the header stays written**.

  In every case the partition is closed afterwards. After `0xFFFFFFFB` for partition 0 or 1, a
  host must read command 4 to learn whether the header was written.
- **10 end** closes any open partition without writing its header, returns to idle, replies, then
  resets the whole chip. The effect is that of a power-on: USB disconnects, and the unit restarts
  with the check of spec 09 §2.1. The reset happens whatever the flag. A disconnect right after
  the reply is this reset, not an error.
- **13 progress** only sets the total for the unit's progress display.

### 7.5 Checksums

Fletcher pair over a sequence of u32 words: A = B = 0; for each word w, A = (A + w) mod 2³²,
then B = (B + A) mod 2³². It is used per chunk (over that chunk's n words) and per partition
(over all N words; equal to record header 0x014/0x018, spec 01 §6). The device checks no other
checksum during an update. It does not check the record CRC (spec 01 §6), a signature, a product
code or the version. Versions matter only at start-up (spec 09 §2.1).

### 7.6 Ordering rules

A host must:

1. Open the session (§7.2). Send command 1 and check the reply. Send command 3.
2. Send command 2, then command 4 for every index 0 … count − 1, and check that the map and kinds match the
   package. Then optionally command 13. Command 4 works before command 2 too (§7.4);
   this order is the maker's program's.
3. For each partition to be written, in turn: command 5 (stop if refused); command 6 directly
   after the accepted select, never otherwise; chunks numbered from 0, each ≤ 0x1000 words
   (16 KiB), N words in all; command 9.
4. After any status other than 0, send command 8 (abort) and redo that partition from
   command 2 (after a wrong chunk number: from a new session).
5. When all partitions are done, send command 10.

**Twin rule:** partitions 0 and 1 hold the same host image. The unit refuses to select a host
partition whose header is valid while the other's is invalid, so one copy with a valid header
always exists. A host must:

- write the two host copies one at a time, each finished with status 0 and confirmed by command 4
  (status 1) before selecting the other;
- write a copy that command 4 reports invalid first (an interrupted earlier update);
- otherwise write record 1 before record 0, and the data partitions (2–15) before both host
  copies (recommended).

All 16 partitions must end with the same version word, so a package update writes every
partition. The device does not bound a write by the partition capacity (UNVERIFIED). A host must
never send more than `4 × N ≤ (capacity + 1) × 512` bytes.

### 7.7 Limits and timing

| item | value |
|---|---|
| largest chunk | 0x1000 words (16 KiB), as announced by the accepted select: the maker's program uses this size and the unit takes it (*recorded*). The device's behaviour for larger chunks is undefined |
| largest progress data (command 13) | UNVERIFIED; send no more than 1024 words |
| device stream window | 0x100 bytes: a chunk crosses the stream in several segments under §6.2 flow control |
| idle stream | keep-alive timers 1000 / 4000 ms on port 0xEF. A host that asks for keep-alive when it opens the stream must answer the unit's probes, also while it waits for a long command: otherwise the unit drops the stream after about 4 s (seen with one unit in sessions of `hxupdate` that only asked, command 4 among them). Without keep-alive: UNVERIFIED |
| command 6 | one sector write before the reply |
| command 9 | verifies the whole partition before replying: up to 0x33C0200 bytes for the largest record. Allow at least 30 s (UNVERIFIED) |
| after command 10 | the unit restarts as from power-on. USB came back after 6 to 7 minutes in the recorded updates, not within seconds: do not switch the unit off meanwhile |

### 7.8 Device contract during an update

This is what the unit guarantees about its stored state. The guarantees for the data partitions
hold whatever the computer does. The twin-rule guarantee for the host copies holds only for a
computer that follows the ordering rules of §7.6. The unit checks the twin rule at select
(command 5) only, and an open (command 6) acts on the stored descriptor without re-checking it
(§7.4). A computer that breaks §7.6 can therefore invalidate both host copies. For example:
begin, select 1, open, end (command 10; the reset clears the stored descriptor), begin, open
(no select, so partition 0) leaves both host-copy headers zero.

A replacement firmware that offers this service must give the guarantees below whatever the
computer does. It must refuse an open (no reply, session ends) unless the select directly
before it was accepted. It must also re-check the twin rule at open. "Next start" means
the next power-on or reset, including a power cut at any instant.

| moment | partition being written | next start |
|---|---|---|
| before command 6 | unchanged | as before the update |
| from command 6 until a successful command 9 | header zeroed: invalid | start-up check fails → update mode (§7.1) |
| after a successful command 9 | valid header with the new version | if any partition still has the old version, the versions differ → update mode |
| after command 8, or command 10 while open | header stays zero: invalid | update mode |
| all 16 written with status 0, then command 10 | all valid, versions equal | normal start |

- A power cut during a chunk leaves the partition with a zero header (no partly valid state):
  the header is the last thing written.
- Data partitions (2–15): any interruption is recovered by running the update again in update
  mode. This needs a host copy that starts (below).
- Host copies (0 and 1): the twin rule (§7.6) keeps at least one copy with a valid header at
  every instant, provided the host follows the order rules (with the stock firmware; a
  replacement firmware enforces it itself, above). The rule looks at headers only: a
  copy with a valid header but bad data counts as valid. Which copy the resident loader starts
  when one is invalid or has a bad CRC is UNVERIFIED (spec 02 §4.2). The time while a host copy
  is open is therefore the riskiest moment of an update: keep power and USB stable then.
- The update writes nothing outside the 16 partitions (spec 09 §2.1). It writes neither the
  resident loader (spec 02 §4.2) nor the user-data volumes (spec 09 §2.2).
- Before a unit with the stock host firmware reaches update mode at all, it brings up the panel
  controller (spec 06 §2) and reprograms it if its reported version differs from the record 3
  header. A
  record 3 whose firmware reports another version blocks both normal start and update mode
  (spec 06 §2.1 version-equality rule). The forced entry (footswitches 6 + 12) also needs the panel
  to report keys.
- When the start-up check fails, the unit may still use data partitions (for example the DSP
  boot stream, partition 2) before it shows update mode (UNVERIFIED). A damaged data partition
  may therefore affect how update mode starts.
