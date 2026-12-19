import type { ComponentProps, JSX } from "react";
import { fn } from "storybook/test";
import { FormDialog } from "@/client/shared/form-dialog.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/client/shared/ui/dialog-actions.tsx";
import {
  DialogChoice,
  DialogStepFoot,
  DialogStepForm,
  StepDialog,
} from "@/client/shared/ui/dialog-steps.tsx";
import { TextField } from "@/client/shared/ui/field.tsx";
import type { Icon } from "@/shared/presentation/ui/icon.tsx";
import preview from "../../.storybook/preview.tsx";

type Kind = "task" | "quick-note";

const KINDS: readonly {
  readonly value: Kind;
  readonly name: string;
  readonly hint: string;
  readonly icon: ComponentProps<typeof Icon>["name"];
}[] = [
  {
    value: "task",
    name: "Tasks",
    hint: "Things to check off.",
    icon: "list-task",
  },
  {
    value: "quick-note",
    name: "Notes",
    hint: "Short thoughts to keep.",
    icon: "list-quick-note",
  },
];

const ACTIONS = { back: fn(), choose: fn(), submit: fn() };

function stepDialog(current: number, step: JSX.Element): JSX.Element {
  return (
    <StepDialog
      closeLabel="Close"
      current={current}
      label="New passage"
      steps={["Kind", "Name"]}
      title="New passage"
      trigger={<Button>New passage</Button>}
    >
      {step}
    </StepDialog>
  );
}

const meta = preview.meta({
  title: "Shared UI/Dialogs",
  component: FormDialog,
  tags: ["autodocs"],
  args: {
    title: "Rename grimoire",
    description: "Choose a name you will recognize in your library.",
    closeLabel: "Close",
    trigger: <Button>Rename</Button>,
    children: (
      <form className="flex flex-col gap-4">
        <TextField defaultValue="Thesis" label="Name" name="name" />
        <DialogActions>
          <DialogCancel>Cancel</DialogCancel>
          <Button type="submit">Save</Button>
        </DialogActions>
      </form>
    ),
  },
});

export const Form = meta.story({});

export const Sheet = meta.story({
  args: { sheet: true },
});

export const Wide = meta.story({
  args: { wide: true },
});

export const StepKind = meta.story({
  render: () =>
    stepDialog(
      0,
      <DialogStepForm onSubmit={ACTIONS.submit}>
        <fieldset className="grid gap-2">
          {KINDS.map((choice) => (
            <DialogChoice<Kind>
              checked={choice.value === "task"}
              group="kind"
              hint={choice.hint}
              icon={choice.icon}
              key={choice.value}
              name={choice.name}
              onChoose={ACTIONS.choose}
              value={choice.value}
            />
          ))}
        </fieldset>
        <DialogStepFoot>
          <Button type="submit">Next</Button>
        </DialogStepFoot>
      </DialogStepForm>,
    ),
});

export const StepName = meta.story({
  render: () =>
    stepDialog(
      1,
      <DialogStepForm onSubmit={ACTIONS.submit}>
        <TextField label="Name" name="name" />
        <DialogStepFoot backLabel="Back" onBack={ACTIONS.back}>
          <Button type="submit">Create</Button>
        </DialogStepFoot>
      </DialogStepForm>,
    ),
});
