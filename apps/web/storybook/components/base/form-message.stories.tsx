import { fn } from "storybook/test";
import { Button } from "@/components/base/button.tsx";
import {
  Alert,
  EmptyText,
  FormStatus,
  LoadingStatus,
  Notice,
} from "@/components/base/form-message.tsx";
import preview from "../../../.storybook/preview.tsx";

const onUndo = fn();

// The messages for forms, pages, and empty or loading lists.
const meta = preview.meta({
  component: Alert,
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
      variant="notification"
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

export const Empty = meta.story({
  render: () => <EmptyText>No one else is here yet.</EmptyText>,
});

export const Loading = meta.story({
  render: () => <LoadingStatus>Loading your grimoires…</LoadingStatus>,
});
