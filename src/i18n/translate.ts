import type { useTranslations } from "next-intl";

type SiteMessages = typeof import("../../messages/en.json");

declare module "next-intl" {
  interface AppConfig {
    // biome-ignore lint/style/useNamingConvention: next-intl names this key.
    Locale: "en";
    // biome-ignore lint/style/useNamingConvention: next-intl names this key.
    Messages: SiteMessages;
  }
}

type Translate = ReturnType<typeof useTranslations<never>>;

export type { SiteMessages, Translate };
