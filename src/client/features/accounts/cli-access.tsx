import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Stack } from "@/client/base/stack.tsx";
import { CLI_DAYS, type CLI_PERMISSIONS } from "@/shared/constants/cli.ts";

/** Says whose account the CLI gets, what it can do there, and for how long. */
function CliAccess({
  email,
  permissions,
}: {
  readonly email: string;
  readonly permissions: readonly (typeof CLI_PERMISSIONS)[number][];
}): JSX.Element {
  const t = useTranslations();
  return (
    <Stack gap={3}>
      <p className="wrap-anywhere">{t("cli.account", { email })}</p>
      <Stack gap={1}>
        <p>{t("cli.permissionsHeading")}</p>
        <ul className="list-disc ps-6">
          {permissions.map((permission) => (
            <li key={permission}>{t(`cli.permissions.${permission}`)}</li>
          ))}
        </ul>
      </Stack>
      <p className="text-sm text-muted">
        {t("cli.duration", { days: CLI_DAYS })}
      </p>
    </Stack>
  );
}

export { CliAccess };
