import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SIGN_IN_LINK_MINUTES } from "@/constants/features/accounts/accounts.ts";
import { EMAIL_FIELD } from "@/domain/features/accounts/email.ts";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";

function sendLink(
  _previous: LinkRequestState,
  formData: FormData,
): Promise<LinkRequestState> {
  const email = String(formData.get("email") ?? "");
  if (!EMAIL_FIELD.safeParse(email).success) {
    return Promise.resolve({
      kind: "invalid",
      field: "email",
      email,
      message: t("login.needsEmail"),
    });
  }
  return Promise.resolve({
    kind: "sent",
    email,
    message: t("login.checkEmail", { minutes: SIGN_IN_LINK_MINUTES }),
  });
}

async function send(
  { canvas, userEvent }: PlayContext,
  email: string,
): Promise<void> {
  await userEvent.type(
    canvas.getByRole("textbox", { name: t("login.emailLabel") }),
    email,
  );
  await userEvent.click(canvas.getByRole("button", { name: t("login.send") }));
}

const meta = preview.meta({
  component: LinkRequestForm,
  args: {
    action: fn(sendLink),
  },
});

export const Default = meta.story({});

export const Invalid = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await send(context, "maren@example");
    await context.canvas.findByText(t("login.needsEmail"));
  },
});

export const Sent = meta.story({
  play: async (context: PlayContext): Promise<void> => {
    await send(context, "maren@example.com");
    await context.canvas.findByText(
      t("login.checkEmail", { minutes: SIGN_IN_LINK_MINUTES }),
    );
  },
});
