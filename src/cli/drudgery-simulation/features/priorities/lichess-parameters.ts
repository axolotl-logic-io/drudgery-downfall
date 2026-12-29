import {
  GLICKO_SCALE,
  MAX_DEVIATION,
  MAX_RATING_CHANGE,
  MAX_VOLATILITY,
  MIN_DEVIATION,
  MIN_RATING,
  TOLERANCE,
  VOLATILITY_CHANGE,
} from "@/rules/features/priorities/priority-rating.ts";
import {
  NEW_PRIORITY,
  SETTLED_DEVIATION,
} from "@/shared/constants/priorities.ts";

interface Parameter {
  readonly name: string;
  readonly prioritize: number | string;
  readonly lichess: number | string;
}

// Read on 2026-12-28 from Glicko.scala and PerfsUpdater.scala in
// lichess-org/lila, and from model.scala and RatingCalculator.scala in
// lichess-org/scalachess.
const LICHESS = {
  rating: 1500,
  deviation: 500,
  volatility: 0.09,
  volatilityChange: 0.75,
  maxVolatility: 0.1,
  minDeviation: 45,
  maxDeviation: 500,
  minRating: 400,
  maxRatingChange: 700,
  scale: 173.7178,
  tolerance: 0.000_001,
  periodsPerDay: 0.214_36,
  settledDeviation: 110,
} as const;

const LICHESS_PARAMETERS: readonly Parameter[] = [
  {
    name: "Starting rating",
    prioritize: NEW_PRIORITY.rating,
    lichess: LICHESS.rating,
  },
  {
    name: "Starting deviation",
    prioritize: NEW_PRIORITY.deviation,
    lichess: LICHESS.deviation,
  },
  {
    name: "Starting volatility",
    prioritize: NEW_PRIORITY.volatility,
    lichess: LICHESS.volatility,
  },
  {
    name: "Tau (limit on volatility change)",
    prioritize: VOLATILITY_CHANGE,
    lichess: LICHESS.volatilityChange,
  },
  {
    name: "Maximum volatility",
    prioritize: MAX_VOLATILITY,
    lichess: LICHESS.maxVolatility,
  },
  {
    name: "Minimum deviation",
    prioritize: MIN_DEVIATION,
    lichess: LICHESS.minDeviation,
  },
  {
    name: "Maximum deviation",
    prioritize: MAX_DEVIATION,
    lichess: LICHESS.maxDeviation,
  },
  {
    name: "Minimum rating",
    prioritize: MIN_RATING,
    lichess: LICHESS.minRating,
  },
  {
    name: "Maximum rating change per result",
    prioritize: MAX_RATING_CHANGE,
    lichess: LICHESS.maxRatingChange,
  },
  { name: "Glicko-2 scale", prioritize: GLICKO_SCALE, lichess: LICHESS.scale },
  {
    name: "Convergence tolerance",
    prioritize: TOLERANCE,
    lichess: LICHESS.tolerance,
  },
  {
    name: "Rating periods per day",
    prioritize: "none",
    lichess: LICHESS.periodsPerDay,
  },
  {
    name: "Deviation that counts as settled",
    prioritize: SETTLED_DEVIATION,
    lichess: LICHESS.settledDeviation,
  },
  {
    name: "Volatility widens deviation after a result",
    prioritize: "yes",
    lichess: "no",
  },
];

export { LICHESS_PARAMETERS };
