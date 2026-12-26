import { createWriteStream } from "node:fs";
import { access, open, rename, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { Writable } from "node:stream";
import {
  type CommandAnswer,
  CommandError,
  type CommandInput,
  type CommandOption,
} from "#src/cli/base/command.ts";
import { askSite } from "#src/cli/shared/site-requests.ts";
import { systemNow } from "#src/shared/clock.ts";
import {
  EXPORT_ENDING,
  EXPORT_USERS_ALL,
  EXPORT_USERS_PARAMETER,
} from "#src/shared/constants/export-file.ts";
import {
  type ExportSubject,
  exportFileName,
} from "#src/shared/export-file-name.ts";

const ALL = "all";
const OUTPUT = "output";
// The records are about people, so only this computer account can read them.
const FILE_MODE = 0o600;
const STOPPED =
  "The download stopped before the end, so nothing was saved. Try again.";

interface SiteExport {
  readonly subject: ExportSubject;
  readonly path: string;
}

async function isTaken(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function isWhole(file: string): Promise<boolean> {
  const saved = await open(file);
  try {
    const { size } = await saved.stat();
    const { length } = Buffer.from(EXPORT_ENDING);
    const { buffer } = await saved.read({
      buffer: Buffer.alloc(length),
      position: Math.max(size - length, 0),
    });
    return buffer.toString() === EXPORT_ENDING;
  } finally {
    await saved.close();
  }
}

async function download(response: Response, file: string): Promise<void> {
  if (response.body === null) {
    throw new CommandError(STOPPED);
  }
  try {
    await response.body.pipeTo(
      Writable.toWeb(createWriteStream(file, { mode: FILE_MODE })),
    );
  } catch (error) {
    // Only a problem with the file has the name of a system call.
    const isFileProblem = error instanceof Error && "syscall" in error;
    throw new CommandError(
      isFileProblem ? `The file can't be saved. ${error.message}` : STOPPED,
      { cause: error },
    );
  }
  if (!(await isWhole(file))) {
    throw new CommandError(STOPPED);
  }
}

/** The options of a command that saves an export. */
function exportOptions(allHelp: string): readonly CommandOption[] {
  return [
    { name: ALL, help: allHelp },
    {
      name: OUTPUT,
      value: "FILE",
      help: "Save to this file. The default is a dated name in this folder",
    },
  ];
}

/** Saves what the site sends to a file, once all of it has arrived. */
async function saveExport(
  { subject, path }: SiteExport,
  { flags, values }: CommandInput,
): Promise<CommandAnswer> {
  const isEveryone = flags.has(ALL);
  const file = resolve(
    values.get(OUTPUT) ?? exportFileName(subject, isEveryone, systemNow()),
  );
  if (await isTaken(file)) {
    throw new CommandError(
      `There is already a file at ${file}. To use another name, add --${OUTPUT} FILE.`,
    );
  }
  const response = await askSite({
    path,
    query: new URLSearchParams(
      isEveryone ? { [EXPORT_USERS_PARAMETER]: EXPORT_USERS_ALL } : {},
    ),
  });
  // The file gets its name only when it is whole.
  const partial = `${file}.part`;
  await rm(partial, { force: true });
  try {
    await download(response, partial);
    await rename(partial, file);
  } finally {
    await rm(partial, { force: true });
  }
  return { text: `Saved to ${file}`, data: { file } };
}

export { exportOptions, saveExport };
