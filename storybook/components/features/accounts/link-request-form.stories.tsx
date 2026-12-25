import type { StoryContext } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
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
      message: LOGIN_COPY.needsEmail,
    });
  }
  return Promise.resolve({
    kind: "sent",
    email,
    message: LOGIN_COPY.checkEmail,
  });
}

async function send(
  { canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">,
  email: string,
): Promise<void> {
  await userEvent.type(
    canvas.getByRole("textbox", { name: LOGIN_COPY.emailLabel }),
    email,
  );
  await userEvent.click(canvas.getByRole("button", { name: LOGIN_COPY.send }));
}

const meta = preview.meta({
  component: LinkRequestForm,
  args: {
    action: fn(sendLink),
  },
});

export const Default = meta.story({});

export const Invalid = meta.story({
  play: async (
    context: Pick<StoryContext, "canvas" | "userEvent">,
  ): Promise<void> => {
    // The browser takes this address, and the site refuses it.
    await send(context, "maren@example");
    await context.canvas.findByText(LOGIN_COPY.needsEmail);
  },
});

export const Sent = meta.story({
  play: async (
    context: Pick<StoryContext, "canvas" | "userEvent">,
  ): Promise<void> => {
    await send(context, "maren@example.com");
    await context.canvas.findByText(LOGIN_COPY.checkEmail);
  },
});
