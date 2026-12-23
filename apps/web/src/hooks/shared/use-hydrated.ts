// Whether the page is in the browser and hydrated: false while the server
// renders and while the browser hydrates its HTML, true from then on.
import { useSyncExternalStore } from "react";

function subscribeToNothing(): () => void {
  return (): void => {
    // Whether the page is hydrated never changes once it is.
  };
}

function isHydratedInBrowser(): boolean {
  return true;
}

function isHydratedOnServer(): boolean {
  return false;
}

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    isHydratedInBrowser,
    isHydratedOnServer,
  );
}

// The value of data-settling for an element that changes once it has
// hydrated: set while it shows the server's HTML. React renders a hydrated
// part again at once with what only the browser knows, such as the screen's
// width or a stored draft, as a synchronous update, and runs that render's
// effects before it returns. So by the time the attribute has gone, the
// element shows what it will keep showing, and a panel it restores is open.
function useSettling(): "" | undefined {
  const isHydrated = useIsHydrated();
  if (isHydrated) {
    return undefined;
  }
  return "";
}

// The attribute HydrationMark (hydration-mark.tsx) puts on <html> once the
// site layout has hydrated. Tests wait for it before they use a control that
// works only with its handlers.
const HYDRATED_ATTRIBUTE = "data-hydrated";

export { HYDRATED_ATTRIBUTE, useIsHydrated, useSettling };
