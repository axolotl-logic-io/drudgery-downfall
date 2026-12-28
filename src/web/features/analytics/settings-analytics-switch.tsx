"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, useOptimistic, useState } from "react";
import { setAnalyticsAction } from "@/actions/features/analytics/analytics-setting-action.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { SettingChoice } from "@/web/base/setting-choice.tsx";
import { startUsage } from "@/web/features/analytics/usage-queue.ts";
import { useRequest } from "@/web/shared/use-request.ts";

function AnalyticsSwitch({ isOn }: { readonly isOn: boolean }): JSX.Element {
  const t = useTranslations();
  const { request } = useRequest(t("analytics.switchFailed"));
  const [saved, setSaved] = useState(isOn);
  const [shown, showChoice] = useOptimistic(saved);

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const choice = event.currentTarget.checked;
    reportAsyncEventFailure(
      request(
        async (): Promise<ActionResult> => {
          const result = await setAnalyticsAction(choice);
          if (result.kind === "saved") {
            setSaved(choice);
            if (choice) {
              startUsage();
            }
          }
          return result;
        },
        () => {
          showChoice(choice);
        },
      ),
    );
  }

  return (
    <SettingChoice
      checked={shown}
      hint={t("analytics.switchHint")}
      label={t("analytics.switchLabel")}
      name="analytics"
      onChange={choose}
    />
  );
}

export { AnalyticsSwitch };
