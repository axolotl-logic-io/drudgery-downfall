import { writeFile } from "node:fs/promises";
import path from "node:path";
import messages from "#messages/en.json" with { type: "json" };
import { ROOT } from "#scripts/repository-root.mts";
import { rewordMessages } from "#scripts/test-env/reworded-messages.ts";

await writeFile(
  path.join(ROOT, "messages/en.json"),
  `${JSON.stringify(rewordMessages(messages), null, 2)}\n`,
);
