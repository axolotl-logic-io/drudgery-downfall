import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { ContinueForm } from "@/web/features/accounts/continue-form.tsx";
import { SignInPanel } from "@/web/features/accounts/sign-in-panel.tsx";

/** What an emailed sign-in link opens. */
function SignInLinkPage(link: ComponentProps<typeof ContinueForm>): JSX.Element {
  const t = useTranslations();
  return (
    <SignInPanel
      intro={link.signup === undefined ? t("linkPage.intro") : t("linkPage.signupIntro")}
    >
      <ContinueForm {...link} />
    </SignInPanel>
  );
}

export { SignInLinkPage };
