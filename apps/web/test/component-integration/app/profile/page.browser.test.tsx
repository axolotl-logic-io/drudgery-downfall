import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { setNameAction } from "@/actions/accounts/profile.ts";
import ProfilePage from "@/app/profile/page.tsx";
import { nextTitleOf } from "@/shared/domain/experience/experience.ts";
import { USER_ID } from "@/shared/domain/ids.ts";
import { EXPERIENCE_COPY } from "@/shared/presentation/copy/experience.ts";
import { named } from "../../../support/stable/named.ts";
import { MABEL_EXPERIENCE } from "../../experience/experience-store-test-kit.ts";
import {
  MABEL_ACTIVITY,
  readActivityNow,
} from "../../health/health-store-test-kit.ts";
import { inPageFrame } from "../page-frame-test-kit.tsx";

const actions = vi.hoisted(() => ({
  setNameAction: vi.fn<typeof setNameAction>(),
}));
vi.mock(import("@/actions/accounts/profile.ts"), () => actions);
vi.mock(import("@/server/auth/current-user.ts"), () => ({
  requireUser: vi.fn<
    typeof import("@/server/auth/current-user.ts").requireUser
  >(() =>
    Promise.resolve({
      id: USER_ID.parse("00000000-0000-4000-8000-000000000002"),
      name: "Mabel",
      role: "user",
      email: "mabel@example.test",
      accountState: "signed_up",
      timeZone: "UTC",
    }),
  ),
}));
vi.mock(
  import("@/server/reads/health/health-store.ts"),
  () => import("../../health/health-store-test-kit.ts"),
);

async function renderProfile(): Promise<void> {
  readActivityNow.mockResolvedValue({
    ...MABEL_ACTIVITY,
    experience: MABEL_EXPERIENCE,
  });
  await render(inPageFrame(await ProfilePage()));
}

describe("Profile", () => {
  test("shows the user's circle, title, and the experience and title for the next circle", {
    tags: ["discoverability"],
  }, async () => {
    await renderProfile();
    const { circle, title, experience, nextCircleStart } = MABEL_EXPERIENCE;
    const card = page.getByRole(...named("region", EXPERIENCE_COPY.heading));

    await expect
      .element(card.getByText(`${EXPERIENCE_COPY.circleLabel} ${circle}`))
      .toBeVisible();
    await expect.element(card.getByText(title, { exact: true })).toBeVisible();
    await expect
      .element(card.getByRole("progressbar"))
      .toHaveAccessibleName(EXPERIENCE_COPY.progressLabel(circle + 1));
    await expect
      .element(card.getByText(EXPERIENCE_COPY.experience(experience)))
      .toBeVisible();
    await expect
      .element(
        card.getByText(
          EXPERIENCE_COPY.toNext(nextCircleStart - experience, circle + 1),
        ),
      )
      .toBeVisible();

    const next = nextTitleOf(circle) ?? { title: "none", circle: 0 };

    await expect
      .element(
        card.getByText(EXPERIENCE_COPY.nextTitle(next.title, next.circle)),
      )
      .toBeVisible();
  });
});
