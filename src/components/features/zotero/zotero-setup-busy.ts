"use client";

import { createContext, use, useEffect } from "react";

const ZoteroSetupBusyContext = createContext<
  ((busy: boolean) => void) | undefined
>(undefined);
ZoteroSetupBusyContext.displayName = "Zotero Setup Busy";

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
