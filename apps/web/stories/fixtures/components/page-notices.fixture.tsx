import type { JSX } from "react";
import { TextField } from "@/client/shared/ui/field.tsx";
import {
  Alert,
  FormStatus,
  Notice,
} from "@/shared/presentation/ui/form-message.tsx";

const WARNING = "This quest is deleted. ";

const RESTORE = "Restore this quest";

const SAVED = "Saved.";

const FAILED = "Could not save. Try again.";

const NAME = "Name";

const REQUIRED = "Enter a name.";
function noticeFixture(): JSX.Element {
  return (
    <Notice>
      {WARNING}
      <a href="#restore">{RESTORE}</a>
    </Notice>
  );
}

function emptyFormStatusFixture(): JSX.Element {
  return <FormStatus />;
}

function savedFormStatusFixture(): JSX.Element {
  return <FormStatus>{SAVED}</FormStatus>;
}

function pageNoticesFixture(): JSX.Element {
  return (
    <>
      <Alert>{FAILED}</Alert>
      <TextField label={NAME} error={REQUIRED} />
    </>
  );
}

export {
  emptyFormStatusFixture,
  FAILED,
  noticeFixture,
  pageNoticesFixture,
  REQUIRED,
  RESTORE,
  SAVED,
  savedFormStatusFixture,
  WARNING,
};
