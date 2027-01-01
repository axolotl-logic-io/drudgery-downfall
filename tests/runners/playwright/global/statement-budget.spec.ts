import { type APIRequestContext, expect } from "@playwright/test";
import { sitePages } from "#scripts/test-env/site-pages.ts";
import { STATEMENT_LABEL_HEADER } from "#scripts/test-env/statement-report.mts";
import { test, testClientHeaders } from "#tests/runners/playwright/shared/fixtures.ts";
import { addSession } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { setPrioritize } from "@/server/features/priorities/prioritize-flag-writes.ts";
import { PAGE_LIMIT, PAGES, type PageRow } from "./every-page-test-kit.ts";
import { LARGE, largeTestData, type SeededSite, SMALL, seedSite } from "./seeded-site-test-kit.ts";
import {
  AFTER_ANSWER_LIMIT,
  CHANGE_LIMIT,
  CHANGE_ROWS,
} from "./statement-budget-changes-test-kit.ts";
import {
  describeStatements,
  labelledRequests,
  loadWithEmptyCache,
  type PageLoad,
} from "./statement-budget-report-test-kit.ts";

interface Visitor {
  readonly site: SeededSite;
  readonly signedIn: APIRequestContext;
  readonly resting: APIRequestContext;
  readonly signedOut: APIRequestContext;
}

function requestsOf(visitor: Visitor, row: PageRow): APIRequestContext {
  if (row.isSignedOut === true) {
    return visitor.signedOut;
  }
  if (row.isResting === true) {
    return visitor.resting;
  }
  return visitor.signedIn;
}

async function loadForBoth(
  row: PageRow,
  small: Visitor,
  large: Visitor,
): Promise<{
  readonly row: PageRow;
  readonly few: PageLoad;
  readonly many: PageLoad;
}> {
  return {
    row,
    few: await loadWithEmptyCache(requestsOf(small, row), row.path(small.site)),
    many: await loadWithEmptyCache(requestsOf(large, row), row.path(large.site)),
  };
}

test.describe("the statement budget", () => {
  test("every page has a row", () => {
    expect(
      new Set(Object.keys(PAGES)),
      "Give each page of src/app a row in every-page-test-kit.ts",
    ).toStrictEqual(new Set(sitePages(test.info().config.rootDir)));
  });

  test("each page stays within its limit, whatever the account holds", async ({
    account,
    newDevice,
    otherAccount,
    page,
  }) => {
    const [smallSite, largeSite, phone, visitor, smallRest, largeRest] = await Promise.all([
      seedSite(account, SMALL),
      seedSite(otherAccount, LARGE),
      newDevice(),
      newDevice(),
      newDevice(),
      newDevice(),
    ]);
    await setPrioritize(account.id, true);
    await setPrioritize(otherAccount.id, true);
    await addSession(page, account);
    await addSession(await phone.newPage(), otherAccount);
    await addSession(await smallRest.newPage(), smallSite.resting);
    await addSession(await largeRest.newPage(), largeSite.resting);
    const signedOut = visitor.request;
    const small = {
      site: smallSite,
      signedIn: page.request,
      resting: smallRest.request,
      signedOut,
    };
    const large = {
      site: largeSite,
      signedIn: phone.request,
      resting: largeRest.request,
      signedOut,
    };
    // Next shares a read between requests that ask for it together.
    const loads = await Array.fromAsync(Object.values(PAGES).flat(), (row) =>
      loadForBoth(row, small, large),
    );
    for (const { row, few, many } of loads) {
      const { name, exception } = row;
      const limit = exception?.limit ?? PAGE_LIMIT;
      const sent = describeStatements(name, limit, many.statements);
      const sentForSmall = describeStatements(name, limit, few.statements);
      expect.soft(many.status, `${name}, status`).toBe(few.status);
      expect.soft(many.statements.length, sent).toBeLessThanOrEqual(limit);
      expect
        .soft(
          many.statements,
          `For the large account, ${sent}\nFor the small account, ${sentForSmall}\nBoth accounts must send the same number.`,
        )
        .toHaveLength(few.statements.length);
    }
  });

  for (const { name, prepare, exception, afterAnswerException } of CHANGE_ROWS) {
    test(`stays within its limit: ${name}`, async ({ account, clientAddress, page }) => {
      const limit = exception?.limit ?? CHANGE_LIMIT;
      const afterLimit = afterAnswerException?.limit ?? AFTER_ANSWER_LIMIT;
      const label = crypto.randomUUID();
      const perform = await prepare({
        page,
        account,
        testData: largeTestData(account),
      });
      await page.context().setExtraHTTPHeaders({
        ...testClientHeaders(clientAddress),
        [STATEMENT_LABEL_HEADER]: label,
      });
      await perform();
      const actions = (await labelledRequests(page.request, label)).filter(
        ({ isAction }) => isAction,
      );
      expect(actions, "the action's request was counted").not.toHaveLength(0);
      for (const { statements } of actions) {
        const own = statements.filter(
          ({ isRender, isAfterAnswer }) => !(isRender || isAfterAnswer),
        );
        const later = statements.filter(({ isAfterAnswer }) => isAfterAnswer);
        expect.soft(own.length, describeStatements(name, limit, own)).toBeLessThanOrEqual(limit);
        const sentLater = describeStatements(`${name}, after its answer,`, afterLimit, later);
        expect.soft(later.length, sentLater).toBeLessThanOrEqual(afterLimit);
      }
    });
  }
});
