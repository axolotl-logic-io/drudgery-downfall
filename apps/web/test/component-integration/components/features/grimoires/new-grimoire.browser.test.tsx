import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { NewGrimoire } from "@/components/features/grimoires/new-grimoire.tsx";
import { PassageArrival } from "@/components/features/passages/passage-arrival.tsx";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import {
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { usePathname } from "../../../../support/router-test-kit.ts";
import { named } from "../../../../support/stable/named.ts";
import { FOX_GRIMOIRE } from "../../../app/page-fixtures.ts";

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/router-test-kit.ts"),
);

const NEW_PASSAGE: string = GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage;
const STARTED = grimoirePath(FOX_GRIMOIRE.id);

function name(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", NEW_GRIMOIRE_COPY.nameLabel));
}

test("a refused name is explained on its field, before and after sending it", async () => {
  const problem = "Keep the grimoire name on one line.";
  vi.mocked(startGrimoireAction)
    .mockReset()
    .mockResolvedValue({ kind: "problem", text: problem, field: "name" });
  await render(<NewGrimoire />);
  await page.getByRole("button").click();

  await name().fill("   ");
  await userEvent.keyboard("{Enter}");

  await expect
    .element(name())
    .toHaveAccessibleDescription(
      expect.stringContaining(GRIMOIRES_COPY.needsName),
    );
  await expect.element(name()).toHaveFocus();
  expect(startGrimoireAction).not.toHaveBeenCalled();

  await name().fill("Fox den");
  await userEvent.keyboard("{Enter}");

  await expect
    .element(name())
    .toHaveAccessibleDescription(expect.stringContaining(problem));
  await expect.element(name()).toHaveValue("Fox den");
});

test("a name over the limit stays in the field, which says how to fix it", async () => {
  vi.mocked(startGrimoireAction).mockReset();
  const long = "f".repeat(GRIMOIRE_NAME_MAX + 1);
  await render(<NewGrimoire />);
  await page.getByRole("button").click();

  await expect
    .element(name())
    .toHaveAccessibleDescription(GRIMOIRES_COPY.nameHint);

  await name().fill(long);
  await page.getByRole(...named("button", NEW_GRIMOIRE_COPY.start)).click();

  await expect
    .element(name())
    .toHaveAccessibleDescription(
      `${GRIMOIRES_COPY.nameHint} ${GRIMOIRES_COPY.nameTooLong(GRIMOIRE_NAME_MAX)}`,
    );
  await expect.element(name()).toBeInvalid();
  await expect.element(name()).toHaveValue(long);
  await expect.element(name()).toHaveFocus();
  expect(startGrimoireAction).not.toHaveBeenCalled();
});

// Sends a new grimoire that the server answers with a redirect to path.
async function startThenRedirect(path: string): Promise<void> {
  vi.mocked(startGrimoireAction)
    .mockReset()
    .mockRejectedValueOnce(
      Object.assign(new Error("NEXT_REDIRECT"), {
        digest: `NEXT_REDIRECT;push;${path};303;`,
      }),
    );
  await render(<NewGrimoire />);
  await page.getByRole("button").click();
  await name().fill("Fox den");
  await userEvent.keyboard("{Enter}");
}

function newGrimoire(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open));
}

// Opens the page of a grimoire, and returns its New passage button.
async function openGrimoire(): Promise<ReturnType<typeof page.getByRole>> {
  usePathname.mockReturnValue(STARTED);
  await render(
    <>
      <button type="button" data-new-passage={true}>
        {NEW_PASSAGE}
      </button>
      <PassageArrival />
    </>,
  );
  return page.getByRole(...named("button", NEW_PASSAGE));
}

test("the page of a grimoire just started focuses New passage", {
  tags: ["keyboard-focus"],
}, async () => {
  await startThenRedirect(STARTED);

  await expect.element(newGrimoire()).toHaveAttribute("aria-disabled", "false");

  const newPassage = await openGrimoire();

  await expect.element(newPassage).toHaveFocus();
});

test("a redirect to sign in leaves focus alone on the next grimoire opened", {
  tags: ["keyboard-focus"],
}, async () => {
  await startThenRedirect(`${SIGN_IN_PATH}?next=%2Fgrimoires`);

  await expect.element(newGrimoire()).toHaveAttribute("aria-disabled", "false");

  const newPassage = await openGrimoire();

  await expect.element(newPassage).toBeVisible();
  await expect.element(newPassage).not.toHaveFocus();
});
