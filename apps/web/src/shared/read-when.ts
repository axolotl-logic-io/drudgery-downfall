// Read only when the page needs it; otherwise there is nothing to read.
function readWhen<T>(
  isNeeded: boolean,
  read: () => Promise<T>,
): Promise<T> | undefined {
  if (!isNeeded) {
    return undefined;
  }
  return read();
}

export { readWhen };
