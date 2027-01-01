import type { JSX } from "react";
import type { PotionKind } from "@/domain/features/potions/potions.ts";

function HealingBottle(): JSX.Element {
  return (
    <>
      <path
        className="fill-background stroke-monster-ink"
        d="M50 20v26a38 38 0 1 0 20 0V20"
        strokeLinejoin="round"
        strokeWidth="5"
      />
      <path
        className="fill-healing-potion"
        d="M27 82a33 33 0 0 0 66 1c-12-9-22 7-34 1-12-6-20-10-32-2ZM50 70a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM64.8 62a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0Z"
      />
      <path className="fill-line" d="M51 6h18v11H51Z" />
      <path className="stroke-monster-ink" d="M44 20h32" strokeLinecap="round" strokeWidth="6" />
      <path
        className="stroke-background"
        d="M60 88v18M51 97h18"
        strokeLinecap="round"
        strokeWidth="5"
      />
    </>
  );
}

function ResurrectionBottle(): JSX.Element {
  return (
    <>
      <path
        className="fill-background stroke-monster-ink"
        d="M50 22v20L26 66v50a8 8 0 0 0 8 8h52a8 8 0 0 0 8-8V66L70 42V22"
        strokeLinejoin="round"
        strokeWidth="5"
      />
      <path
        className="fill-experience"
        d="M31 70c10-7 19 5 29 0s19-6 29 0v45a4 4 0 0 1-4 4H35a4 4 0 0 1-4-4Z"
      />
      <path className="fill-line" d="M51 8h18v11H51Z" />
      <path className="stroke-monster-ink" d="M44 22h32" strokeLinecap="round" strokeWidth="6" />
      <path
        className="fill-background"
        d="M60 78c1.6 11 5 14.5 15 16-10 1.5-13.4 5-15 16-1.6-11-5-14.5-15-16 10-1.5 13.4-5 15-16Z"
      />
    </>
  );
}

function PotionArt({
  kind,
  className,
}: {
  readonly kind: PotionKind;
  readonly className?: string;
}): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      focusable="false"
      viewBox="0 0 120 130"
    >
      {kind === "healing" ? <HealingBottle /> : <ResurrectionBottle />}
    </svg>
  );
}

export { PotionArt };
