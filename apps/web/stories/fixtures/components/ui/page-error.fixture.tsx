import type { JSX } from "react";
import { PageHeader } from "@/client/features/site/page-header.tsx";
import { TrailBand } from "@/server/views/site/trail-band.tsx";

import {
  pageErrorFixture,
  UNRECOGNISED_FAILURE,
} from "../../../features/site/page-error.fixture.tsx";

function pageErrorWithHeaderFixture({
  noRetry,
}: {
  readonly noRetry: () => void;
}): JSX.Element {
  return (
    <>
      <PageHeader trail={<TrailBand items={[{ label: "Settings" }]} />} />
      <main>
        {pageErrorFixture({ error: UNRECOGNISED_FAILURE, retry: noRetry })}
      </main>
    </>
  );
}

export { pageErrorWithHeaderFixture };
