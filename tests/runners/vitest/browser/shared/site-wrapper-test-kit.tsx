import type { ReactNode } from "react";
import { SiteTextProvider } from "@/i18n/site-text-provider.tsx";
import { NotificationProvider } from "@/web/features/site/notification.tsx";

function SiteWrapper({
  children,
}: {
  readonly children: ReactNode;
}): ReactNode {
  return (
    <SiteTextProvider>
      <NotificationProvider>{children}</NotificationProvider>
    </SiteTextProvider>
  );
}

export { SiteWrapper };
