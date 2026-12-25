import { type ReactNode, useEffect } from "react";
import { THEME_FONT_VARIABLES } from "@/components/features/appearance/theme-fonts.ts";
import { HeaderPanelProvider } from "@/components/features/site/header-panel-control.tsx";
import { NotificationProvider } from "@/components/features/site/notification.tsx";

const FONT_CLASSES = THEME_FONT_VARIABLES.split(" ");

function SiteStory({ children }: { readonly children: ReactNode }): ReactNode {
  useEffect(() => {
    document.documentElement.classList.add(...FONT_CLASSES);
  }, []);
  return (
    <NotificationProvider>
      <HeaderPanelProvider>{children}</HeaderPanelProvider>
    </NotificationProvider>
  );
}

export { SiteStory };
