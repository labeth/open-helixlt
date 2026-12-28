# Writing tests: what ours tend to miss

<!-- ENGMODEL-OWNER-UNIT: FU-FAM-PROVENANCE -->

We put faults into the code on purpose, drawn by lot, and look whether the complete run notices. In two samples of 40
it noticed 35 each time. What came through, there and in the smaller samples before, falls into the kinds below. Each
has one rule. Read them before you write a test, and once more before you call it done.

## The input hides the fault

| Kind | What came through | Rule |
|---|---|---|
| Two sides alike | the right channel faded with the value of the left; both had the same signal | Give every channel, slot and side a value of its own. |
| The harmless value | the last word was not limited, and in the test it lay exactly at the limit | Choose inputs for which the right code and the likely wrong code give different results. |
| One start only | a wrong mask left the register right, because the simulator starts with the reset value | Set what the code finds before it runs: several values, one with every bit set. |
| A kinder world | the browser of the tests allows sound without a click | Run at least one test with the rules of the real place: the browser's, the drive's, the clock's. |
| A place without a signal | one side of the USB input was not connected | Feed every source alone and look at every output. |

## The expectation is too wide

| Kind | What came through | Rule |
|---|---|---|
| Room in a limit | a report came late, and the limit left room for it | Take the limit from the requirement, write the measured value beside it, and give a reason for the room. |
| The last step | `<` for `<=` at a count or a size | Test one step below the limit, at it, and one above. |
| Nearly the goal | a control stopped a rounding error beside its value | Where the text says "the value", compare for equality. |
| Only slower | a list was searched again in every block, and the sound was right | If work must end, count it or measure it. |

## Nobody looks there

| Kind | What came through | Rule |
|---|---|---|
| Figures for people | a longest time that never starts anew | Compare every word of a report, in two reports one after the other. |
| Marks for others | the drive no longer told a computer that its free space is not known | List who else reads what we write, and check it with their eyes. |
| What stays on | the line that takes a notice away was gone | For everything that comes on, test each way in which it must go off. |
| The picture | an area was no longer filled | Compare a drawn picture, not the option that asks for it. |
| Repairs | code that mends a damaged state did nothing | Damage the state in the test, and look at the time and the text too, not only at the sound. |
| Registers of the caller | a function in assembly did not give one back | Call it with every register full and compare all of them. |

## Only one way is tried

| Kind | What came through | Rule |
|---|---|---|
| "Or" and "and" | a check of length or place, never tried with one of the two wrong | For each part of a condition, one case that this part alone decides. |
| A list from parts | the logs of the later starts were left out | For each part, one case where only that part holds the finding. |
| A choice | the loudest sound was taken for the one that adds most | Try a case in which the two rules choose differently. |

## A test that cannot fail

- It fails when it has compared nothing, when a value is no finite number, and when a tool or a file is missing.
- It does not skip itself without a word. The complete run counts what was skipped.
- Break the code once for each rule that the test holds, and see it fail for that reason. A fault that does not build
  turns everything red and proves nothing.
- Write it from the requirement. A test that repeats the code repeats its mistakes.
- When a fault came through, look for its siblings: the same kind in other places, not only the one line.

## What a green run does not say

Every test runs in the simulator or on a computer. The state and the known gaps stand in [status.md](status.md), the
dangers in [safety.md](safety.md). Nothing of ours is called ready for a real unit before the known faults that can harm
a unit or ears are mended, and before the list of what is not known on a real unit has been gone through with a meter.
