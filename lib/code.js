"use strict";

// Line-level parsing of Vision BASIC source. Kept free of the `vscode` module
// so it can be tested with plain Node.
//
// Vision BASIC is usually written crunched (`GOSUB9200`, `THEN10100`,
// `BNE9270`), so nothing here may rely on a word boundary after a keyword.

/**
 * Blank out strings and comments, preserving length so offsets still line up.
 * `;` starts a comment only at the start of a statement or inside a `[...]`
 * assembler statement; elsewhere it is the PRINT separator.
 */
function maskLine(text) {
  const out = text.split("");
  const blank = (from, to) => out.fill(" ", from, to);
  const numbered = /^\s*\d*/.exec(text)[0].length;
  let asm = false;
  let previous = ""; // last significant code character on this line

  for (let i = numbered; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      const close = text.indexOf('"', i + 1);
      const end = close < 0 ? text.length : close + 1;
      blank(i, end);
      i = end - 1;
      previous = '"';
      continue;
    }
    if (c === ";" && (asm || previous === "" || previous === ":")) {
      blank(i, text.length);
      break;
    }
    if (text.slice(i, i + 3).toUpperCase() === "REM") {
      blank(i + 3, text.length);
      break;
    }
    if (c === "[") asm = true;
    else if (c === "]") asm = false;
    if (c !== " " && c !== "\t") previous = c;
  }
  return out.join("");
}

// Each pattern captures (head)(arguments). `which` says which arguments are
// line numbers: "all" of them, or only the Nth.
const NUMBER_LIST = "((?:\\s*\\d+\\s*,)*\\s*\\d+)";
const LINE_REFERENCES = [
  { head: "GOTO|GOSUB|THEN|ELSE|RESTORE", which: "all" },
  { head: "DESC|TRAP|DO(?!UBLE)", which: 1 },
  { head: "INTERRUPT", which: 2 },
  // Branches and jumps in `[...]` may target a BASIC line number.
  { head: "JMP|JSR|BCC|BCS|BEQ|BMI|BNE|BPL|BVC|BVS", which: 1 },
].map(({ head, which }) => ({
  re: new RegExp(`(${head})${NUMBER_LIST}`, "gi"),
  which,
}));

// POINT var=line  /  POINT TAG a=line,TAG b=line
const POINT_STATEMENT = /POINT[^:]*/gi;

/** Every line-number reference on a line, as {start, end, value}. */
function findLineReferences(text) {
  const code = maskLine(text);
  const refs = [];
  const add = (start, value) =>
    refs.push({ start, end: start + value.length, value });

  for (const { re, which } of LINE_REFERENCES) {
    for (const m of code.matchAll(re)) {
      const argsAt = m.index + m[1].length;
      let index = 0;
      for (const n of m[2].matchAll(/\d+/g)) {
        index += 1;
        if (which === "all" || which === index) add(argsAt + n.index, n[0]);
      }
    }
  }
  for (const m of code.matchAll(POINT_STATEMENT)) {
    for (const n of m[0].matchAll(/=\s*(\d+)/g)) {
      add(m.index + n.index + n[0].length - n[1].length, n[1]);
    }
  }
  return refs.sort((a, b) => a.start - b.start);
}

/** Renumber one line and every line-number reference it contains. */
function renumberLine(text, map) {
  let out = text;
  // Right to left so earlier offsets stay valid.
  for (const ref of findLineReferences(text).reverse()) {
    const next = map.get(ref.value);
    if (next) out = out.slice(0, ref.start) + next + out.slice(ref.end);
  }
  return out.replace(/^(\s*)(\d+)/, (_, ws, n) => ws + (map.get(n) || n));
}

/**
 * The longest name in `names` that `word` starts with, or null. Variable names
 * may not start with a keyword, so `MOB0` is `MOB` followed by `0`.
 */
function keywordPrefix(word, names) {
  const upper = word.toUpperCase();
  for (let length = upper.length; length > 1; length--) {
    const head = upper.slice(0, length);
    if (names.has(head)) return head;
  }
  return null;
}

module.exports = {
  maskLine,
  findLineReferences,
  renumberLine,
  keywordPrefix,
};
