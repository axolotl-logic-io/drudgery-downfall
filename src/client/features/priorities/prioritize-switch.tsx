"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { setPrioritizeAction } from "@/actions/features/priorities/priority-actions.ts";
import { SettingSwitch } from "@/client/features/accounts/setting-switch.tsx";

function PrioritizeSwitch({ isOn }: { readonly isOn: boolean }): JSX.Element {
  const t = useTranslations();
  return (
    <SettingSwitch
      failed={t("priorities.switchFailed")}
      hint={t("priorities.switchHint")}
      isOn={isOn}
      label={t("priorities.switchLabel")}
      name="prioritize"
      save={setPrioritizeAction}
    />
  );
}

export { PrioritizeSwitch };
