import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { FolioDivider } from "@/components/base/folio-divider.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { AnalyticsSwitch } from "@/components/features/analytics/settings-analytics-switch.tsx";
import { ExportButton } from "@/components/features/analytics/settings-export-button.tsx";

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
