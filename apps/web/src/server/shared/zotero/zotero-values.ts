// Values the Zotero Collection list stores share, whether they read or write
// them.

function orUndefined<T>(value: T | null): T | undefined {
  if (value === null) {
    return undefined;
  }
  return value;
}

export { orUndefined };
