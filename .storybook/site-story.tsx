import { type ReactNode, useEffect } from "react";
import { THEME_FONT_VARIABLES } from "@/components/features/appearance/theme-fonts.ts";
import { HeaderPanelProvider } from "@/components/features/site/header-panel-control.tsx";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { SiteTextProvider } from "@/i18n/site-text-provider.tsx";

const FONT_CLASSES = THEME_FONT_VARIABLES.split(" ");

function SiteStory({ children }: { readonly children: ReactNode }): ReactNode {
  useEffect(() => {
    document.documentElement.classList.add(...FONT_CLASSES);
  }, []);
  return (
    <SiteTextProvider>
      <NotificationProvider>
        <HeaderPanelProvider>{children}</HeaderPanelProvider>
      </NotificationProvider>
    </SiteTextProvider>
  );
}

export { SiteStory };
