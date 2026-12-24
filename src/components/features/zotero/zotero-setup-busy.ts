"use client";

import { createContext, use, useEffect } from "react";

// How the dialog around Zotero setup hears that one of its forms is being
// sent, so it can stay open until then. The page renders setup on the server,
// so the dialog can't pass the forms a callback.
const ZoteroSetupBusyContext = createContext<
  ((busy: boolean) => void) | undefined
>(undefined);
ZoteroSetupBusyContext.displayName = "Zotero Setup Busy";

// Tells the dialog, when there is one, whether this form is being sent.
function useReportSetupBusy(isBusy: boolean): void {
  const report = use(ZoteroSetupBusyContext);
  useEffect(() => {
    report?.(isBusy);
    return (): void => {
      report?.(false);
    };
  }, [isBusy, report]);
}

export { useReportSetupBusy, ZoteroSetupBusyContext as ZoteroSetupBusy };
