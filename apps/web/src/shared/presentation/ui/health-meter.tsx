import type { ComponentProps, JSX } from "react";

const METER_CLASS = {
  health:
    "block h-2.5 w-full appearance-none overflow-hidden rounded-full border-0 bg-(--health-track) bg-none [&::-moz-meter-bar]:rounded-full [&::-moz-meter-bar]:bg-health-fill [&::-webkit-meter-bar]:h-2.5 [&::-webkit-meter-bar]:rounded-full [&::-webkit-meter-bar]:border-0 [&::-webkit-meter-bar]:bg-none [&::-webkit-meter-bar]:bg-transparent [&::-webkit-meter-optimum-value]:rounded-full [&::-webkit-meter-optimum-value]:bg-health-fill",
} as const;

type HealthMeterProps = Omit<ComponentProps<"meter">, "className"> & {
  readonly variant?: keyof typeof METER_CLASS;
};

function HealthMeter({
  variant = "health",
  ...props
}: HealthMeterProps): JSX.Element {
  return <meter {...props} className={METER_CLASS[variant]} />;
}

export { HealthMeter };
