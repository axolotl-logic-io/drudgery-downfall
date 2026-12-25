import { useCallback, useLayoutEffect, useRef } from "react";

type FindTarget = () => HTMLElement | null | undefined;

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
