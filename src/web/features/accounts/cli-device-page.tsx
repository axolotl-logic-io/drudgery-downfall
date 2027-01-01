import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { Code } from "@/web/base/typography.tsx";
import { CliAccess } from "@/web/features/accounts/cli-access.tsx";
import { CliDeviceForm } from "@/web/features/accounts/cli-device-form.tsx";
import { SignInPanel } from "@/web/features/accounts/sign-in-panel.tsx";

/** Takes the code that the CLI shows on another device. */
function CliDevicePage(access: ComponentProps<typeof CliAccess>): JSX.Element {
  const t = useTranslations();
  return (
    <SignInPanel intro={t.rich("cli.deviceIntro", { command: (chunks) => <Code>{chunks}</Code> })}>
      <CliAccess {...access} />
      <CliDeviceForm />
    </SignInPanel>
  );
}

export { CliDevicePage };
