import type { useTranslations } from "next-intl";

type SiteMessages = typeof import("../../messages/en.json");

declare module "next-intl" {
  interface AppConfig {
    Locale: "en";
    Messages: SiteMessages;
  }
}

type Translate = ReturnType<typeof useTranslations<never>>;

export type { SiteMessages, Translate };
