import { type RefObject, useCallback } from "react";
import { useNextFocus } from "@/client/shared/use-next-focus.ts";

function useFocusReturn(
  isReady: boolean,
): (control: RefObject<HTMLElement | null>) => void {
  const focusNext = useNextFocus(isReady);
  return useCallback(
    (control: RefObject<HTMLElement | null>): void => {
      focusNext(() =>
        document.activeElement === document.body ? control.current : null,
      );
    },
    [focusNext],
  );
}

export { useFocusReturn };
