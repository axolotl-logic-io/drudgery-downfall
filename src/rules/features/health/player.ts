import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { ActivityEntry } from "@/domain/features/health/health.ts";

/** The user, as the replay of their activity goes on. */
interface Player {
  readonly entries: ActivityEntry[];
  health: number;
}

function place(player: Player, entry: ActivityEntry): void {
  const health = Math.min(MAX_HEALTH, Math.max(0, player.health + entry.health));
  const gained = health - player.health;
  player.health = health;
  if (entry.health <= 0) {
    player.entries.push(entry);
    return;
  }
  if (entry.kind === "healing" && gained === 0) {
    return;
  }
  player.entries.push({ ...entry, health: gained });
}

export type { Player };
export { place };
