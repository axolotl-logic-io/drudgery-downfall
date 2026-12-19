import {
  AddBox,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/shared/presentation/ui/add-box.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Add Box",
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
    <AddBox aria-label="Add a spell">
      <AddBoxRow cadence={true} icon="repeat">
        <AddBoxField aria-label="Spell" placeholder="Water the seedlings" />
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
    <AddBox aria-label="Add a date">
      <AddBoxRow icon="list-date">
        <AddBoxField
          aria-invalid={true}
          aria-label="Date"
          defaultValue="Friday"
        />
      </AddBoxRow>
      <AddBoxHint className="text-danger">
        Enter a date such as 2026-12-24.
      </AddBoxHint>
    </AddBox>
  ),
});
