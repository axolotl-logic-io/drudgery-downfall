interface TimerSchedule {
  readonly workMinutes: number;
  readonly breakMinutes: number;
  readonly startMs: number;
}

interface CurrentTimer {
  readonly revision: number;
  readonly schedule?: TimerSchedule | undefined;
}

export type { CurrentTimer, TimerSchedule };
