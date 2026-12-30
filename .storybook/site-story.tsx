import { type ReactNode, useEffect } from "react";
import { SiteTextProvider } from "@/i18n/site-text-provider.tsx";
import { THEME_FONT_VARIABLES } from "@/web/features/appearance/theme-fonts.ts";
import { HeaderPanelProvider } from "@/web/features/site/header-panel-control.tsx";
import { NotificationProvider } from "@/web/features/site/notification.tsx";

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
