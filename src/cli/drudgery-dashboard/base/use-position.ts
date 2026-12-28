import { type Key, useInput } from "ink";
import { useState } from "react";

function within(position: number, count: number): number {
  return Math.max(0, Math.min(position, count - 1));
}

function moved(
  key: Key,
  position: number,
  { count, page }: PositionLimits,
): number {
  if (key.upArrow) {
    return position - 1;
  }
  if (key.downArrow) {
    return position + 1;
  }
  if (key.pageUp) {
    return position - page;
  }
  if (key.pageDown) {
    return position + page;
  }
  if (key.home) {
    return 0;
  }
  return key.end ? count - 1 : position;
}

interface PositionLimits {
  readonly count: number;
  /** How far Page Up and Page Down go. */
  readonly page: number;
}

/** A place in a list, which the arrow and page keys move. */
function usePosition(limits: PositionLimits, start = 0): number {
  const [position, setPosition] = useState<number>(start);
  useInput((_input, key) => {
    setPosition((before) =>
      within(moved(key, within(before, limits.count), limits), limits.count),
    );
  });
  // A refresh can make the list shorter.
  return within(position, limits.count);
}

export { usePosition };
