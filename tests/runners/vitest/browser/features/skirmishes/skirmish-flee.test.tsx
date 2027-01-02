import type { ComponentProps } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { GUEST, HOST, SKIRMISH_VIEW } from "#storybook/shared/skirmishes.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import { SKIRMISH_ID } from "@/domain/features/skirmishes/skirmish.ts";
import { SkirmishSummary } from "@/web/features/skirmishes/skirmish-summary.tsx";

type Viewer = ComponentProps<typeof SkirmishSummary>["viewer"];

const NEXT_FIGHT: Viewer = {
  ...GUEST,
  skirmish: SKIRMISH_ID.parse("4c9f2361-9eb4-4397-9ae5-db5cef52582b"),
};

const flee = page.getByRole(...named("button", t("fights.flee")));
const undo = page.getByRole(...named("button", t("passages.undo")));
const fled = page.getByRole("status").filter({
  hasText: t("fights.result.fled", { monster: SKIRMISH_VIEW.monster.name }),
});

describe("fleeing a fight", () => {
  test("feedback and Undo belong to the fight that was fled", async () => {
    vi.mocked(changeSkirmishAction).mockResolvedValueOnce({ kind: "saved" });
    const summary = await renderInSite(
      <SkirmishSummary isDead={false} view={SKIRMISH_VIEW} viewer={GUEST} />,
    );
    await flee.click();

    await expect.element(fled).toBeVisible();
    await expect.element(undo).toBeEnabled();

    await summary.rerender(
      <SkirmishSummary isDead={false} view={SKIRMISH_VIEW} viewer={NEXT_FIGHT} />,
    );

    await expect.element(fled).not.toBeInTheDocument();
    await expect.element(undo).not.toBeInTheDocument();
  });

  test("undoing the flee keeps its confirmation", async () => {
    vi.mocked(changeSkirmishAction).mockResolvedValue({ kind: "saved" });
    const summary = await renderInSite(
      <SkirmishSummary isDead={false} view={SKIRMISH_VIEW} viewer={GUEST} />,
    );
    await flee.click();
    await undo.click();
    const undone = page.getByText(t("fights.fleeUndone"));

    await expect.element(undone).toBeVisible();
    expect(changeSkirmishAction).toHaveBeenLastCalledWith({
      kind: "undo-flee",
      skirmish: GUEST.skirmish,
    });

    await summary.rerender(<SkirmishSummary isDead={false} view={SKIRMISH_VIEW} viewer={GUEST} />);

    await expect.element(undone).toBeVisible();
  });

  test("a host who fights with others confirms first, and can't undo it", async () => {
    vi.mocked(changeSkirmishAction).mockResolvedValue({ kind: "saved" });
    vi.mocked(changeSkirmishAction).mockClear();
    await renderInSite(<SkirmishSummary isDead={false} view={SKIRMISH_VIEW} viewer={HOST} />);
    await flee.click();

    expect(changeSkirmishAction).not.toHaveBeenCalled();

    await page.getByRole(...named("button", t("skirmish.hostFlee.confirm"))).click();

    await expect.element(fled).toBeVisible();
    expect(changeSkirmishAction).toHaveBeenCalledWith({ kind: "flee", skirmish: HOST.skirmish });
    await expect.element(undo).not.toBeInTheDocument();
  });
});
