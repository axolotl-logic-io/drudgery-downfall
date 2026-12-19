import type { JSX } from "react";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import { SignInPanel } from "@/server/views/accounts/sign-in-panel.tsx";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";

function appearancePanelsFixture(): JSX.Element {
  return (
    <>
      <SitePanel links={null} />
      <SignInPanel intro={SITE_COPY.name}>{null}</SignInPanel>
    </>
  );
}

export { appearancePanelsFixture };
