import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { FolioDivider } from "@/web/base/folio-divider.tsx";
import { Ornament } from "@/web/base/ornament.tsx";
import { Panel } from "@/web/base/panel.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";

function SignInPanel({
  intro,
  children,
}: {
  readonly intro: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-16 sm:px-6">
      <Panel className="w-full max-w-sm" variant="feature">
        <Stack gap={6}>
          <div className="flex flex-col items-center gap-2 text-center">
            <Ornament kind="emblem" />
            <Heading as="h1" size="site">
              {t("site.name")}
            </Heading>
            <FolioDivider />
            <p className="w-full text-start wrap-anywhere text-muted">
              {intro}
            </p>
          </div>
          {children}
        </Stack>
      </Panel>
    </div>
  );
}

export { SignInPanel };
