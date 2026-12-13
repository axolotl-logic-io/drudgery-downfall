interface TimerSchedule {
  readonly workMinutes: number;
  readonly breakMinutes: number;
  readonly startMs: number;
}

interface FollowedTimer {
  readonly schedule: TimerSchedule;
  readonly fromMs: number;
  readonly untilMs?: number | undefined;
}

interface CurrentTimer {
  readonly revision: number;
  readonly history: readonly FollowedTimer[];
}

export type { CurrentTimer, FollowedTimer, TimerSchedule };
