# Owner review

Items that the owner reviews from time to time. What has to be settled before the repository is public is in
[publication-blockers.md](publication-blockers.md).

## Vendor and product names (ADR-FAM-NOMINATIVE-NAMES)

This repository may name the target hardware (product identification, with the trademark notice
in README.md) and carry interop literals a host must match. The other repositories hold the notice of the README, word for
word, and no other name. Every
occurrence is listed here; a new one is added with its reason before it is merged.

The USB strings of spec 08 §2 (manufacturer and product strings the device reports) are among them, because a host
matches them exactly.

| where | text |
|---|---|
| `README.md:11` | This is an independent, unofficial project for the Line 6 Helix LT. It is not affiliated with, |
| `README.md:12` | endorsed by or approved by Line 6 or Yamaha Guitar Group. Line 6 and Helix are trademarks of their |
| `README.md:21` | An open, independent firmware for the Line 6 Helix LT hardware: a multi-instrument audio |
| `specs/00-overview.md:13` | \| Product \| Line 6 Helix LT guitar processor; the formats are checked against update package 3.80.0 \| |
| `specs/00-overview.md:21` | \| Control I/O \| MIDI DIN on UART1, expression pedals on ADC0, EXT AMP outputs, L6 LINK on USART3 (spec 10) \| |
| `specs/00-overview.md:33` | L6 LINK ◀── USART3 ──▶│                         knobs, joystick│ |
| `specs/02-host-controller.md:173` | \| USART3 \| 0x400C2000 \| L6 LINK control, 230 400 baud \| 10 \| |
| `specs/05-audio-io.md:80` | \| L6 LINK (AES/EBU) \| out \| 2 \| 2 (spec 10 §5) \| |
| `specs/08-usb.md:49` | \| 1 \| `LINE 6` \| |
| `specs/10-control-io.md:3` | MIDI DIN, expression pedals, EXT AMP switching, L6 LINK and the related outputs, as the host MCU |
| `specs/10-control-io.md:17` | \| L6 LINK control data \| USART3 \| 230 400 baud, 8N1 (§5) \| |
| `specs/10-control-io.md:143` | ## 5. L6 LINK |
| `specs/10-control-io.md:145` | L6 LINK is an AES/EBU connection on an XLR jack to Line 6 powered speakers and amplifiers. The |
| `specs/README.md:7` | Implementable descriptions in our own words of the Line 6 Helix LT hardware and its interfaces, |
| `specs/README.md:45` | \| 10 \| `10-control-io.md` \| MIDI DIN and its public CC map, pedals, host-read switches, EX |
