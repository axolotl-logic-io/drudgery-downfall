"use client";

import { NextIntlClientProvider } from "next-intl";
import type { JSX, ReactNode } from "react";
import messages from "../../messages/en.json" with { type: "json" };
import { SITE_LOCALE, SITE_TIME_ZONE } from "./site-locale.ts";

function SiteTextProvider({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <NextIntlClientProvider
      locale={SITE_LOCALE}
      messages={messages}
      timeZone={SITE_TIME_ZONE}
    >
      {children}
    </NextIntlClientProvider>
  );
}

export { SiteTextProvider };
