import { fn } from "storybook/test";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  Alert,
  FormStatus,
  Notice,
} from "@/shared/presentation/ui/form-message.tsx";
import preview from "../../../../.storybook/preview.tsx";

const onUndo = fn();

// Alert, FormStatus, and Notice are the messages for forms and pages.
const meta = preview.meta({
  title: "Shared UI/Form Message",
  component: Alert,
  tags: ["autodocs"],
  args: { children: "The grimoire could not be saved. Try again." },
});

export const Boxed = meta.story({});

export const Inline = meta.story({
  args: { variant: "inline" },
});

export const LongMessage = meta.story({
  args: {
    children:
      "The grimoire could not be saved because the connection timed out while syncing your latest edits. Wait a moment and try again.",
  },
});

export const FormStatusSaved = meta.story({
  render: () => <FormStatus>Your changes were saved.</FormStatus>,
});

export const FormStatusError = meta.story({
  render: () => (
    <FormStatus error={true}>Your changes could not be saved.</FormStatus>
  ),
});

export const FormStatusWithActions = meta.story({
  render: () => (
    <FormStatus
      actions={
        <>
          <Button onClick={onUndo} variant="secondary">
            Undo
          </Button>
          <Button
            aria-label="Dismiss"
            icon="close"
            label="Dismiss"
            variant="icon"
          />
        </>
      }
      layout="notification"
    >
      Your changes were saved.
    </FormStatus>
  ),
});

export const FormStatusLongMessage = meta.story({
  render: () => (
    <FormStatus>
      Your changes were saved and your workspace summary will refresh in a
      moment.
    </FormStatus>
  ),
});

export const FormStatusEmpty = meta.story({
  render: () => <FormStatus />,
});

export const NoticeDefault = meta.story({
  render: () => <Notice>This grimoire has no passages yet.</Notice>,
});

export const NoticeLongMessage = meta.story({
  render: () => (
    <Notice>
      This grimoire has no passages yet. Add a note, task, or idea to begin
      shaping your draft.
    </Notice>
  ),
});
