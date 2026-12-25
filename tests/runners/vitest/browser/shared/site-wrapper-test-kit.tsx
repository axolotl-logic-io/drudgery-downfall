import type { ReactNode } from "react";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { SiteTextProvider } from "@/i18n/site-text-provider.tsx";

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
