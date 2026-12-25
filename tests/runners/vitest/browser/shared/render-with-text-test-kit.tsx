import type { ReactNode } from "react";
import { render as renderBare } from "vitest-browser-react";
import { SiteTextProvider } from "@/i18n/site-text-provider.tsx";

function render(ui: ReactNode): ReturnType<typeof renderBare> {
  return renderBare(ui, { wrapper: SiteTextProvider });
}

export { render };
