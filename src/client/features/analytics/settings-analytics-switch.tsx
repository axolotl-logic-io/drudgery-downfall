"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { setAnalyticsAction } from "@/actions/features/analytics/analytics-setting-action.ts";
import { SettingSwitch } from "@/client/features/accounts/setting-switch.tsx";
import { startUsage } from "@/client/features/analytics/usage-queue.ts";

function startWhenOn(isOn: boolean): void {
  if (isOn) {
    startUsage();
  }
}

function AnalyticsSwitch({ isOn }: { readonly isOn: boolean }): JSX.Element {
  const t = useTranslations();
  return (
    <SettingSwitch
      failed={t("analytics.switchFailed")}
      hint={t("analytics.switchHint")}
      isOn={isOn}
      label={t("analytics.switchLabel")}
      name="analytics"
      onSaved={startWhenOn}
      save={setAnalyticsAction}
    />
  );
}

export { AnalyticsSwitch };
