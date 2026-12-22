// Values that the reads and writes of Zotero List passages share.

function orUndefined<T>(value: T | null): T | undefined {
  if (value === null) {
    return undefined;
  }
  return value;
}

export { orUndefined };
