import { TALLY_AMOUNT } from "@/domain/features/tallies/tally.ts";
import { AMOUNT_DECIMAL_PLACES } from "@/shared/constants/tallies.ts";

const TRAILING_ZEROS = /\.?0+$/u;

function parseAmount(value: string): string | undefined {
  return TALLY_AMOUNT.safeParse(value).data;
}

const AMOUNT_FORMAT = new Intl.NumberFormat("en", {
  maximumFractionDigits: AMOUNT_DECIMAL_PLACES,
});

function isNumeric(value: string): value is `${number}` {
  return value.trim() !== "" && Number.isFinite(Number(value));
}

function formatTally(amount: string): string {
  if (!isNumeric(amount)) {
    return amount;
  }
  return AMOUNT_FORMAT.format(amount).replace("-", "−");
}

function plainAmount(amount: string): string {
  if (!amount.includes(".")) {
    return amount;
  }
  return amount.replace(TRAILING_ZEROS, "");
}

export { formatTally, parseAmount, plainAmount };
