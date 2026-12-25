import process from "node:process";
import { startFakeZotero } from "./fake-zotero.ts";

const { origin }: { readonly origin: string } = await startFakeZotero();
process.stdout.write(
  `Fake Zotero ZOTERO_API_ORIGIN=${origin} ZOTERO_OAUTH_ORIGIN=${origin}\n`,
);
