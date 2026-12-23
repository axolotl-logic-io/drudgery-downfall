// use_case_too_many_sign_in_requests's limits, counted by the test
// database: per address and client, per address across every client, and
// per client across every address, each with its own window. The e2e test
// walks the first limit through the sign-in page; this one walks them all.
// All email-limit tests that advance time register in this file. Both
// limiters clean the shared table, so separate worker clocks could delete
// another test's live reservations. Vitest runs these tests sequentially;
// each test still exercises concurrent submissions explicitly.

import { eq, like } from "drizzle-orm";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  countSignInLinkRequest,
  type LimitAnswer,
} from "@/server/features/accounts/rate-limits.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { rateLimits } from "@/server/shared/db/tables/rate-limits.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";
import { readSessionSecret } from "@/server/shared/env.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";

vi.mock(import("next/headers"), async () => {
  const { sessionCookies } = await import(
    "../test-database/session-test-kit.ts"
  );
  return {
    cookies: sessionCookies,
    headers: (): Promise<Headers> =>
      Promise.resolve(new Headers({ origin: "http://localhost:3494" })),
  };
});

// The sign-in limits, and their windows.
const PER_ADDRESS_AND_CLIENT = 3;
const PER_ADDRESS = 10;
const PER_CLIENT = 20;
// Requests made at once beyond a limit.
const OVER = 3;
const MS_PER_MINUTE = 60_000;
const ADDRESS_WINDOW_MINUTES = 15;
const CLIENT_WINDOW_MINUTES = 60;
// Clients that each fill their limit for one address: nine of the ten the
// address allows.
const FULL_CLIENTS = 3;

function newAddress(): string {
  return `rate-${crypto.randomUUID()}@example.test`;
}

function newClient(): string {
  return `client-${crypto.randomUUID()}`;
}

// The answers to count requests for the address from the client, one after
// another, at now.
async function askTimes(
  address: string,
  client: string,
  count: number,
  now: Date,
): Promise<LimitAnswer[]> {
  if (count === 0) {
    return [];
  }
  const answer = await countSignInLinkRequest(address, client, now);
  return [answer, ...(await askTimes(address, client, count - 1, now))];
}

// The answers to asking for the address from the client up to their limit,
// and once more.
const FILLED: readonly LimitAnswer[] = [
  ...Array.from({ length: PER_ADDRESS_AND_CLIENT }, () => "allowed" as const),
  "limited",
];

// Asks for the address from the client up to their limit, and once more,
// answering the answers, which are FILLED.
function fillPair(
  address: string,
  client: string,
  now: Date,
): Promise<LimitAnswer[]> {
  return askTimes(address, client, PER_ADDRESS_AND_CLIENT + 1, now);
}

function minutesLater(start: Date, minutes: number): Date {
  return new Date(start.getTime() + minutes * MS_PER_MINUTE);
}

describe("rate limits", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe("use_case_too_many_sign_in_requests", () => {
    test("allows three requests for an address from one client, then refuses", async () => {
      const now = new Date();
      const address = newAddress();
      const client = newClient();

      await expect(fillPair(address, client, now)).resolves.toStrictEqual(
        FILLED,
      );
      await expect(
        countSignInLinkRequest(address, newClient(), now),
      ).resolves.toBe("allowed");
      await expect(
        countSignInLinkRequest(newAddress(), client, now),
      ).resolves.toBe("allowed");
    });

    test("allows ten requests for an address from every client, not counting refused ones", async () => {
      const now = new Date();
      const address = newAddress();
      // Three clients' worth, each with one refused request, which doesn't
      // count against the address.
      const clients = Array.from({ length: FULL_CLIENTS }, newClient);

      await expect(
        Promise.all(clients.map((client) => fillPair(address, client, now))),
      ).resolves.toStrictEqual(clients.map(() => FILLED));

      const last = newClient();

      await expect(countSignInLinkRequest(address, last, now)).resolves.toBe(
        "allowed",
      );
      await expect(countSignInLinkRequest(address, last, now)).resolves.toBe(
        "limited",
      );
      await expect(
        countSignInLinkRequest(address, newClient(), now),
      ).resolves.toBe("limited");
    });

    test("allows twenty requests from one client, whatever the addresses", async () => {
      const now = new Date();
      const client = newClient();
      const addresses = Array.from({ length: PER_CLIENT }, newAddress);

      await expect(
        Promise.all(
          addresses.map((address) =>
            countSignInLinkRequest(address, client, now),
          ),
        ),
      ).resolves.toStrictEqual(addresses.map(() => "allowed"));
      await expect(
        countSignInLinkRequest(newAddress(), client, now),
      ).resolves.toBe("limited");
      await expect(
        countSignInLinkRequest(newAddress(), newClient(), now),
      ).resolves.toBe("allowed");
    });
  });

  describe("use_case_too_many_sign_in_requests at once", () => {
    // How many of the requests, all made at once, are allowed.
    async function allowedOf(
      requests: readonly {
        readonly address: string;
        readonly client: string;
      }[],
    ): Promise<number> {
      const now = new Date();
      const answers = await Promise.all(
        requests.map(({ address, client }) =>
          countSignInLinkRequest(address, client, now),
        ),
      );
      return answers.filter((answer) => answer === "allowed").length;
    }

    test("allows no more than each limit", async () => {
      const [address, client] = [newAddress(), newClient()];
      const [busyAddress, busyClient] = [newAddress(), newClient()];

      await expect(
        allowedOf(
          Array.from({ length: PER_ADDRESS_AND_CLIENT + OVER }, () => ({
            address,
            client,
          })),
        ),
      ).resolves.toBe(PER_ADDRESS_AND_CLIENT);
      await expect(
        allowedOf(
          Array.from({ length: PER_ADDRESS + OVER }, () => ({
            address: busyAddress,
            client: newClient(),
          })),
        ),
      ).resolves.toBe(PER_ADDRESS);
      await expect(
        allowedOf(
          Array.from({ length: PER_CLIENT + OVER }, () => ({
            address: newAddress(),
            client: busyClient,
          })),
        ),
      ).resolves.toBe(PER_CLIENT);
    });
  });

  describe("a sign-in request's count", () => {
    test("is one statement, whatever it answers", async () => {
      const now = new Date();
      const [address, client] = [newAddress(), newClient()];
      const allowed = await statementsOf(() =>
        countSignInLinkRequest(address, client, now),
      );
      await fillPair(address, client, now);
      const limited = await statementsOf(() =>
        countSignInLinkRequest(address, client, now),
      );

      expect(allowed).toHaveLength(1);
      expect(limited).toStrictEqual(allowed);
    });

    test("deletes sign-in links that expired over an hour ago, and no others", async () => {
      const identifier = `magic-link:${crypto.randomUUID()}`;
      const now = new Date();
      const { stale, recent, live } = {
        stale: minutesLater(now, -2 * CLIENT_WINDOW_MINUTES),
        recent: minutesLater(now, -ADDRESS_WINDOW_MINUTES),
        live: minutesLater(now, ADDRESS_WINDOW_MINUTES),
      };
      await getDb()
        .insert(verifications)
        .values(
          [stale, recent, live].map((expiresAt) => ({
            identifier,
            value: "{}",
            expiresAt,
          })),
        );
      await countSignInLinkRequest(newAddress(), newClient(), now);

      await expect(
        getDb()
          .delete(verifications)
          .where(eq(verifications.identifier, identifier))
          .returning({ expiresAt: verifications.expiresAt }),
      ).resolves.toStrictEqual([{ expiresAt: recent }, { expiresAt: live }]);
    });
  });

  describe("use_case_too_many_sign_in_requests windows and addresses", () => {
    test("allows a request again once its limit's window has passed", async () => {
      const now = new Date();
      const address = newAddress();
      const client = newClient();

      await expect(fillPair(address, client, now)).resolves.toStrictEqual(
        FILLED,
      );

      const busyClient = newClient();
      await Promise.all(
        Array.from({ length: PER_CLIENT }, () =>
          countSignInLinkRequest(newAddress(), busyClient, now),
        ),
      );
      const afterAddressWait = minutesLater(now, ADDRESS_WINDOW_MINUTES);

      await expect(
        countSignInLinkRequest(address, client, afterAddressWait),
      ).resolves.toBe("allowed");
      await expect(
        countSignInLinkRequest(newAddress(), busyClient, afterAddressWait),
      ).resolves.toBe("limited");
      await expect(
        countSignInLinkRequest(
          newAddress(),
          busyClient,
          minutesLater(now, CLIENT_WINDOW_MINUTES),
        ),
      ).resolves.toBe("allowed");
    });

    test("counts an address however it is typed", async () => {
      const now = new Date();
      const address = newAddress();
      const client = newClient();
      await askTimes(address, client, PER_ADDRESS_AND_CLIENT, now);

      await expect(
        countSignInLinkRequest(` ${address.toUpperCase()} `, client, now),
      ).resolves.toBe("limited");
    });

    test("keeps no address in the table, only its HMAC keyed by SESSION_SECRET", async () => {
      const now = new Date();
      const address = newAddress();
      const client = newClient();
      await askTimes(address, client, PER_ADDRESS_AND_CLIENT, now);

      const naming = await getDb()
        .select({ key: rateLimits.key })
        .from(rateLimits)
        .where(like(rateLimits.key, `%${address}%`));

      expect(naming).toStrictEqual([]);

      vi.stubEnv("SESSION_SECRET", `${readSessionSecret()}-another`);

      await expect(countSignInLinkRequest(address, client, now)).resolves.toBe(
        "allowed",
      );
    });
  });
});
