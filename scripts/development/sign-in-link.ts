import pg from "pg";
import { DEVELOPER_EMAIL, DEVELOPER_NAME } from "./environment.ts";
import {
  newLinkToken,
  signInLinkIdentifier,
  signInLinkUrl,
} from "./sign-in-link-token.ts";

const CONNECTION_TIMEOUT_MS = 3000;

async function accountFor(client: pg.Client, email: string): Promise<string> {
  let name: string | null = null;
  let accountState = "invited";
  if (email === DEVELOPER_EMAIL) {
    name = DEVELOPER_NAME;
    accountState = "signed_up";
  }
  await client.query(
    "INSERT INTO users (email, name, account_state) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING",
    [email, name, accountState],
  );
  const { rows } = await client.query<{ id: string }>(
    "SELECT id FROM users WHERE email = $1",
    [email],
  );
  const [row] = rows;
  if (row === undefined) {
    throw new Error("The account was not saved.");
  }
  return row.id;
}

async function createSignInLink(
  databaseUrl: string,
  origin: string,
  email: string,
): Promise<URL> {
  const token = newLinkToken();
  const client = new pg.Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
  });
  try {
    await client.connect();
    await client.query("BEGIN");
    await accountFor(client, email);
    await client.query(
      "INSERT INTO verifications (identifier, value, expires_at) VALUES ($1, $2, now() + interval '30 minutes')",
      [
        signInLinkIdentifier(token),
        JSON.stringify({ type: "magic-link", email }),
      ],
    );
    await client.query("COMMIT");
  } catch (error) {
    // A database error may name the database URL; report only the step.
    throw new Error(
      "Could not save a sign-in link in the development database. Check that Docker is running, then run mise run setup.",
      { cause: error },
    );
  } finally {
    await client.end();
  }
  return signInLinkUrl(origin, token);
}

export { createSignInLink };
