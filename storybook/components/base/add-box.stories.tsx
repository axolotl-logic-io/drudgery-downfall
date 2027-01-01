import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { AddBox, AddBoxError, AddBoxField, AddBoxHint, AddBoxRow } from "@/web/base/add-box.tsx";

const TASK_TEXT = "Water the seedlings";

const meta = preview.meta({
  component: AddBox,
});

export const TaskRow = meta.story({
  render: () => (
    <AddBox aria-label="Add a task">
      <AddBoxRow icon="plus">
        <AddBoxField aria-label="Task" placeholder="Add a task" />
      </AddBoxRow>
    </AddBox>
  ),
});

export const WithSelect = meta.story({
  render: () => (
    <AddBox aria-label="Add a task">
      <AddBoxRow icon="repeat">
        <AddBoxField aria-label="Task" placeholder="Water the seedlings" />
        <select aria-label="Goal" className="min-h-target">
          <option>Garden</option>
          <option>Thesis</option>
        </select>
      </AddBoxRow>
    </AddBox>
  ),
});

export const WithHint = meta.story({
  render: () => (
    <AddBox aria-label="Invite someone">
      <AddBoxRow icon="people">
        <AddBoxField aria-label="Email" placeholder="Email" />
      </AddBoxRow>
      <AddBoxHint>They get an email with a link to join.</AddBoxHint>
    </AddBox>
  ),
});

export const WithError = meta.story({
  render: () => (
    <AddBox aria-label="Add a task">
      <AddBoxRow icon="list-tally">
        <AddBoxField aria-invalid={true} aria-label="Task" defaultValue={TASK_TEXT} />
      </AddBoxRow>
      <AddBoxError>
        {t("goalOverview.adder.already", {
          text: TASK_TEXT,
          checkedOff: "false",
        })}
      </AddBoxError>
    </AddBox>
  ),
});
