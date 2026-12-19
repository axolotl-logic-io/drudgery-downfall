import { fn } from "storybook/test";
import { Button } from "@/client/shared/ui/button.tsx";
import { FormStatus } from "@/shared/presentation/ui/form-message.tsx";
import preview from "../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Form Status",
  component: FormStatus,
  tags: ["autodocs"],
  args: { children: "Your changes were saved." },
});

export const Saved = meta.story({});

export const ErrorStatus = meta.story({
  args: { children: "Your changes could not be saved.", error: true },
});

export const WithActions = meta.story({
  args: {
    actions: (
      <>
        <Button onClick={fn()} variant="secondary">
          Undo
        </Button>
        <Button
          aria-label="Dismiss"
          icon="close"
          label="Dismiss"
          variant="icon"
        />
      </>
    ),
    layout: "notification",
  },
});

export const LongMessage = meta.story({
  args: {
    children:
      "Your changes were saved and your workspace summary will refresh in a moment.",
  },
});

export const Empty = meta.story({
  args: { children: undefined },
});
