import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";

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
  component: LinkRequestForm,
  args: {
    action: fn(sendLink),
  },
});

export const Default = meta.story({});
