import { z } from "zod";
import { type FakeState, newKey, userNamed } from "./fake-zotero-state.ts";

const ITEM = z.object({
  bib: z.string(),
  citation: z.string().default("(Untitled)"),
  itemType: z.string().default("book"),
  tags: z.array(z.string()).default([]),
  collections: z.array(z.string()),
});

const CONTROL = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("add-collection"),
    name: z.string(),
    parent: z.string().optional(),
  }),
  z.object({ kind: z.literal("add-item"), item: ITEM }),
  z.object({
    kind: z.literal("rename-collection"),
    collectionKey: z.string(),
    name: z.string(),
  }),
  z.object({
    kind: z.literal("delete-collection"),
    collectionKey: z.string(),
  }),
  z.object({
    kind: z.literal("edit-item"),
    itemKey: z.string(),
    edit: z.object({
      bib: z.string().exactOptional(),
      citation: z.string().exactOptional(),
      tags: z.array(z.string()).exactOptional(),
      collections: z.array(z.string()).exactOptional(),
    }),
  }),
  z.object({ kind: z.literal("revoke-keys") }),
  z.object({ kind: z.literal("count-keys") }),
  z.object({ kind: z.literal("keep-keys"), isKeeping: z.boolean() }),
  z.object({ kind: z.literal("set-access"), access: z.unknown().optional() }),
  z.object({ kind: z.literal("fail"), isFailing: z.boolean() }),
  z.object({ kind: z.literal("hold"), passing: z.number().default(0) }),
  z.object({ kind: z.enum(["held", "release"]) }),
]);
type FakeItemSeed = z.input<typeof ITEM>;
type ZoteroControl = z.input<typeof CONTROL>;

function found<Value>(objects: Map<string, Value>, key: string): Value {
  const object = objects.get(key);
  if (object === undefined) {
    throw new Error(`No fake Zotero object ${key}`);
  }
  return object;
}

function added<Value>(objects: Map<string, Value>, object: Value): string {
  const key = newKey();
  objects.set(key, object);
  return key;
}

async function control(
  state: FakeState,
  username: string,
  body: unknown,
): Promise<string> {
  const user = userNamed(state, username);
  const { collections, items } = user;
  const asked = CONTROL.parse(body);
  switch (asked.kind) {
    case "add-collection":
      user.version += 1;
      return added(collections, { name: asked.name, parent: asked.parent });
    case "add-item":
      user.version += 1;
      return added(items, asked.item);
    case "rename-collection":
      user.version += 1;
      found(collections, asked.collectionKey).name = asked.name;
      return "";
    case "delete-collection":
      user.version += 1;
      collections.delete(asked.collectionKey);
      return "";
    case "edit-item":
      user.version += 1;
      Object.assign(found(items, asked.itemKey), asked.edit);
      return "";
    case "revoke-keys":
      for (const [apiKey, holder] of state.keys) {
        if (holder === user) {
          state.keys.delete(apiKey);
        }
      }
      return "";
    case "count-keys":
      return String(
        [...state.keys.values()].filter((holder) => holder === user).length,
      );
    case "keep-keys":
      user.isKeepingKeys = asked.isKeeping;
      return "";
    case "set-access":
      user.access = asked.access;
      return "";
    case "fail":
      user.isFailing = asked.isFailing;
      return "";
    case "hold":
      user.gate = {
        passing: asked.passing,
        reached: Promise.withResolvers(),
        opened: Promise.withResolvers(),
        isTaken: false,
      };
      return "";
    case "held":
      await user.gate?.reached.promise;
      return "";
    default:
      user.gate?.opened.resolve();
      return "";
  }
}

export type { FakeItemSeed, ZoteroControl };
export { control };
