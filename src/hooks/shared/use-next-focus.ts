import { useCallback, useLayoutEffect, useRef } from "react";

type FindTarget = () => HTMLElement | null | undefined;

// Moves focus once an update has drawn or enabled its target. The function
// takes how to find the target, and waits while isReady is false.
function useNextFocus(isReady = true): (find: FindTarget) => void {
  const findRef = useRef<FindTarget | undefined>(undefined);
  useLayoutEffect(() => {
    const find = findRef.current;
    if (isReady && find !== undefined) {
      findRef.current = undefined;
      find()?.focus();
    }
  });
  return useCallback((find: FindTarget): void => {
    findRef.current = find;
  }, []);
}

export { useNextFocus };
