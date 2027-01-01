import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { STORE_PATH } from "@/shared/constants/routes.ts";
import { Notice } from "@/web/base/form-message.tsx";
import { TextLink } from "@/web/base/typography.tsx";

function NoHealthNotice(): JSX.Element {
  const t = useTranslations();
  return (
    <Notice>
      {t("fights.noHealth")} <TextLink href={STORE_PATH}>{t("fights.healAction")}</TextLink>
    </Notice>
  );
}

export { NoHealthNotice };
