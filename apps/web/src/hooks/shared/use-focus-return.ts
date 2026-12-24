import { type RefObject, useCallback } from "react";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";

// Gives focus back to a control that is disabled while a save runs, once the
// save is answered, unless the user has moved focus since.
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
