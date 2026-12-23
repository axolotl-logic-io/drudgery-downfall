import {
  AddBox,
  AddBoxError,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/components/base/add-box.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: AddBox,
  tags: ["autodocs"],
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

export const WithCadence = meta.story({
  render: () => (
    <AddBox aria-label="Add a task">
      <AddBoxRow cadence={true} icon="repeat">
        <AddBoxField aria-label="Task" placeholder="Water the seedlings" />
        <select aria-label="Cadence" className="min-h-target">
          <option>Daily</option>
          <option>Weekly</option>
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
        <AddBoxField
          aria-invalid={true}
          aria-label="Task"
          defaultValue="Water the seedlings"
        />
      </AddBoxRow>
      <AddBoxError>Exercise already has that text.</AddBoxError>
    </AddBox>
  ),
});
