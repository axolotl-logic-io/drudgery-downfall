import { fn } from "storybook/test";
import { LinkRequestForm } from "@/client/features/accounts/link-request-form.tsx";
import type { LinkRequestState } from "@/shared/contracts/accounts/link-request-state.ts";
import { LOGIN_COPY } from "@/shared/presentation/copy/login.ts";
import preview from "../../../../.storybook/preview.tsx";

function sendLink(
  _previous: LinkRequestState,
  formData: FormData,
): Promise<LinkRequestState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email.includes("@")) {
    return Promise.resolve({
      kind: "invalid",
      field: "email",
      email,
      message: "Enter a valid email address.",
    });
  }
  return Promise.resolve({
    kind: "sent",
    email,
    message: "Check your email for a sign-in link.",
  });
}

const meta = preview.meta({
  title: "Features/Accounts/Link Request Form",
  component: LinkRequestForm,
  tags: ["autodocs"],
  args: {
    action: fn(sendLink),
  },
});

export const SignIn = meta.story({
  args: {
    words: {
      emailLabel: LOGIN_COPY.emailLabel,
      send: LOGIN_COPY.send,
      sending: LOGIN_COPY.sending,
    },
  },
});

export const SignUp = meta.story({
  args: {
    clearOnSent: true,
    words: {
      emailLabel: LOGIN_COPY.emailLabel,
      send: LOGIN_COPY.send,
      sending: LOGIN_COPY.sending,
    },
  },
});
