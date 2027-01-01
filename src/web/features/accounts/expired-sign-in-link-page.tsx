import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { SIGN_IN_LINK_MINUTES } from "@/shared/constants/accounts.ts";
import {
  ExpiredLinkPanel,
  type ExpiredLinkProps,
} from "@/web/features/accounts/expired-link-panel.tsx";

function ExpiredSignInLinkPage(props: ExpiredLinkProps): JSX.Element {
  const t = useTranslations();
  return (
    <ExpiredLinkPanel intro={t("linkPage.expiredSignIn")} {...props}>
      {t("linkPage.expiredSignInNext", { minutes: SIGN_IN_LINK_MINUTES })}
    </ExpiredLinkPanel>
  );
}

export { ExpiredSignInLinkPage };
