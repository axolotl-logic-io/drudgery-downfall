import type { JSX, ReactNode } from "react";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import { Ornament } from "@/shared/presentation/ui/ornament.tsx";
import { Panel } from "@/shared/presentation/ui/panel.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";

// The frame of the pages a signed-out visitor sees: the sign-in page, the
// sign-up page and the page a sign-in link opens. A narrow panel in the
// middle of the page, under the site's name and the page's intro.
export function SignInPanel({
  intro,
  children,
}: {
  readonly intro: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-16 sm:px-6">
      <Panel className="flex w-full max-w-sm flex-col gap-6" emphasis="feature">
        <div className="flex flex-col items-center gap-2 text-center">
          <Ornament kind="emblem" />
          <Heading as="h1" size="site">
            {SITE_COPY.name}
          </Heading>
          <FolioDivider />
          <p className="wrap-anywhere w-full text-start text-muted">{intro}</p>
        </div>
        {children}
      </Panel>
    </div>
  );
}
