# Vision BASIC source file format

Worked out from `harold.vis`, `graphics pak.vis` and `georam pak.vis` on the
Vision BASIC 1.1 disk (2,436 lines). It is an inference from those files, not
from documentation or from the loader code.

## Layout

A PRG file, but not a CBM BASIC program:

| Offset | Bytes      | Meaning                                             |
| ------ | ---------- | --------------------------------------------------- |
| 0      | `01 08`    | Load address `$0801`                                |
| 2      | 8 × `00`   | Header. Zero in all three samples; purpose unknown  |
| 10     | records    | One per source line, in ascending line-number order |
| end    | `00 00 00` | Terminator                                          |

Each line record:

| Size | Meaning                                                          |
| ---- | ---------------------------------------------------------------- |
| 2    | Line number, little-endian                                       |
| 1    | Length `n` of the content                                        |
| n    | Tokenised content, without the line number or the space after it |
| 1    | `00`                                                             |

There are no next-line pointers. Stock BASIC reads the zero pointer at `$0801`
and sees an empty program.

## Tokens

The keyword table is at `$AC31` in `VISION BASIC.VEX`: length-prefixed strings,
indexed from `$80`.

| Table index   | Encoding                   | Contents                          |
| ------------- | -------------------------- | --------------------------------- |
| `$80`–`$FB`   | one byte, the index        | BASIC V2 and the first extensions |
| `$FC`–`$13E`  | `FC`, `$80 + index - $FC`  | Extensions (`BANK` …)             |
| `$13F`–`$154` | `FF`, `$80 + index - $13F` | Editor commands (`OLD`, `COMP` …) |
| `$155` on     | `FE`, `$80 + index - $155` | 6502 mnemonics                    |

Numbers are stored as text.

## Tokenising rules

These reproduce 2,435 of the 2,436 sample lines byte for byte:

1. Nothing inside quotes is tokenised.
2. Keywords match anywhere, including inside names and `;` comments. The longest
   match wins.
3. Everything after `REM` is literal, even when `REM` is found inside a word in a
   comment (`REMAIN`).
4. After `[`, mnemonics take priority over keywords, until `]` or the end of the
   line. This includes comments on the same line.
5. `AUTO` and `PREV` are never tokenised in the samples.

The one line that differs has `SUBR` in a comment, where `SUB` was left as text.

## Open questions

- What the 8 header bytes hold, for example with modules or multiple banks.
- Whether Vision BASIC loads a file written from these rules. Not tested.
