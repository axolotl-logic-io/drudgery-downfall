function requireCondition(isMet: boolean, message: string): asserts isMet {
  if (!isMet) {
    throw new Error(message);
  }
}

export { requireCondition };
