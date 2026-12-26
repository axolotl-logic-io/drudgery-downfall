import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";

const GRIMOIRE_PATH = /^\/grimoires\/(?<id>[^/]+)/u;

interface UsagePlace {
  readonly grimoireId?: GrimoireId;
}

function usagePlace(pathname: string): UsagePlace {
  const { id } = GRIMOIRE_PATH.exec(pathname)?.groups ?? {};
  const { data } = GRIMOIRE_ID.safeParse(id);
  return data === undefined ? {} : { grimoireId: data };
}

export type { UsagePlace };
export { usagePlace };
