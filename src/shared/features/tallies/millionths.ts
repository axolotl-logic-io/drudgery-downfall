import { AMOUNT_DECIMAL_PLACES } from "@/shared/constants/tallies.ts";

const TRAILING_ZEROS = /\.?0+$/u;

const SIGN = /^[-+]/u;

/** An amount as a whole number of millionths, so that sums are exact. */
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
  const fraction = digits.slice(-AMOUNT_DECIMAL_PLACES).replace(TRAILING_ZEROS, "");
  if (fraction === "") {
    return `${sign}${whole}`;
  }
  return `${sign}${whole}.${fraction}`;
}

export { fromMillionths, millionths };
