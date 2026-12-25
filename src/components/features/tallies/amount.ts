import { AMOUNT_DECIMAL_PLACES } from "@/constants/features/tallies/tallies.ts";
import { TALLY_AMOUNT } from "@/domain/features/tallies/tally.ts";

// A decimal's zeros after its point, and the point when nothing else
// follows it.
const TRAILING_ZEROS = /\.?0+$/u;

const SIGN = /^[-+]/u;

// An amount's decimal text, or undefined when it isn't one a tally can hold.
function parseAmount(value: string): string | undefined {
  return TALLY_AMOUNT.safeParse(value).data;
}

const AMOUNT_FORMAT = new Intl.NumberFormat("en", {
  maximumFractionDigits: AMOUNT_DECIMAL_PLACES,
});

function isNumeric(value: string): value is `${number}` {
  return value.trim() !== "" && Number.isFinite(Number(value));
}

// An amount as shown: decimal places only when they aren't 0, and a minus
// sign in place of a hyphen. The text goes in whole, so no digit is lost.
function formatTally(amount: string): string {
  if (!isNumeric(amount)) {
    return amount;
  }
  return AMOUNT_FORMAT.format(amount).replace("-", "−");
}

// An amount as a number field holds it: no grouping, and decimal places
// only when they aren't 0.
function plainAmount(amount: string): string {
  if (!amount.includes(".")) {
    return amount;
  }
  return amount.replace(TRAILING_ZEROS, "");
}

// An amount in millionths, so sums keep every digit.
function millionths(amount: string): bigint {
  const [whole = "", fraction = ""] = amount.replace(SIGN, "").split(".");
  const size = BigInt(
    `${whole || "0"}${fraction.padEnd(AMOUNT_DECIMAL_PLACES, "0").slice(0, AMOUNT_DECIMAL_PLACES)}`,
  );
  if (amount.startsWith("-")) {
    return -size;
  }
  return size;
}

function fromMillionths(value: bigint): string {
  let sign = "";
  let size = value;
  if (value < 0n) {
    sign = "-";
    size = -value;
  }
  const digits = size.toString().padStart(AMOUNT_DECIMAL_PLACES + 1, "0");
  const whole = digits.slice(0, -AMOUNT_DECIMAL_PLACES);
  const fraction = digits
    .slice(-AMOUNT_DECIMAL_PLACES)
    .replace(TRAILING_ZEROS, "");
  if (fraction === "") {
    return `${sign}${whole}`;
  }
  return `${sign}${whole}.${fraction}`;
}

export { formatTally, fromMillionths, millionths, parseAmount, plainAmount };
