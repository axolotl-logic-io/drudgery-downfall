import { useSyncExternalStore } from "react";

function subscribeToNothing(): () => void {
  return (): void => {
    // Nothing to unsubscribe.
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

function useSettling(): "" | undefined {
  const isHydrated = useIsHydrated();
  if (isHydrated) {
    return undefined;
  }
  return "";
}

const HYDRATED_ATTRIBUTE = "data-hydrated";

export { HYDRATED_ATTRIBUTE, useIsHydrated, useSettling };
