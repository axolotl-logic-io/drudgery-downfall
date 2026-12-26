import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { FolioDivider } from "@/client/base/folio-divider.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { AnalyticsSwitch } from "@/client/features/analytics/settings-analytics-switch.tsx";
import { ExportButton } from "@/client/features/analytics/settings-export-button.tsx";

function AnalyticsSettings({
  isOn,
  isAdmin,
}: {
  readonly isOn: boolean;
  readonly isAdmin: boolean;
}): JSX.Element {
  const t = useTranslations();
  return (
    <Stack className="max-w-prose" gap={4}>
      <p className="text-muted">{t("analytics.explanation")}</p>
      <AnalyticsSwitch isOn={isOn} />
      <FolioDivider />
      <ExportButton />
      {isAdmin === true && <ExportButton isEveryone={true} />}
    </Stack>
  );
}

export { AnalyticsSettings };
