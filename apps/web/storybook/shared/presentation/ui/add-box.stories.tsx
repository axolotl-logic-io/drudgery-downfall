import {
  AddBox,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/shared/presentation/ui/add-box.tsx";
import preview from "../../../../.storybook/preview.tsx";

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
    <AddBox aria-label="Add a task">
      <AddBoxRow icon="list-tally">
        <AddBoxField
          aria-invalid={true}
          aria-label="Task"
          defaultValue="Water the seedlings"
        />
      </AddBoxRow>
      <AddBoxHint className="text-danger">
        Exercise already has that text.
      </AddBoxHint>
    </AddBox>
  ),
});
