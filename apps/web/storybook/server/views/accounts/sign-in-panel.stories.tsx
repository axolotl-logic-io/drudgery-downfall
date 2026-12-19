import type { JSX } from "react";
import { Button } from "@/client/shared/ui/button.tsx";
import { SignInPanel } from "@/server/views/accounts/sign-in-panel.tsx";
import preview from "../../../../.storybook/preview.tsx";

const SIGN_IN_INTRO = "Sign in to open your grimoires and essays.";
const SIGN_UP_INTRO =
  "Create an account to start a grimoire of your own. It takes a minute.";
const LONG_INTRO =
  "Sign in with the email address you used before. If you have not linked an address yet, ask for a sign-in link and open it on this device to finish the setup.";

function signInForm(): JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <Button className="w-full justify-center">Sign in</Button>
    </div>
  );
}

// The frame of the signed-out pages: the sign-in page, the sign-up page, and
// the page a sign-in link opens. It holds the site name, the page's intro,
// and the page's form.
const meta = preview.meta({
  title: "Views/Accounts/Sign In Panel",
  component: SignInPanel,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
  },
  args: {
    intro: SIGN_IN_INTRO,
    children: signInForm(),
  },
});

export const SignIn = meta.story({});

export const SignUp = meta.story({
  args: { intro: SIGN_UP_INTRO },
});

export const LongIntro = meta.story({
  args: { intro: LONG_INTRO },
});
