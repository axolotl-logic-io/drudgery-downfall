import { GOAL_ID, type GoalId } from "@/domain/shared/ids.ts";

const GOAL_PATH = /^\/goals\/(?<id>[^/]+)/u;

interface UsagePlace {
  readonly goalId?: GoalId;
}

function usagePlace(pathname: string): UsagePlace {
  const { id } = GOAL_PATH.exec(pathname)?.groups ?? {};
  const { data } = GOAL_ID.safeParse(id);
  return data === undefined ? {} : { goalId: data };
}

export type { UsagePlace };
export { usagePlace };
