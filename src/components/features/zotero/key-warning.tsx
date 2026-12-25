import type { JSX } from "react";
import { TextLink } from "@/components/base/typography.tsx";
import { ZOTERO_KEYS_URL } from "@/constants/features/zotero/zotero.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

// Says that a key the site gave up may still work, and links to where its owner
// can revoke it.
function KeyWarning({ children }: { readonly children: string }): JSX.Element {
  return (
    <>
      {children}{" "}
      <TextLink
        as="a"
        href={ZOTERO_KEYS_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        {ZOTERO_COPY.setup.checkKeys}
      </TextLink>
    </>
  );
}

export { KeyWarning };
