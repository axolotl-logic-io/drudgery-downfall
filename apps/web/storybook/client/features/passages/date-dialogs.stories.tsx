import { fn } from "storybook/test";
import { DateDialog } from "@/client/features/passages/date-dialogs.tsx";
import type { DateDraft } from "@/client/features/passages/dated.ts";
import type { SpellChange } from "@/shared/domain/passages/spell.ts";
import preview from "../../../../.storybook/preview.tsx";
import { COMING_DATE, DEADLINES, TODAY } from "../../../fixtures/passages.ts";

function addDate({ text, day }: DateDraft): SpellChange {
  return { kind: "add", text, day };
}

const closed = fn((): boolean => true);
const save = fn((): Promise<boolean> => Promise.resolve(true));
const setOpen = fn();

// The dialog that adds a date to a list, or changes a date already in it.
const meta = preview.meta({
  title: "Features/Passages/Date Dialogs",
  component: DateDialog,
  tags: ["autodocs"],
});

export const AddDate = meta.story({
  render: () => (
    <DateDialog
      closed={closed}
      open={true}
      opened={{
        list: DEADLINES,
        today: TODAY,
        draft: { text: "", day: TODAY },
        title: "Add a date",
        submit: "Add",
        change: addDate,
      }}
      save={save}
      setOpen={setOpen}
    />
  ),
});

export const EditDate = meta.story({
  render: () => (
    <DateDialog
      closed={closed}
      open={true}
      opened={{
        list: DEADLINES,
        today: TODAY,
        draft: { text: COMING_DATE.text, day: "2026-04-15" },
        title: "Change the date",
        submit: "Save",
        change: addDate,
      }}
      save={save}
      setOpen={setOpen}
    />
  ),
});
