import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { TextLink } from "@/components/base/typography.tsx";
import { ZOTERO_KEYS_URL } from "@/constants/features/zotero/zotero.ts";

function KeyWarning({ children }: { readonly children: string }): JSX.Element {
  const t = useTranslations();
  return (
    <>
      {children}{" "}
      <TextLink
        as="a"
        href={ZOTERO_KEYS_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("zotero.setup.checkKeys")}
      </TextLink>
    </>
  );
}

export { KeyWarning };
