import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  sampleGrimoireId,
  samplePassageId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import type { Task } from "@/domain/features/passages/task.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const PASSAGE = samplePassage({
  id: samplePassageId(),
  name: "Morning",
});
const STRETCH = "Stretch for ten minutes";

function passage(contents: readonly Task[]): React.JSX.Element {
  return (
    <EditablePassage
      view="page"
      grimoireId={GRIMOIRE_ID}
      passage={PASSAGE}
      contents={contents}
      moveGrimoires={[]}
    />
  );
}

describe("the add box's cadence menu", () => {
  test("works with the keyboard", async () => {
    await render(passage([]));
    const field = page.getByRole(...named("textbox", t("taskWords.addTask")));
    const oneOff = page.getByRole(
      ...named("button", t("cadence.menu", { choice: t("cadence.oneOff") })),
    );
    await field.fill(STRETCH);
    await userEvent.keyboard("{Tab}");
    await userEvent.keyboard("{ArrowDown}");

    await expect
      .element(page.getByRole(...named("menuitemradio", t("cadence.oneOff"))))
      .toHaveFocus();
    await expect
      .element(page.getByRole(...named("menuitemradio", t("cadence.oneOff"))))
      .toBeChecked();

    await userEvent.keyboard("{Escape}");

    await expect.element(oneOff).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");

    await expect
      .element(page.getByRole(...named("menuitemradio", t("cadence.oneOff"))))
      .toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");

    await expect
      .element(
        page.getByRole(...named("menuitemradio", t("cadence.daily.repeat"))),
      )
      .toHaveFocus();

    await userEvent.keyboard("{Enter}");

    const daily = page.getByRole(
      ...named(
        "button",
        t("cadence.menu", { choice: t("cadence.daily.label") }),
      ),
    );

    await expect.element(daily).toHaveTextContent(t("cadence.daily.label"));
    await expect.element(field).toHaveFocus();
    await expect.element(field).toHaveValue(STRETCH);

    await daily.click();

    await expect
      .element(
        page.getByRole(...named("menuitemradio", t("cadence.daily.repeat"))),
      )
      .toBeChecked();
  });
});
