import { getRequestConfig } from "next-intl/server";
import messages from "../../messages/en.json" with { type: "json" };
import { SITE_LOCALE, SITE_TIME_ZONE } from "./site-locale.ts";

// biome-ignore lint/style/noDefaultExport: next-intl reads the default export.
export default getRequestConfig(() => ({
  locale: SITE_LOCALE,
  messages,
  timeZone: SITE_TIME_ZONE,
}));
