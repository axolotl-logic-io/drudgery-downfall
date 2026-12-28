// Mulberry32. A seed makes each run repeatable, which Math.random can't do.
function seededRandom(seed: number): () => number {
  let state = seed;
  // biome-ignore-start lint/suspicious/noBitwiseOperators: the generator mixes bits
  // biome-ignore-start lint/style/noMagicNumbers: the generator's own constants
  return (): number => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
  // biome-ignore-end lint/style/noMagicNumbers: the generator's own constants
  // biome-ignore-end lint/suspicious/noBitwiseOperators: the generator mixes bits
}

export { seededRandom };
