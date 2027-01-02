import { clientHeaders } from "#measure/web-vitals/browser/fixtures.ts";
import { saveMetrics, slowDown, test } from "#measure/web-vitals/browser/measure.ts";
import {
  type RecordedEntry,
  readRecording,
  totalOf,
  whenQuiet,
} from "#measure/web-vitals/browser/page-recorder.ts";
import { largeAccountData } from "#measure/web-vitals/data/seeded-site.ts";
import { STATEMENT_LABEL_HEADER } from "#measure/web-vitals/site/interaction-header.mts";
import { INTERACTIONS } from "./interactions.ts";

// What the browser reports for an event means this or less.
const FASTEST_EVENT = { value: 16, delay: 0 };

function slowestEvent(entries: readonly RecordedEntry[]): Pick<RecordedEntry, "value" | "delay"> {
  return entries
    .filter(({ kind }) => kind === "event")
    .reduce(
      (slowest: Pick<RecordedEntry, "value" | "delay">, entry) =>
        entry.value > slowest.value ? entry : slowest,
      FASTEST_EVENT,
    );
}

for (const { name, prepare } of INTERACTIONS) {
  test(`interaction: ${name}`, async ({ account, clientAddress, recordedPage: page }) => {
    const perform = await prepare({ page, account, accountData: largeAccountData(account) });
    // Some interactions know their own request by this.
    await page.context().setExtraHTTPHeaders({
      ...clientHeaders(clientAddress),
      [STATEMENT_LABEL_HEADER]: crypto.randomUUID(),
    });
    await whenQuiet(page);
    await slowDown(await page.context().newCDPSession(page));
    const preparedAt = await page.evaluate(() => performance.timeOrigin + performance.now());

    await perform();
    await whenQuiet(page);

    const recording = await readRecording(page);
    const entries = recording.entries.filter(({ at }) => at >= preparedAt);
    const input = entries.findLast(({ kind }) => kind === "input");
    if (input === undefined) {
      throw new Error("The page received no click or key");
    }
    const { value, delay = 0 } = slowestEvent(entries);
    await saveMetrics({
      inp: value,
      delay,
      // Some change only text, which the recorder doesn't watch.
      ...(recording.changedAt > input.at && { done: recording.changedAt - input.at }),
      blocking: totalOf(entries, "blocking"),
      cls: totalOf(entries, "shift"),
    });
  });
}
