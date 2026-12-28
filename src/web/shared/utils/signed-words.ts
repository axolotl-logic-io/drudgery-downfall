const SIGNED_WORDS = new Intl.NumberFormat("en", { signDisplay: "exceptZero" });

function signedWords(words: number): string {
  if (words < 0) {
    return `−${SIGNED_WORDS.format(-words).slice(1)}`;
  }
  return SIGNED_WORDS.format(words);
}

export { signedWords };
