import { onTestFailed } from "vitest";

type CacheLifeProfile =
  | string
  | {
      readonly stale?: number;
      readonly revalidate?: number;
      readonly expire?: number;
    };

interface ReadCacheRecords {
  readonly kept: string[];
  readonly expired: string[];
  readonly lifetimes: CacheLifeProfile[];
}

function createReadCacheRecords(): ReadCacheRecords {
  return { kept: [], expired: [], lifetimes: [] };
}

let records: ReadCacheRecords | undefined;

function beginReadCacheTest(): void {
  records = createReadCacheRecords();
}

function endReadCacheTest(): void {
  records = undefined;
}

function readCacheRecords(): ReadCacheRecords {
  if (records === undefined) {
    throw new Error("Cache records are only available during a server test");
  }
  return records;
}

function cacheTag(...tags: string[]): void {
  readCacheRecords().kept.push(...tags);
}

function cacheLife(profile: CacheLifeProfile): void {
  readCacheRecords().lifetimes.push(profile);
}

function revalidateTag(tag: string): undefined {
  readCacheRecords().expired.push(tag);
}

async function tagsKeptBy(
  read: () => Promise<unknown>,
): Promise<ReadonlySet<string>> {
  const { kept } = readCacheRecords();
  kept.length = 0;
  await read();
  return new Set(kept.splice(0));
}

async function tagsExpiredBy(
  write: () => Promise<unknown>,
): Promise<ReadonlySet<string>> {
  const { expired } = readCacheRecords();
  expired.length = 0;
  await write();
  return new Set(expired.splice(0));
}

async function expiredReads(
  write: () => Promise<unknown>,
  ...reads: readonly (() => Promise<unknown>)[]
): Promise<boolean[]> {
  const kept = await Array.fromAsync(reads, (read) => tagsKeptBy(read));
  const expired = await tagsExpiredBy(write);
  onTestFailed(() => {
    const keptTags = kept.map((tags) => [...tags].join(", ")).join("; ");
    throw new Error(
      `The reads keep ${keptTags}. The write expires ${[...expired].join(", ")}.`,
    );
  });
  return kept.map((tags) => !tags.isDisjointFrom(expired));
}

async function doesWriteExpireRead(
  read: () => Promise<unknown>,
  write: () => Promise<unknown>,
): Promise<boolean> {
  const [isExpired = false] = await expiredReads(write, read);
  return isExpired;
}

async function lifetimesOf(
  read: () => Promise<unknown>,
): Promise<readonly CacheLifeProfile[]> {
  const { lifetimes } = readCacheRecords();
  lifetimes.length = 0;
  await read();
  return lifetimes.splice(0);
}

export type { CacheLifeProfile };
export {
  beginReadCacheTest,
  cacheLife,
  cacheTag,
  doesWriteExpireRead,
  endReadCacheTest,
  expiredReads,
  lifetimesOf,
  revalidateTag,
  tagsExpiredBy,
  tagsKeptBy,
};
