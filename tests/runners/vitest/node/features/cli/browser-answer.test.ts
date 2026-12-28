import { describe, expect, test } from "vitest";
import { waitForBrowser } from "@/cli/drudgery/features/accounts/browser-answer.ts";

describe(waitForBrowser, () => {
  test("takes only an answer with its own state", async () => {
    const { redirectUri, answer, stop } = await waitForBrowser("right");
    const wrong = await fetch(`${redirectUri}?state=wrong&code=stolen`);
    const none = await fetch(`${redirectUri}?code=stolen`);
    const elsewhere = await fetch(new URL("/?state=right", redirectUri));

    expect([wrong.status, none.status, elsewhere.status]).toStrictEqual([
      404, 404, 404,
    ]);
    const right = await fetch(`${redirectUri}?state=right&code=mine`);
    await expect(right.text()).resolves.toBe(
      "Go back to the command line. You can close this page.",
    );
    expect((await answer).searchParams.get("code")).toBe("mine");
    stop();
  });

  test("tells the person when they canceled", async () => {
    const { redirectUri, stop } = await waitForBrowser("right");
    const response = await fetch(
      `${redirectUri}?state=right&error=access_denied`,
    );

    await expect(response.text()).resolves.toBe(
      "The command line wasn't signed in. You can close this page.",
    );
    stop();
  });
});
