// next/cache in server tests, which run no Next server: Next's own cacheTag
// and cacheLife throw outside a "use cache" scope, and its revalidateTag
// outside a request. These record instead, so a test can check that a write
// expires a tag another user's read keeps (src/server/shared/db/read-cache.ts).
// The setup file (vitest.server-setup.ts) serves them as next/cache. Nothing is
// kept: every read in a server test reads the database.
import { onTestFailed } from "vitest";

// What cacheLife takes: a named profile or its own lifetimes, in seconds.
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

// The tags a read keeps, those of any read it makes included.
async function tagsKeptBy(
  read: () => Promise<unknown>,
): Promise<ReadonlySet<string>> {
  const { kept } = readCacheRecords();
  kept.length = 0;
  await read();
  return new Set(kept.splice(0));
}

// The tags a write expires.
async function tagsExpiredBy(
  write: () => Promise<unknown>,
): Promise<ReadonlySet<string>> {
  const { expired } = readCacheRecords();
  expired.length = 0;
  await write();
  return new Set(expired.splice(0));
}

// Whether the write expires each of the reads, as Next would: they share a tag.
// The reads run first, before the write changes what they find. When the test
// fails, an error beside its own names the tags.
async function expiredReads(
  write: () => Promise<unknown>,
  ...reads: readonly (() => Promise<unknown>)[]
): Promise<boolean[]> {
  // One read at a time, since the reads share one record.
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

// The lifetimes a read keeps itself, and the reads it makes, for.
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
