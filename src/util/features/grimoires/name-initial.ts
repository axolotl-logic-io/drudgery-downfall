const CHARACTERS = new Intl.Segmenter("en", { granularity: "grapheme" });

// The first character of a person's or a grimoire's name, for its seal: a
// whole one, such as an emoji or a letter with its accent, and a capital.
function nameInitial(name: string): string {
  const [first] = CHARACTERS.segment(name.trim());
  return first?.segment.toUpperCase() ?? "";
}

export { nameInitial };
