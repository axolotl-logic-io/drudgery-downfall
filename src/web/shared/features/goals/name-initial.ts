const CHARACTERS = new Intl.Segmenter("en", { granularity: "grapheme" });

function nameInitial(name: string): string {
  const [first] = CHARACTERS.segment(name.trim());
  return first?.segment.toUpperCase() ?? "";
}

export { nameInitial };
