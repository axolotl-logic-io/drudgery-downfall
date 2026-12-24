// The rules that every short text shares: it is on one line, and its length
// counts UTF-16 code units, as an input's maxLength does, so the browser and
// the server agree. An emoji takes 2 or more. A name's field has no maxLength,
// which would cut a pasted name short without a word: it states the limit, and
// a longer name stays in it with what is wrong.

// Any line break, including Unicode's line and paragraph separators.
const LINE_BREAK = /[\r\n\u2028\u2029]/u;

// Whether text is at most max long. Zod's own max counts code points, so a
// schema refines with this instead.
function isWithinLength(text: string, max: number): boolean {
  return text.length <= max;
}

export { isWithinLength, LINE_BREAK };
