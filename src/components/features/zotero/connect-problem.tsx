import type { JSX } from "react";
import { Alert } from "@/components/base/form-message.tsx";
import { KeyWarning } from "@/components/features/zotero/key-warning.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { ZoteroOutcome } from "@/domain/features/zotero/zotero-setup.ts";

const COPY: typeof ZOTERO_COPY.setup = ZOTERO_COPY.setup;

// What the user has to do about their Zotero keys once Zotero sent them back:
// connect again with library access, or check that their earlier key is revoked.
function ConnectProblem({
  outcome,
}: {
  readonly outcome: ZoteroOutcome | undefined;
}): JSX.Element | undefined {
  if (outcome === "no-library") {
    return <Alert>{COPY.noLibrary}</Alert>;
  }
  if (outcome === "earlier-key-kept") {
    return (
      <Alert>
        <KeyWarning>{COPY.earlierKeyKept}</KeyWarning>
      </Alert>
    );
  }
  return undefined;
}

export { ConnectProblem };
