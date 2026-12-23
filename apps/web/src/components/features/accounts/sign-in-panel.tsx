import type { JSX, ReactNode } from "react";
import { FolioDivider } from "@/components/base/folio-divider.tsx";
import { Ornament } from "@/components/base/ornament.tsx";
import { Panel } from "@/components/base/panel.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { SITE_COPY } from "@/copy/shared/site.ts";

// The frame of the pages a signed-out visitor sees: the sign-in page, the
// sign-up page and the page a sign-in link opens. A narrow panel in the
// middle of the page, under the site's name and the page's intro.
function SignInPanel({
  intro,
  children,
}: {
  readonly intro: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-16 sm:px-6">
      <Panel className="w-full max-w-sm" variant="feature">
        <Stack gap={6}>
          <div className="flex flex-col items-center gap-2 text-center">
            <Ornament kind="emblem" />
            <Heading as="h1" size="site">
              {SITE_COPY.name}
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
