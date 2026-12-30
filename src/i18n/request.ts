import { getRequestConfig } from "next-intl/server";
import messages from "../../messages/en.json" with { type: "json" };
import { SITE_LOCALE, SITE_TIME_ZONE } from "./site-locale.ts";

export default getRequestConfig(() => ({
  locale: SITE_LOCALE,
  messages,
  timeZone: SITE_TIME_ZONE,
}));
